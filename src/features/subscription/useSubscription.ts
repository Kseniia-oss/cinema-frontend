import { useCallback, useEffect, useState } from 'react'
import { useAppSelector } from '../../app/hooks'
import { apiError } from '../../api/apiError'
import { hasRole, ROLE_SUBSCRIPTIONS } from '../auth/roles'
import { getSubscription, MissingTariffError, NO_SUBSCRIPTION, type Subscription } from './subscription.api'

export function useSubscription() {
  const session = useAppSelector((state) => state.auth.session)
  const email = session?.email
  const [state, setState] = useState<{ key: string; email?: string; subscription?: Subscription; error?: string; missingTariff?: boolean }>()
  const [attempt, setAttempt] = useState(0)
  const key = email ? `${email}:${attempt}:${session?.accessToken}` : ''

  useEffect(() => {
    if (!key) return
    let active = true
    getSubscription()
      .then((subscription) => active && setState({ key, email, subscription }))
      .catch((cause: unknown) => active && setState({ key, error: apiError(cause), missingTariff: cause instanceof MissingTariffError }))
    return () => { active = false }
  }, [key, email])

  const current = state?.key === key ? state : undefined
  const validated = current?.subscription ?? (!current && state?.email === email ? state?.subscription : undefined)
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
    missingTariff: !!current?.missingTariff,
    managePlans: hasRole(session, ROLE_SUBSCRIPTIONS),
    canWatch: (filmLevel: number, planId?: string, price?: number) => {
      const sub = validated
      if (!session || !sub?.hasAccess || (filmLevel === 0 && !planId)) return false
      if (price !== undefined && sub.price !== undefined) return sub.price >= price
      if (planId && sub.planId) return sub.planId === planId || (filmLevel === 2 && sub.level === 3)
      return filmLevel > 0 && sub.level !== null && sub.level >= filmLevel
    },
    reload,
  }
}

export function formatDate(iso: string | null): string {
  const timeZone = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? 'UTC' : undefined
  return iso ? new Date(iso).toLocaleDateString('uk-UA', { timeZone, day: 'numeric', month: 'long', year: 'numeric' }) : '—'
}
