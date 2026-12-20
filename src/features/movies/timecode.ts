import axios from 'axios'
import { apiClient } from '../../api/apiClient'
import { readSession } from '../auth/auth.session'

const writes = new Map<string, Promise<void>>()
const keyFor = (email: string, id: string) => JSON.stringify([email, id])
function auth(email: string) {
  const session = readSession()
  if (!session || session.email !== email) throw new Error('Акаунт змінився.')
  return { Authorization: 'Bearer ' + session.accessToken }
}
function missing(reason: unknown) {
  return axios.isAxiosError(reason) && reason.response?.status === 404
}
export async function readTimecode(email: string, filmId: string, signal?: AbortSignal) {
  await writes.get(keyFor(email, filmId))?.catch(() => undefined)
  try {
    const response = await apiClient.get('/api/Timecode/Get', {
      params: { filmId }, signal, headers: auth(email), timeout: 8000,
    })
    const seconds: unknown = response.data
    if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0)
      throw new Error('Невідома позиція перегляду.')
    return seconds
  } catch (e) {
    if (missing(e)) return 0
    throw e
  }
}

export function saveTimecode(email: string, filmId: string, seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return Promise.reject(new Error('Некоректна позиція.'))
  const key = keyFor(email, filmId)
  const run = async () => {
    const path = '/api/Timecode/'
    const body = { filmId, seconds }
    const config = () => ({ headers: auth(email), timeout: 10000 })
    try {
      if (seconds === 0) await apiClient.delete(path+'Delete', { ...config(), params: { filmId } })
      else await apiClient.put(path+'Update', body, config())
    } catch (e) {
      if (!missing(e)) throw e
      if (!seconds) return
      try {
        await apiClient.post(path+'Create', body, config())
      } catch (reason) {
        if (!axios.isAxiosError(reason) || reason.response?.status !== 409) throw reason
        await apiClient.put(path+'Update', body, config())
      }
    }
  }
  const next = (writes.get(key) ?? Promise.resolve()).then(run, run)
  writes.set(key, next)
  return next.finally(() => { if (writes.get(key) === next) writes.delete(key) })
}
