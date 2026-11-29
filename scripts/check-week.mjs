import assert from 'node:assert/strict'
import { createServer } from 'vite'

function storage() {
  const values = new Map()
  return { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, String(v)), removeItem: k => values.delete(k) }
}

const calls = []
let failNext = false
const backend = await createServer({
  mode: 'week-preview', logLevel: 'silent', server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [{ name: 'verify-week-requests', enforce: 'pre', configureServer(server) {
    server.middlewares.use((req, res, next) => {
      calls.push([req.method, req.url])
      if (failNext && req.method === 'POST' && req.url.startsWith('/api/Favorites/Add?')) {
        failNext = false
        res.writeHead(503); res.end(); return
      }
      next()
    })
  } }],
})
globalThis.localStorage = storage()
globalThis.sessionStorage = storage()
let client
try {
  await backend.listen()
  const address = backend.httpServer.address()
  const origin = 'http://127.0.0.1:' + address.port
  globalThis.window = { location: new URL(origin) }
  async function boot() {
    if (client) await client.close()
    client = await createServer({ configFile: false, mode: 'week-preview', logLevel: 'silent',
      server: { middlewareMode: true, hmr: false, watch: null },
      define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(origin) } })
    const load = p => client.ssrLoadModule('/src/' + p + '.ts')
    const { store } = await load('app/store')
    const auth = await load('features/auth/auth.api')
    const session = await load('features/auth/auth.session')
    const { sessionStarted } = await load('features/auth/authSlice')
    const fav = await load('features/favorites/favoritesSlice')
    const { searchCatalog } = await load('features/movies/catalogSearch.api')
    const api = await load('features/favorites/favorites.api')
    return { store, auth, session, sessionStarted, fav, searchCatalog, api }
  }
  let c = await boot()
  const term = 'Шоушенка'
  const search = (name, year) => c.searchCatalog(name, year, new AbortController().signal)
  const [movie] = await search(term, 1994)
  assert.equal(movie.title, 'Втеча з Шоушенка')
  assert.equal((await search(term, 2008)).length, 0)
  assert.ok((await search('', 1994)).length > 1)
  assert.ok(calls.some(([m, url]) => { const u = new URL(url, origin); return m === 'GET' && u.pathname === '/api/FilmSearch' && u.searchParams.get('Title') === term && u.searchParams.get('Year') === '1994' }))
  assert.ok(!calls.some(([, u]) => u.startsWith('/api/Film/GetAll')))
  assert.equal((await search('', undefined)).length, 26)
  assert.ok(calls.some(([, url]) => url.startsWith('/api/FilmSearch?') && url.includes('Page=2')))
  console.log('OK: server search by title and year, empty result, no full-list request')

  const id = movie.id, existing = 'demo-02'
  c.store.dispatch(c.fav.toggleGuest(id))
  c.store.dispatch(c.fav.toggleGuest(existing))
  c = await boot()
  assert.deepEqual(c.store.getState().favorites.guestIds, [id, existing])
  const creds = { userName: 'demo-user', email: 'demo@example.test', password: 'AsteraDemo29' }
  async function login() {
    const s = await c.auth.loginUser(creds)
    c.session.saveSession(s)
    c.store.dispatch(c.sessionStarted(s))
  }
  await login()
  await c.api.addServerFavorite(existing)
  const postsFor = target => calls.filter(([m, u]) => m === 'POST' && u === '/api/Favorites/Add?filmId=' + target).length
  failNext = true
  await c.store.dispatch(c.fav.refreshAccountFavorites())
  assert.deepEqual(c.store.getState().favorites.guestIds, [id])
  assert.ok(c.store.getState().favorites.error)
  console.log('OK: partial failure preserves the unsaved selection and reports an error')

  await Promise.all([c.store.dispatch(c.fav.refreshAccountFavorites()), c.store.dispatch(c.fav.refreshAccountFavorites())])
  assert.deepEqual(c.store.getState().favorites.guestIds, [])
  assert.deepEqual(new Set(await c.api.getServerFavorites()), new Set([id, existing]))
  assert.equal(postsFor(existing), 1)
  assert.equal(postsFor(id), 2)
  c = await boot()
  assert.ok(c.store.getState().auth.session)
  await c.store.dispatch(c.fav.refreshAccountFavorites())
  assert.deepEqual(new Set(c.store.getState().favorites.serverIds), new Set([id, existing]))
  assert.equal(postsFor(id), 2)
  console.log('OK: merge preserves existing favorites without duplicate writes; session and list survive reload')

  await c.store.dispatch(c.fav.toggleFavorite(id))
  assert.ok(calls.some(([m,u]) => m === 'POST' && u === '/api/Favorites/Remove?filmId=' + id))
  c = await boot()
  await c.store.dispatch(c.fav.refreshAccountFavorites())
  assert.deepEqual(c.store.getState().favorites.serverIds, [existing])
  assert.deepEqual(c.store.getState().favorites.guestIds, [])
  assert.equal(postsFor(id), 2)
  c.session.clearSession()
  c = await boot()
  await login()
  await c.store.dispatch(c.fav.refreshAccountFavorites())
  assert.deepEqual(await c.api.getServerFavorites(), [existing])
  console.log('OK: removal survives reload and a new login')
} finally {
  if (client) await client.close()
  await backend.close()
}
