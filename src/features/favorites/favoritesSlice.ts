import { logAction } from '../activity'
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import axios from 'axios'
import type { AppDispatch, RootState } from '../../app/store'
import { apiError } from '../../api/apiError'
import { sessionEnded, sessionStarted } from '../auth/authSlice'
import { addServerFavorite, getServerFavorites, removeServerFavorite } from './favorites.api'
import { readGuestFavorites, writeGuestFavorites } from './favorites.storage'

type Config = { state: RootState; rejectValue: string }
const initial = () => ({
  guestIds: readGuestFavorites(), serverIds: [] as string[], serverLoaded: false,
  syncing: false, notice: '', error: '', loadId: '', syncId: '',
  busy: {} as Record<string, string>,
})
const conflict = (e: unknown) => axios.isAxiosError(e) && e.response?.status === 409

export const loadServerFavorites = createAsyncThunk<string[], void, Config>(
  'favorites/load', async (_, { rejectWithValue }) => {
    try { return await getServerFavorites() } catch (e) { return rejectWithValue(apiError(e)) }
  }, { condition: (_, { getState }) => {
    const s = getState()
    return Boolean(s.auth.session && !s.favorites.loadId && !s.favorites.syncing && !Object.keys(s.favorites.busy).length)
  } },
)

export const toggleFavorite = createAsyncThunk<boolean, string, Config>(
  'favorites/toggle', async (id, { getState, rejectWithValue }) => {
    const token = getState().auth.session?.accessToken
    const adding = !getState().favorites.serverIds.includes(id)
    try {
      if (adding) await addServerFavorite(id)
      else await removeServerFavorite(id)
      if (getState().auth.session?.accessToken !== token) throw new Error('Сесію змінено.')
      if ((await getServerFavorites()).includes(id) !== adding) throw new Error('Сервер ще не підтвердив зміну обраного. Онови список.')
      if (adding && getState().auth.session?.accessToken === token) logAction(getState().auth.session?.email, 'favorite', id)
      return adding
    } catch (e) {
      if (getState().auth.session?.accessToken !== token) return rejectWithValue('Сесію змінено.')
      if (!adding && axios.isAxiosError(e) && e.response?.status === 404) {
        try { if (!(await getServerFavorites()).includes(id)) return false } catch { return rejectWithValue(apiError(e)) }
      }
      if (adding && conflict(e)) {
        try { if ((await getServerFavorites()).includes(id)) return true } catch { return rejectWithValue(apiError(e)) }
      }
      return rejectWithValue(apiError(e))
    }
  }, { condition: (id, { getState }) => {
    const s = getState()
    return Boolean(s.auth.session && s.favorites.serverLoaded && !s.favorites.busy[id] && !s.favorites.loadId && !s.favorites.syncing)
  } },
)

export const syncGuestFavorites = createAsyncThunk<{ ids: string[]; confirmed: string[]; message: string }, void, Config>(
  'favorites/sync', async (_, { getState, rejectWithValue, requestId }) => {
    const original = [...getState().favorites.guestIds]
    const current = () => getState().favorites.syncId === requestId && Boolean(getState().auth.session)
    try {
      const existing = new Set(getState().favorites.serverIds)
      let message = ''
      for (const id of original) {
        if (!current()) return rejectWithValue('Сесію змінено.')
        if (existing.has(id)) continue
        try { await addServerFavorite(id) } catch (e) { if (!conflict(e)) message = apiError(e) }
      }
      if (!current()) return rejectWithValue('Сесію змінено.')
      const ids = await getServerFavorites()
      return { ids, confirmed: original.filter((id) => ids.includes(id)), message }
    } catch (e) { return rejectWithValue(apiError(e)) }
  }, { condition: (_, { getState }) => {
    const s = getState()
    return Boolean(s.auth.session && s.favorites.guestIds.length > 0 && s.favorites.serverLoaded && !s.favorites.syncing && !s.favorites.loadId && !Object.keys(s.favorites.busy).length)
  } },
)

const slice = createSlice({
  name: 'favorites', initialState: initial(),
  reducers: {
    toggleGuest(s, a: PayloadAction<string>) {
      s.guestIds = s.guestIds.includes(a.payload) ? s.guestIds.filter(id => id !== a.payload) : [...s.guestIds, a.payload]
      writeGuestFavorites(s.guestIds)
    },
    clearFavoritesNotice(s) { s.notice = ''; if (s.serverLoaded) s.error = '' },
    favoritesReset: s => ({ ...initial(), guestIds: s.guestIds }),
  },
  extraReducers: b => {
    b.addCase(sessionEnded, s => ({ ...initial(), guestIds: s.guestIds }))
      .addCase(sessionStarted, s => ({ ...initial(), guestIds: s.guestIds }))
      .addCase(loadServerFavorites.pending, (s, a) => { s.loadId = a.meta.requestId; s.error = '' })
      .addCase(loadServerFavorites.fulfilled, (s, a) => {
        if (s.loadId !== a.meta.requestId) return
        s.loadId = ''; s.serverLoaded = true; s.serverIds = a.payload
      })
      .addCase(loadServerFavorites.rejected, (s, a) => {
        if (s.loadId !== a.meta.requestId) return
        s.loadId = ''; s.error = 'Не вдалося завантажити обране. ' + (a.payload ?? '')
      })
      .addCase(toggleFavorite.pending, (s, a) => { s.busy[a.meta.arg] = a.meta.requestId; s.error = '' })
      .addCase(toggleFavorite.fulfilled, (s, a) => {
        const id = a.meta.arg
        if (s.busy[id] !== a.meta.requestId) return
        delete s.busy[id]
        if (s.guestIds.includes(id)) {
          s.guestIds = s.guestIds.filter(x => x !== id)
          writeGuestFavorites(s.guestIds)
        }
        s.serverIds = a.payload ? [...new Set([...s.serverIds, id])] : s.serverIds.filter(x => x !== id)
      })
      .addCase(toggleFavorite.rejected, (s, a) => {
        if (s.busy[a.meta.arg] !== a.meta.requestId) return
        delete s.busy[a.meta.arg]; s.error = a.payload ?? 'Не вдалося змінити обране.'
      })
      .addCase(syncGuestFavorites.pending, (s, a) => { s.syncing = true; s.syncId = a.meta.requestId; s.error = ''; s.notice = '' })
      .addCase(syncGuestFavorites.fulfilled, (s, a) => {
        if (s.syncId !== a.meta.requestId) return
        s.syncId = ''; s.syncing = false; s.serverIds = a.payload.ids
        s.guestIds = s.guestIds.filter(id => !a.payload.confirmed.includes(id))
        writeGuestFavorites(s.guestIds)
        if (s.guestIds.length) s.error = 'Неперенесені фільми залишилися на цьому пристрої. ' + a.payload.message
        else s.notice = 'Обране з цього пристрою об’єднано з акаунтом.'
      })
      .addCase(syncGuestFavorites.rejected, (s, a) => {
        if (s.syncId !== a.meta.requestId) return
        s.syncId = ''; s.syncing = false; s.error = 'Локальний вибір збережено. ' + (a.payload ?? 'Спробуй ще раз.')
      })
  },
})
export const { toggleGuest, clearFavoritesNotice, favoritesReset } = slice.actions
export const refreshAccountFavorites = () => async (dispatch: AppDispatch, getState: () => RootState) => {
  const token = getState().auth.session?.accessToken
  const result = await dispatch(loadServerFavorites())
  if (loadServerFavorites.fulfilled.match(result) && token === getState().auth.session?.accessToken && getState().favorites.guestIds.length)
    await dispatch(syncGuestFavorites())
}
export default slice.reducer
