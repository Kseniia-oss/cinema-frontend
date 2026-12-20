import { resolveLevel } from '../subscription/subscription.api'
import { apiClient } from '../../api/apiClient'

export interface FilmInput {
  title: string
  description: string
  year: number
  rating?: number | null
  genre?: string
  country?: string
  requiredSubscription?: number
  subscriptionLevel?: number
}

export interface ApiMovie extends FilmInput {
  id: string
  contentType?: string
  duration?: string
  durationSeconds?: number
  country?: string
  genres: string[]
  rating: number | null
  subscriptionLevel: number
  planId?: string
  planTitle?: string
  isPaid: boolean
  hasPoster?: boolean

  createdAt: string | null
}

export function parseFilm(data: unknown): ApiMovie {
  if (!data || typeof data !== 'object') {
    throw new Error('Некоректна відповідь каталогу.')
  }

  const film = data as Record<string, unknown>

  const validId =
    (typeof film.id === 'string' && film.id.trim() !== '') ||
    (typeof film.id === 'number' && Number.isSafeInteger(film.id))

  if (
    !validId ||
    typeof film.year !== 'number' ||
    !Number.isInteger(film.year) ||
    !(typeof film.title === 'string' || film.title === null) ||
    !(typeof film.description === 'string' || film.description === null) ||
    !(
      film.rating == null ||
      (typeof film.rating === 'number' && Number.isFinite(film.rating))
    )
  ) {
    throw new Error('Сервер повернув невідомий формат фільму.')
  }

  const added = film.createdAt ?? film.dateAdded ?? film.addedAt ?? film.createdDate
  const createdAt =
    typeof added === 'string' && Number.isFinite(Date.parse(added)) ? added : null

  const raw = typeof film.description === 'string' ? film.description : ''
  const prefix = /^Жанр(?:и)?:\s*([^.!?\n]{1,180})[.\n]\s*/i.exec(raw)
  const native = Array.isArray(film.genres) ? film.genres.map(x => typeof x === 'string' ? x : x && typeof x.name === 'string' ? x.name : '').filter(Boolean) : []
  const genres: string[] = native.length ? native : (typeof film.genre === 'string' && film.genre.trim() ? film.genre : prefix?.[1] ?? '').split(/[,;]/).map(x => x.trim()).filter(Boolean)
  const required = film.requiredSubscription ?? film.subscriptionLevel
  const tariff = required && typeof required === 'object' ? required as Record<string,unknown> : null
  const planTitle = typeof tariff?.title === 'string' ? tariff.title.trim() : undefined
  const planId = typeof tariff?.id === 'string' ? tariff.id : undefined
  const subscriptionLevel = required == null || required === 0 ? 1 : resolveLevel(tariff ? tariff.level ?? planTitle : required) ?? 0
  return {
    contentType: typeof film.contentType === 'string' ? film.contentType : 'Фільми',
    country: typeof film.country === 'string' ? film.country : undefined,
    durationSeconds: typeof film.duration === 'number' && film.duration > 0 ? film.duration : undefined,
    duration: typeof film.duration === 'number' && film.duration > 0
      ? Math.max(1, Math.round(film.duration / 60)) + ' хв' : undefined,
    hasPoster: "posterBlobPath" in film ? Boolean(film.posterBlobPath || film.posterExtension || film.posterUrl) : undefined,
    genres, createdAt, planId, planTitle, subscriptionLevel, isPaid: subscriptionLevel !== 1,
    id: String(film.id),
    title: film.title ?? '',
    description: prefix ? raw.slice(prefix[0].length) : raw,
    year: film.year,
    rating: film.rating ?? null,
  }
}

export async function getMovies(): Promise<ApiMovie[]> {
  const { data } = await apiClient.get<unknown>('/api/Film/GetAll')

  if (!Array.isArray(data)) {
    throw new Error('Сервер повернув невідомий формат каталогу.')
  }

  return data.map(parseFilm)
}

export async function getMovie(id: string): Promise<ApiMovie> {
  const { data } = await apiClient.get<unknown>('/api/Film/Get', {
    params: { id },
  })

  const movie = parseFilm(data)

  if (movie.id !== id) {
    throw new Error('Сервер повернув інший фільм.')
  }

  return movie
}

export async function createMovie(input: FilmInput): Promise<void> {
  await apiClient.post('/api/Film/Create', input)
}

export async function updateMovie(
  id: string,
  input: FilmInput,
): Promise<void> {
  await apiClient.put('/api/Film/Update', input, {
    params: { id },
  })
}

export async function deleteMovie(id: string): Promise<void> {
  await apiClient.delete('/api/Film/Delete', {
    params: { id },
  })
}
