import { useCallback, useEffect, useState } from 'react'
import { useAppSelector } from '../../app/hooks'
import { apiError } from '../../api/apiError'
import { getSubscription, NO_SUBSCRIPTION, type Subscription } from './subscription.api'

export function useSubscription() {
  const session = useAppSelector((state) => state.auth.session)
  const email = session?.email
  const [state, setState] = useState<{ key: string; subscription?: Subscription; error?: string }>()
  const [attempt, setAttempt] = useState(0)
  const key = email ? `${email}:${attempt}:${session?.accessToken}` : ''

  useEffect(() => {
    if (!key) return
    let active = true
    getSubscription()
      .then((subscription) => active && setState({ key, subscription }))
      .catch((cause: unknown) => active && setState({ key, error: apiError(cause) }))
    return () => { active = false }
  }, [key])

  const current = state?.key === key ? state : undefined
  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    function restore(e: PageTransitionEvent) { if (e.persisted) reload() }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [reload])
  return {
    loggedIn: Boolean(session),
    loading: Boolean(key && !current),
    subscription: session ? current?.subscription ?? NO_SUBSCRIPTION : NO_SUBSCRIPTION,
    error: current?.error,
    canWatch: (filmLevel: number, planId?: string) => {
      const sub = current?.subscription
      if (!session || !sub?.hasAccess) return false
      if (planId && sub.planId === planId) return true
      return filmLevel > 0 && sub.level !== null && sub.level >= filmLevel
    },
    reload,
  }
}

export function formatDate(iso: string | null): string {
  const timeZone = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? 'UTC' : undefined
  return iso ? new Date(iso).toLocaleDateString('uk-UA', { timeZone, day: 'numeric', month: 'long', year: 'numeric' }) : '—'
}
