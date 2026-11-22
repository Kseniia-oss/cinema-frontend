import { apiClient } from '../../api/apiClient'
import { candidates, published } from '../../api/publishedRoutes'
import { readSession } from '../auth/auth.session'

const roots = ['Favorite','Favorites','Favourite','Favourites']
const label = 'Обране акаунта'
function rowId(item: unknown) {
  let v: unknown = item
  if (item && typeof item === 'object') {
    const x = item as Record<string, unknown>
    v = x.filmId ?? x.movieId ?? (x.film && typeof x.film === 'object' && 'id' in x.film ? x.film.id : undefined)
    if (v == null && 'title' in x) v = x.id
  }
  if ((typeof v !== 'string' && typeof v !== 'number') || !String(v).trim()) throw new Error('Сервер не повернув ID фільму в обраному.')
  return String(v)
}
function same(token: string | undefined) {
  if (!token || token !== readSession()?.accessToken) throw new Error('Сесію змінено. Відкрий обране ще раз.')
}
export async function getServerFavorites(): Promise<string[]> {
  const token = readSession()?.accessToken
  const route = await published('get', candidates(roots, ['GetMy','GetMine','GetMyFavorites','My','Mine','GetUserFavorites','me']), label)
  if (route.params.some(p => p.required)) throw new Error('Сервер використовує інший формат обраного.')
  same(token)
  const { data } = await apiClient.get<unknown>(route.path)
  const list: unknown = Array.isArray(data) ? data : data && typeof data === 'object' && 'items' in data ? data.items : null
  if (!Array.isArray(list)) throw new Error('Сервер не повернув список обраного.')
  return [...new Set(list.map(rowId))]
}
async function change(id: string, add: boolean) {
  const token = readSession()?.accessToken
  const verb = add ? 'post' : 'delete'
  const route = await published(verb, candidates(roots, add ? ['Add','Create','AddFavorite','{filmId}',''] : ['Remove','Delete','RemoveFavorite','{filmId}']), label)
  const param = route.params.find(p => ['filmid','movieid'].includes(p.name.toLowerCase()) && ['query','path'].includes(p.in))
  const prop = Object.keys(route.props).find(p => ['filmid','movieid'].includes(p.toLowerCase()))
  if ((!param && !prop) || route.params.some(p => p.required && p !== param) || route.required.some(k => k !== prop)) throw new Error('Формат зміни обраного на сервері відрізняється.')
  same(token)
  const url = param?.in === 'path' ? route.path.replace('{' + param.name + '}', encodeURIComponent(id)) : route.path
  const { data } = await apiClient.request({ method: verb, url, params: param?.in === 'query' ? { [param.name]: id } : undefined, data: prop ? { [prop]: id } : undefined })
  if (data === false || (data && typeof data === 'object' && (data.success === false || data.error || data.errors)) || (typeof data === 'string' && /^\s*</.test(data))) throw new Error('Сервер не підтвердив зміну обраного.')
}
export const addServerFavorite = (id: string) => change(id, true)
export const removeServerFavorite = (id: string) => change(id, false)
