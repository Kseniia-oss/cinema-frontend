import { resolveLevel } from '../subscription/subscription.api'
import { apiBaseUrl, apiClient } from '../../api/apiClient'

export interface FilmInput {
  title: string
  description: string
  year: number
  rating?: number | null
  genre?: string
  country?: string
  requiredTariffId?: string | null
}

export interface ApiMovie extends FilmInput {
  id: string
  contentType: string
  duration?: string
  durationSeconds?: number
  country?: string
  genres: string[]
  rating: number | null
  subscriptionLevel: number
  planId?: string
  planTitle?: string
  planPrice?: number
  isPaid: boolean
  hasVideo?: boolean
  hasPoster?: boolean

  createdAt: string | null
}

const contentNames:Record<string,string>={film:'Фільми',movie:'Фільми',series:'Серіали',show:'ТВ-шоу',podcast:'Подкасти',animation:'Анімації',cartoon:'Мультфільми',musical:'Мюзикли'}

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
  const hasId = 'requiredTariffId' in film
  const required = hasId || 'requiredTariff' in film ? film.requiredTariff : film.requiredSubscription ?? film.subscriptionLevel
  const free = hasId ? film.requiredTariffId === null : film.requiredTariff === null && film.requiredSubscription == null && film.subscriptionLevel == null
  const tariff = !free && required && typeof required === 'object' ? required as Record<string,unknown> : null
  const planTitle = typeof tariff?.title === 'string' ? tariff.title.trim() : undefined
  const idValue = hasId ? film.requiredTariffId : tariff?.id
  const planId = typeof idValue === 'string' ? idValue.trim() || undefined : undefined
  const planPrice = typeof tariff?.price === 'number' ? tariff.price : undefined
  const subscriptionLevel = free ? 1 : resolveLevel(tariff ? tariff.level ?? planTitle : required) ?? 0
  return {
    contentType: typeof film.contentType === 'string' && film.contentType.trim() ? contentNames[film.contentType.trim().toLowerCase()] || film.contentType.trim() : 'Фільми',
    country: typeof film.country === 'string' ? film.country : undefined,
    durationSeconds: typeof film.duration === 'number' && film.duration > 0 ? film.duration : undefined,
    duration: typeof film.duration === 'number' && film.duration > 0
      ? film.duration < 60 ? 'менше 1 хв' : Math.round(film.duration / 60) + ' хв' : undefined,
    hasVideo: "videoBlobPath" in film ? Boolean(film.videoBlobPath) : undefined,
    hasPoster: "posterBlobPath" in film ? Boolean(film.posterBlobPath || film.posterExtension || film.posterUrl) : undefined,
    genre: typeof film.genre === 'string' ? film.genre : undefined, genres, createdAt, planId, planTitle, planPrice, subscriptionLevel, isPaid: subscriptionLevel !== 1,
    id: String(film.id),
    title: film.title ?? '',
    description: prefix ? raw.slice(prefix[0].length) : raw,
    year: film.year,
    rating: film.rating ?? null,
  }
}

const snapshotKey = 'astera.catalog.v2:' + apiBaseUrl

export function cachedMovies(): ApiMovie[] {
  try {
    const cached = JSON.parse(sessionStorage.getItem(snapshotKey) || 'null')
    if (!cached || !Array.isArray(cached.list) || !(Date.now()-cached.at < 86400000)) return []
    return cached.list.map(parseFilm)
  } catch {
    return []
  }
}

export async function getMovies(): Promise<ApiMovie[]> {
  const { data } = await apiClient.get<unknown>('/api/Film/GetAll')

  if (!Array.isArray(data)) {
    throw new Error('Сервер повернув невідомий формат каталогу.')
  }

  const movies = data.map(parseFilm)
  try {
    const list = movies.map(({id,title,description,year,rating,genres,genre,country,durationSeconds,subscriptionLevel,planId,planTitle,planPrice,contentType})=>({
      id,title,description,year,rating,genres,genre,country,duration:durationSeconds,contentType,
      requiredSubscription: planId ? {id:planId,title:planTitle,price:planPrice,level:subscriptionLevel || undefined} : subscriptionLevel,
    }))
    sessionStorage.setItem(snapshotKey, JSON.stringify({list,at:Date.now()}))
  } catch {
    return movies
  }
  return movies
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
  const { data } = await apiClient.post('/api/Film/Create', input)
  verifyFilm(data, input)
}

export async function updateMovie(
  id: string,
  input: FilmInput,
): Promise<void> {
  const { data } = await apiClient.put('/api/Film/Update', input, {
    params: { id },
  })
  verifyFilm(data, input, id)
}

function verifyFilm(data: unknown, input: FilmInput, id?: string) {
  if (!data || typeof data !== 'object') throw new Error('Немає підтвердження збереження. Перевір каталог перед повтором.')
  const movie = parseFilm(data)
  const target = input.requiredTariffId
  if ((id && movie.id !== id) || (target === null ? movie.isPaid : target && movie.planId !== target))
    throw new Error('Сервер не підтвердив вибраний тариф. Перевір фільм у каталозі, перш ніж повторювати дію.')
}

export async function deleteMovie(id: string): Promise<void> {
  await apiClient.delete('/api/Film/Delete', {
    params: { id },
  })
}
