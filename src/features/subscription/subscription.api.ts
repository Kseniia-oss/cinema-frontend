import { apiClient } from '../../api/apiClient'

/**
 * ВАЖЛИВО: маршрути нижче — робочі припущення, поки Себастьян і Олександр
 * не скинули остаточний Swagger. Коли відповідь буде — міняємо ТІЛЬКИ цей об'єкт.
 */
export const SUBSCRIPTION_ROUTES = {
  current: '/api/Subscription/Get', // GET  → дані підписки користувача
  checkout: '/api/Payments/createSession', // POST ?level=2|3 → посилання на Stripe Checkout (опубліковано)
  portal: '/api/Payments/createCustomerPortalSession', // POST → посилання на кабінет Stripe (опубліковано)
  videoLink: '/api/Video/GetTempUrl', // GET ?id= → тимчасове посилання на відео (опубліковано)
} as const

/** Ціни лише для відображення. Реальну суму бере Stripe на сервері. За замовчуванням — ціни від бекендера ($10 і $15). */
export const PLAN_PRICE_LABELS: Record<number, string> = {
  2: import.meta.env.VITE_PRICE_STANDARD?.trim() || '$10',
  3: import.meta.env.VITE_PRICE_PRO?.trim() || '$15',
}

/** Рівні з бекенду (enum SubscriptionLevel, оновлено 06.12): 1 — Free, 2 — Standard, 3 — Pro. */
export const LEVEL_FREE = 1
export const LEVEL_STANDARD = 2
export const LEVEL_PRO = 3
export const LEVEL_NAMES: Record<number, string> = { 1: 'Безкоштовний', 2: 'Standard', 3: 'Pro' }
export const levelName = (level: number) => LEVEL_NAMES[level] ?? `Рівень ${level}`

export type SubscriptionStatus =
  | 'none'
  | 'pending'
  | 'active'
  | 'past_due'
  | 'canceled'

export interface Subscription {
  planName: string
  /** Рівень тарифу (1 Standard, 2 Pro); null — сервер його не повідомив. */
  level: number | null
  status: SubscriptionStatus
  paidUntil: string | null
  autoRenew: boolean
  hasAccess: boolean
}

export interface VideoLink {
  url: string
  expiresAt: number | null
}

function pick(source: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) if (source[key] != null) return source[key]
  return undefined
}

function toStatus(value: unknown): SubscriptionStatus {
  const text = String(value ?? '').toLowerCase().replace(/[\s-]/g, '_')
  if (['active', 'trialing', 'paid'].includes(text)) return 'active'
  if (['pending', 'incomplete', 'processing'].includes(text)) return 'pending'
  if (['past_due', 'pastdue', 'unpaid', 'failed', 'payment_failed'].includes(text)) return 'past_due'
  if (['canceled', 'cancelled', 'expired', 'ended', 'inactive'].includes(text)) return 'canceled'
  return 'none'
}

export const NO_SUBSCRIPTION: Subscription = {
  planName: '',
  level: null,
  status: 'none',
  paidUntil: null,
  autoRenew: false,
  hasAccess: false,
}

export function parseSubscription(data: unknown): Subscription {
  if (!data || typeof data !== 'object') return NO_SUBSCRIPTION
  const raw = data as Record<string, unknown>

  const status = toStatus(pick(raw, ['status', 'state', 'subscriptionStatus']))
  const end = pick(raw, ['paidUntil', 'currentPeriodEnd', 'periodEnd', 'endDate', 'expiresAt'])
  const paidUntil = typeof end === 'string' && Number.isFinite(Date.parse(end)) ? end : null
  const autoRaw = pick(raw, ['autoRenew', 'autoRenewal', 'isAutoRenew'])
  const cancelAtEnd = pick(raw, ['cancelAtPeriodEnd'])
  const autoRenew = typeof autoRaw === 'boolean' ? autoRaw : cancelAtEnd === true ? false : status === 'active'
  const planRaw = pick(raw, ['planName', 'plan', 'tariff', 'tier', 'name'])
  const levelRaw = pick(raw, ['level', 'subscriptionLevel', 'tierLevel', 'plan', 'tier'])
  const levelByName = typeof levelRaw === 'string'
    ? Object.entries(LEVEL_NAMES).find(([, name]) => name.toLowerCase() === levelRaw.toLowerCase())?.[0]
    : undefined
  const levelNumber = typeof levelRaw === 'number' ? levelRaw : levelByName !== undefined ? Number(levelByName) : null
  const planName = typeof planRaw === 'string' ? planRaw : typeof planRaw === 'number' ? levelName(planRaw) : ''

  // Після вимкнення автопродовження доступ лишається до кінця оплаченого періоду.
  const stillPaid = paidUntil !== null && Date.parse(paidUntil) > Date.now()
  const serverFlag = pick(raw, ['hasAccess', 'isActive'])
  const hasAccess =
    typeof serverFlag === 'boolean'
      ? serverFlag
      : status === 'active' || ((status === 'canceled' || status === 'past_due') && stillPaid)

  return { planName, level: levelNumber, status: hasAccess && status === 'none' ? 'active' : status, paidUntil, autoRenew, hasAccess }
}

export async function getSubscription(): Promise<Subscription> {
  if (!(await serverHasRoute('get', SUBSCRIPTION_ROUTES.current))) return NO_SUBSCRIPTION
  try {
    const { data } = await apiClient.get<unknown>(SUBSCRIPTION_ROUTES.current)
    return parseSubscription(data)
  } catch (cause) {
    // 404/204 = у користувача ще немає підписки
    if (typeof cause === 'object' && cause && 'response' in cause) {
      const status = (cause as { response?: { status?: number } }).response?.status
      if (status === 404 || status === 204) return NO_SUBSCRIPTION
    }
    throw cause
  }
}

/** Редірект дозволяємо лише на Stripe або на наш власний сайт. */
export function safeRedirectUrl(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Сервер не повернув посилання.')
  const target = new URL(value, window.location.origin)
  const trusted =
    target.origin === window.location.origin ||
    (target.protocol === 'https:' && /(^|\.)stripe\.com$/i.test(target.hostname))
  if (!trusted) throw new Error('Сервер повернув неочікуване посилання.')
  return target.toString()
}

async function redirectPost(route: string, params?: Record<string, number>): Promise<string> {
  const { data } = await apiClient.post<unknown>(route, undefined, { params })
  const raw = typeof data === 'string' ? data : (data as Record<string, unknown> | null)?.url ?? (data as Record<string, unknown> | null)?.checkoutUrl ?? (data as Record<string, unknown> | null)?.sessionUrl
  return safeRedirectUrl(raw)
}

/* ---------- Що реально опубліковано на сервері (живий Swagger) ---------- */
type Operation = { requestBody?: { content?: Record<string, { schema?: { $ref?: string; properties?: Record<string, unknown> } }> } }
type Swagger = { paths?: Record<string, Record<string, Operation>>; components?: { schemas?: Record<string, { properties?: Record<string, unknown> }> } }
let swaggerCache: Promise<Swagger> | undefined

function loadSwagger(): Promise<Swagger> {
  if (!swaggerCache) {
    const base = import.meta.env.VITE_API_BASE_URL?.trim()
    swaggerCache = (async () => {
      if (!base) throw new Error('no api')
      const response = await fetch(new URL('/swagger/v1/swagger.json', new URL(base, window.location.origin)), {
        credentials: 'omit', signal: AbortSignal.timeout(8000),
      })
      if (!response.ok) throw new Error('swagger')
      return (await response.json()) as Swagger
    })().catch((cause) => { swaggerCache = undefined; throw cause })
  }
  return swaggerCache
}

export async function serverHasRoute(verb: 'get' | 'post' | 'put', route: string): Promise<boolean> {
  try {
    const doc = await loadSwagger()
    const path = Object.keys(doc.paths ?? {}).find((p) => p.toLowerCase() === route.toLowerCase())
    return Boolean(path && doc.paths?.[path]?.[verb])
  } catch {
    return false
  }
}

/** Як сервер називає поле рівня доступу у FilmDto (null — поки не приймає взагалі). */
export async function serverFilmAccessField(): Promise<'requiredSubscription' | 'subscriptionLevel' | null> {
  try {
    const doc = await loadSwagger()
    const path = Object.keys(doc.paths ?? {}).find((p) => p.toLowerCase() === '/api/film/create')
    const schema = path ? doc.paths?.[path]?.post?.requestBody?.content?.['application/json']?.schema : undefined
    const resolved = schema?.$ref ? doc.components?.schemas?.[schema.$ref.split('/').pop() ?? ''] : schema
    const names = Object.keys(resolved?.properties ?? {}).map((name) => name.toLowerCase())
    if (names.includes('requiredsubscription')) return 'requiredSubscription'
    if (names.includes('subscriptionlevel')) return 'subscriptionLevel'
    return null
  } catch {
    return null
  }
}

async function requireRoute(verb: 'get' | 'post', route: string, feature: string) {
  if (!(await serverHasRoute(verb, route))) throw new Error(feature + ' поки недоступне: сервер ще не підключив цю функцію.')
}

/** level: 2 — Standard, 3 — Pro (query-параметр createSession). */
export async function startCheckout(level: number) {
  await requireRoute('post', SUBSCRIPTION_ROUTES.checkout, 'Оформлення підписки')
  return redirectPost(SUBSCRIPTION_ROUTES.checkout, { level })
}
export async function openBillingPortal() {
  await requireRoute('post', SUBSCRIPTION_ROUTES.portal, 'Керування підпискою')
  return redirectPost(SUBSCRIPTION_ROUTES.portal)
}

export async function getVideoLink(movieId: string): Promise<VideoLink> {
  const { data } = await apiClient.get<unknown>(SUBSCRIPTION_ROUTES.videoLink, { params: { id: movieId } })
  const raw = typeof data === 'string' ? { url: data } : ((data ?? {}) as Record<string, unknown>)
  const url = pick(raw, ['url', 'link', 'videoUrl', 'sasUrl'])
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) throw new Error('Сервер не повернув посилання на відео.')

  const at = pick(raw, ['expiresAt', 'expiresOn', 'expiration', 'expires'])
  const inSeconds = pick(raw, ['expiresIn', 'expiresInSeconds'])
  let expiresAt: number | null = null
  if (typeof at === 'string' && Number.isFinite(Date.parse(at))) expiresAt = Date.parse(at)
  else if (typeof inSeconds === 'number') expiresAt = Date.now() + inSeconds * 1000
  return { url, expiresAt }
}

const RETURN_KEY = 'astera.subscription.returnFilm'
export function rememberReturnFilm(id: string | null) {
  try {
    if (id) sessionStorage.setItem(RETURN_KEY, id)
    else sessionStorage.removeItem(RETURN_KEY)
  } catch { /* приватний режим — просто не запам'ятаємо */ }
}
export function readReturnFilm(): string | null {
  try { return sessionStorage.getItem(RETURN_KEY) } catch { return null }
}
