import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

export function weekPreview(filmIds: string[], paidIds: string[] = []) {
  const favorites = new Set<string>()
  // Тестова підписка: після Checkout стає активною лише з 3-го запиту (імітація webhook)
  const sub = { started: false, polls: 0, autoRenew: true, paidUntil: '' }
  const subscribed = () => sub.started && sub.polls >= 3
  const sessions = new Map<string, number>()
  return {

    async handle(req: IncomingMessage, res: ServerResponse, path: string) {
      const json = (status: number, body: unknown) => {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify(body))
      }
      const token = req.headers.authorization?.replace(/^Bearer /, '') ?? ''
      if (path === '/api/Auth/login' && req.method === 'POST') {
        let body = ''
        for await (const part of req) {
          body += part
          if (body.length > 4096) return json(413, 'Запит завеликий.')
        }
        let credentials
        try { credentials = JSON.parse(body) } catch { return json(400, 'Некоректний запит.') }
        if (credentials?.userName !== 'demo-user' || credentials.email !== 'demo@example.test' || credentials.password !== 'AsteraDemo29')
          return json(401, 'Використай дані тестового акаунта.')
        const accessToken = randomUUID(), end = Date.now() + 3600000
        sessions.set(accessToken, end)
        return json(200, { userName: 'demo-user', email: 'demo@example.test', roles: ['User'], accessToken, refreshToken: randomUUID(), expiration: new Date(end).toISOString() })
      }
      if ((sessions.get(token) ?? 0) <= Date.now()) return json(401, 'Потрібно увійти.')
      if (path === '/api/Auth/logout' && req.method === 'POST') {
        sessions.delete(token)
        return json(200, true)
      }
      if (path === '/api/Subscription/Get' && req.method === 'GET') {
        if (!sub.started) return json(404, 'Підписки немає.')
        if (sub.started && sub.polls < 3) sub.polls += 1
        return json(200, {
          planName: 'Astera Premium', status: subscribed() ? 'active' : 'pending',
          paidUntil: sub.paidUntil, autoRenew: sub.autoRenew,
        })
      }
      if (path === '/api/Payments/createSession' && req.method === 'POST') {
        if (subscribed()) return json(409, 'Підписка вже активна.')
        sub.started = true; sub.polls = 0
        sub.paidUntil = new Date(Date.now() + 30 * 86400000).toISOString()
        return json(200, { url: '/subscription/success?session_id=cs_test_demo' })
      }
      if (path === '/api/Payments/createCustomerPortalSession' && req.method === 'POST') {
        sub.autoRenew = !sub.autoRenew // у демо кнопка перемикає автопродовження
        return json(200, { url: '/profile' })
      }
      if (path === '/api/Video/GetTempUrl' && req.method === 'GET') {
        const film = new URL(req.url ?? '/', 'http://localhost').searchParams.get('id') ?? ''
        if (paidIds.includes(film) && !subscribed()) return json(403, 'Потрібна підписка.')
        return json(404, 'Відео для цього фільму ще не додано.')
      }
      if (path === '/api/Favorites/Get' && req.method === 'POST') return json(200, [...favorites])
      const id = new URL(req.url ?? '/', 'http://localhost').searchParams.get('filmId') ?? ''
      if (!path.startsWith('/api/Favorites/') || !filmIds.includes(id)) return json(404, 'Фільм не знайдено.')
      if (req.method === 'POST' && path === '/api/Favorites/Add') favorites.add(id)
      else if (req.method === 'POST' && path === '/api/Favorites/Remove') favorites.delete(id)
      else return json(405, 'Невідомий метод.')
      return json(200, true)
    },
  }
}
