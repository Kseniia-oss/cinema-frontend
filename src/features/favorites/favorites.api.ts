import { apiClient } from '../../api/apiClient'
import { readSession } from '../auth/auth.session'

function headers() {
  const token = readSession()?.accessToken
  if (!token) throw new Error('Увійди, щоб відкрити обране акаунта.')
  return { Authorization: 'Bearer ' + token }
}

function movieId(item: unknown): string {
  let value = item
  if (item && typeof item === 'object') {
    const row = item as Record<string, unknown>
    const nested = row.film ?? row.movie
    value = row.filmId ?? row.movieId ?? (nested && typeof nested === 'object' && 'id' in nested ? nested.id : undefined)
    if (value == null && 'title' in row) value = row.id
  }
  if ((typeof value !== 'string' && typeof value !== 'number') || !String(value).trim())
    throw new Error('Сервер не повернув ID фільму в обраному.')
  return String(value).trim()
}

export async function getServerFavorites(): Promise<string[]> {
  const { data } = await apiClient.post('/api/Favorites/Get', null, { headers: headers() })
  const items: unknown = Array.isArray(data) ? data : data?.items ?? data?.filmIds ?? data?.favorites ?? data?.films
  if (!Array.isArray(items)) throw new Error('Не вдалося прочитати список обраного з сервера.')
  return [...new Set(items.map(movieId))]
}

async function change(filmId: string, action: 'Add' | 'Remove') {
  const { data } = await apiClient.post('/api/Favorites/' + action, null, { params: { filmId }, headers: headers() })
  if (data === false || (data && typeof data === 'object' && (data.success === false || data.error || data.errors)) ||
      (typeof data === 'string' && /^\s*</.test(data))) throw new Error('Сервер не підтвердив зміну обраного.')
}

export const addServerFavorite = (id: string) => change(id, 'Add')
export const removeServerFavorite = (id: string) => change(id, 'Remove')
