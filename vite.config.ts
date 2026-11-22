import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

function catalogPreview(): Plugin {
  const source = fileURLToPath(new URL('./scripts/films.json', import.meta.url))
  const films = (JSON.parse(readFileSync(source, 'utf8')) as { title: string; year: number; genre: string; description: string }[]).map((f, i) => ({
    id: 'demo-' + String(i + 1).padStart(2, '0'), title: f.title, year: f.year,
    genre: f.genre, description: f.description, rating: null,
  }))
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
        if (req.method !== 'GET') return json(503, 'У локальному перегляді дії з акаунтом і сервером недоступні.')
        if (url.pathname === '/api/Film/GetAll') return json(200, films)
        const film = films.find(f => f.id === url.searchParams.get('id'))
        if (url.pathname === '/api/Film/Get') return film ? json(200, film) : json(404, 'Фільм не знайдено.')
        if (url.pathname === '/api/Poster/Get' && film) {
          const path = new URL('./scripts/posters/' + film.id.slice(5) + '.jpg', import.meta.url)
          const bytes = readFileSync(path)
          res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': bytes.length })
          return res.end(bytes)
        }
        if (['/api/Participant/GetAll', '/api/FilmParticipationController/GetAll', '/api/Trailer/GetAllTrailersData'].includes(url.pathname)) return json(200, [])
        if (url.pathname === '/swagger/v1/swagger.json') return json(200, { paths: {} })
        return json(404, 'У локальній добірці цього матеріалу немає.')
      })
    },
  }
}
export default defineConfig(({ mode }) => mode === 'catalog-preview'
  ? { plugins: [react(), catalogPreview()], define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('/') } }
  : { plugins: [react()] })
