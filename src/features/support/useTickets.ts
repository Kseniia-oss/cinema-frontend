import { useCallback, useEffect, useRef, useState } from 'react'
import { useAppSelector } from '../../app/hooks'
import { apiBaseUrl, apiClient } from '../../api/apiClient'
import { apiError } from '../../api/apiError'
import { readSession } from '../auth/auth.session'
import { getMyTickets, getQueue, type SupportTicket } from './support.api'

function useChat(rooms: string, reload: () => void) {
  const session = useAppSelector(s => s.auth.session)
  const [offline, setOffline] = useState('')
  useEffect(() => {
    if (!rooms || !session) return
    const ids: string[] = JSON.parse(rooms)
    let stopped = false
    let timer: number | undefined
    let disconnect: (() => Promise<void>) | undefined
    const refresh = () => { if (!stopped) reload() }
    async function connect() {
      const { HubConnectionBuilder, HubConnectionState, LogLevel } = await import('@microsoft/signalr')
      if (stopped) return
      const url = new URL('/chatHub', new URL(apiBaseUrl, window.location.origin))
      const connection = new HubConnectionBuilder()
        .withUrl(url.href, {
          accessTokenFactory: () => {
            const current = readSession()
            if (!current || current.email !== session?.email) throw new Error('Сесія завершена.')
            return current.accessToken
          },
        })
        .configureLogging(LogLevel.None)
        .withAutomaticReconnect()
        .build()
      const join = async () => {
        if (stopped) return
        await Promise.all(ids.map(id => connection.invoke('JoinChat', id, session?.userName)))
        if (!stopped) setOffline('')
        refresh()
      }
      const retry = () => {
        if (stopped) return
        setOffline(rooms)
        window.clearTimeout(timer)
        timer = window.setTimeout(() => { void start() }, 15000)
      }
      async function start() {
        if (stopped || connection.state !== HubConnectionState.Disconnected) return
        try {
          await connection.start()
          await join()
        } catch {
          await connection.stop()
          retry()
        }
      }
      connection.on('ReceiveMessage', refresh)
      connection.on('TicketClosed', refresh)
      connection.onreconnecting(() => { if (!stopped) setOffline(rooms) })
      connection.onreconnected(() => join().catch(() => connection.stop()))
      connection.onclose(retry)
      disconnect = async () => {
        if (connection.state === HubConnectionState.Connected) {
          await Promise.allSettled(ids.map(id => connection.send('LeaveChat', id, session?.userName)))
        }
        await connection.stop()
      }
      await start()
    }
    void connect().catch(() => { if (!stopped) setOffline(rooms) })
    return () => {
      stopped = true
      window.clearTimeout(timer)
      void disconnect?.().catch(() => undefined)
    }
  }, [rooms, reload, session])
  return rooms && offline === rooms ? 'Зв’язок із чатом перервано. Оновлюємо повідомлення кожні 15 секунд.' : ''
}

export function useTickets(operator: boolean) {
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState<{ tickets?: SupportTicket[]; error?: string; revision: number }>()
  const refresh = useCallback(() => setRevision(n => n + 1), [])
  const agentId = useRef('')
  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    async function load() {
      if (!operator) return getMyTickets(signal)
      let id = agentId.current
      if (!id) {
        const { data } = await apiClient.get('/api/Profile/GetProfile', { signal })
        if (!data?.id) throw new Error('Не вдалося визначити оператора.')
        id = String(data.id)
        if (!signal.aborted) agentId.current = id
      }
      return getQueue(signal, id)
    }
    load().then(tickets => {
      if (!signal.aborted) setState({ revision, tickets })
    }).catch(e => {
      if (!signal.aborted) setState(prev => ({ tickets: prev?.tickets, revision, error: apiError(e) }))
    })
    return () => controller.abort()
  }, [revision, operator])

  const tickets = state?.tickets ?? []
  const live = tickets.filter(t => t.live && t.status !== 'closed' && (!operator || t.agentId)).map(t => t.id).sort()
  const connectionError = useChat(live.length ? JSON.stringify(live) : '', refresh)
  const loading = state?.revision !== revision
  useEffect(() => {
    const reload = () => { if (!document.hidden && !loading) refresh() }
    const timer = window.setInterval(reload, live.length ? 15000 : 30000)
    document.addEventListener('visibilitychange', reload)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', reload)
    }
  }, [refresh, loading, live.length])
  return { tickets, loading, error: state?.error || connectionError, refresh, ready: Boolean(state?.tickets) }
}
