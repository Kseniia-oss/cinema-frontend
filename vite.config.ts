import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

import { weekPreview } from './scripts/week-preview.ts'

function catalogPreview(withAccount: boolean): Plugin {
  const source = fileURLToPath(new URL('./scripts/films.json', import.meta.url))
  const films = (JSON.parse(readFileSync(source, 'utf8')) as { title: string; year: number; genre: string; description: string }[]).map((f, i) => ({
    id: 'demo-' + String(i + 1).padStart(2, '0'), title: f.title, year: f.year,
    genre: f.genre, description: f.description, rating: null,
    requiredSubscription: i % 3 === 2 ? (i % 2 ? 3 : 2) : 1, // кожен третій фільм — Standard або Pro
  }))
  const demo = withAccount ? weekPreview(films.map(f => f.id), films.filter(f => f.requiredSubscription > 1).map(f => f.id)) : null
  return {
    name: 'astera-catalog-preview',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (!url.pathname.startsWith('/api/') && !url.pathname.startsWith('/swagger/')) return next()
        const json = (status: number, value: unknown) => {
          res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
          res.end(JSON.stringify(value))
        }
        if (demo && (url.pathname.startsWith('/api/Favorites/') || url.pathname.startsWith('/api/Subscription/') || url.pathname.startsWith('/api/Payments/') || url.pathname === '/api/Video/GetTempUrl' || /^\/api\/Auth\/(login|logout)$/.test(url.pathname))) {
          void demo.handle(req, res, url.pathname).catch(next)
          return
        }
        if (req.method !== 'GET') return json(503, 'У локальному перегляді дії з акаунтом і сервером недоступні.')
        if (url.pathname === '/api/Film/GetAll') return json(200, films)
        if (url.pathname === '/api/FilmSearch') {
          const title = (url.searchParams.get('Title') ?? '').trim().toLocaleLowerCase('uk')
          const year = url.searchParams.get('Year')
          const matches = films.filter(f => (!year || String(f.year) === year) && f.title.toLocaleLowerCase('uk').includes(title))
          const page = Math.max(1, Number(url.searchParams.get('Page')) || 1)
          const pageSize = Math.max(1, Number(url.searchParams.get('PageSize')) || 12)
          return json(200, { items: matches.slice((page - 1) * pageSize, page * pageSize), page, pageSize,
            totalCount: matches.length, totalPages: Math.ceil(matches.length / pageSize) })
        }
        const film = films.find(f => f.id === url.searchParams.get('id'))
        if (url.pathname === '/api/Film/Get') return film ? json(200, film) : json(404, 'Фільм не знайдено.')
        if (url.pathname === '/api/Poster/Get' && film) {
          const path = new URL('./scripts/posters/' + film.id.slice(5) + '.jpg', import.meta.url)
          const bytes = readFileSync(path)
          res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': bytes.length })
          return res.end(bytes)
        }
        if (['/api/Participant/GetAll', '/api/FilmParticipationController/GetAll', '/api/Trailer/GetAllTrailersData'].includes(url.pathname)) return json(200, [])
        if (url.pathname === '/swagger/v1/swagger.json') return json(200, { paths: {
          '/api/Video/GetTempUrl': { get: {} }, '/api/Subscription/Get': { get: {} },
          '/api/Payments/createSession': { post: {} }, '/api/Payments/createCustomerPortalSession': { post: {} },
          '/api/Film/Create': { post: { requestBody: { content: { 'application/json': { schema: { properties: { requiredSubscription: {} } } } } } } },
        } })
        return json(404, 'У локальній добірці цього матеріалу немає.')
      })
    },
  }
}
export default defineConfig(({ mode }) => ['catalog-preview', 'week-preview'].includes(mode)
  ? { plugins: [react(), catalogPreview(mode === 'week-preview')], define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('/') } }
  : { plugins: [react()] })
