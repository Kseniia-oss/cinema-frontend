import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const fallback = readFileSync(new URL('../.env.example',import.meta.url),'utf8').match(/^VITE_API_BASE_URL=(.+)$/m)[1].trim()
const server = new URL(process.env.VITE_API_BASE_URL || fallback)
const origin = 'https://cinema-frontend-black.vercel.app'
async function request(path, params = {}) {
  const url = new URL(path, server)
  url.search = new URLSearchParams(params)
  const r = await fetch(url, { headers: { Origin: origin, Accept: 'application/json' }, signal: AbortSignal.timeout(50000) })
  assert.equal(r.status, 200, path + ': HTTP ' + r.status)
  if (path.startsWith('/api/')) assert.ok([origin, '*'].includes(r.headers.get('access-control-allow-origin')), path + ': CORS')
  return r.json()
}
const search = params => request('/api/FilmSearch', { Page: 1, PageSize: 16, SortBy: 3, Direction: 1, ...params })
const [contract, catalog] = await Promise.all([request('/swagger/v1/swagger.json'), search({})])
assert.ok(Array.isArray(catalog.items) && catalog.page === 1)
assert.equal(catalog.totalPages, Math.ceil(catalog.totalCount / 16))
assert.ok(catalog.items.length <= 16)
const [second, oldest, byTitle] = await Promise.all([
  search({ Page: 2 }),
  search({ SortBy: 2, Direction: 0 }),
  search({ SortBy: 0, Direction: 0, MinRating: 1 }),
])
assert.equal(second.page, 2)
assert.equal(second.items.length, Math.min(16, Math.max(0, second.totalCount - 16)))
assert.ok(second.items.every(item => !catalog.items.some(other => other.id === item.id)))
assert.ok(oldest.items.every((m, i, a) => !i || a[i-1].year <= m.year))
assert.ok(byTitle.items.every(m => m.rating >= 1))
console.log('OK: запит другої сторінки, сортування та фільтр рейтингу')
console.log('Azure, кількість фільмів: ' + catalog.totalCount + '. CORS: ' + origin)
const paths = Object.keys(contract.paths)
const billing = paths.filter(p => /subscription|payment|stripe|checkout|billing/i.test(p))
console.log('Оплата й підписка:', billing.length ? billing : 'маршрутів у Swagger не знайдено')
const film = catalog.items.find(m => m.title && m.id && m.year)
if (film) {
  const [byName, byId] = await Promise.all([
    search({Title: film.title, YearFrom: film.year, YearTo: film.year}),
    request('/api/Film/Get', { id: film.id }),
  ])
  assert.equal(byId.id, film.id)
  assert.ok(byName.items.some(m => m.id === film.id))
  assert.ok(byName.items.every(m => m.year === film.year))
  console.log('OK: назва, рік, деталі —', film.title, film.year)
  const year = film.year + 1
  const other = await search({Title: film.title, YearFrom: year, YearTo: year})
  assert.ok((other.items ?? []).every(m => m.year === year && m.id !== film.id))
  console.log('OK: інший рік виключає цей фільм')
} else console.log('Для перевірки пошуку потрібен фільм з назвою і роком')
