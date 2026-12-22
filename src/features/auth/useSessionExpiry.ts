import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { readSession } from './auth.session'
import { sessionEnded, sessionStarted } from './authSlice'
import { refreshPlanSession } from './auth.api'

export function useSessionExpiry() {
  const dispatch = useAppDispatch()
  const session = useAppSelector(s => s.auth.session)
  useEffect(() => {
    if (!session) return
    let stopped = false
    let busy = false
    let retryAt = Date.parse(session.expiration) - Date.now() < 60000 ? Date.now() + 1500 : 0
    let timer: number
    const check = async () => {
      if (busy || stopped) return
      window.clearTimeout(timer)
      const saved = readSession()
      if (!saved || saved.email !== session.email) {
        dispatch(sessionEnded())
        return
      }
      if (saved.accessToken !== session.accessToken || saved.refreshToken !== session.refreshToken) {
        dispatch(sessionStarted(saved))
        return
      }
      const remaining = Date.parse(saved.expiration) - Date.now()
      const delay = Math.max(remaining - 60000, retryAt - Date.now())
      if (delay > 0 || document.hidden) {
        timer = window.setTimeout(check, Math.min(2147483647, remaining, document.hidden ? remaining : delay))
        return
      }
      busy = true
      try {
        const next = await refreshPlanSession()
        if (!stopped && readSession()?.refreshToken === next.refreshToken) dispatch(sessionStarted(next))
      } catch {
        retryAt = Date.now() + 25000
        if (!stopped) timer = window.setTimeout(check, Math.min(25000, remaining))
      } finally {
        busy = false
      }
    }
    void check()
    window.addEventListener('storage', check)
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      stopped = true
      clearTimeout(timer)
      window.removeEventListener('storage', check)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [dispatch, session])
}
