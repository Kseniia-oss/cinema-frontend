import axios from 'axios'
import { apiClient } from '../../api/apiClient'
import { readSession } from '../auth/auth.session'

export const LEVEL_FREE = 1, LEVEL_STANDARD = 2, LEVEL_PRO = 3
export const LEVEL_NAMES: Record<number,string> = { 1: 'Free', 2: 'Standard', 3: 'Pro' }
export const levelName = (level: number) => LEVEL_NAMES[level] ?? 'Невідомий тариф'
export const PLAN_PRICE_LABELS: Record<number,string> = {
  2: import.meta.env.VITE_PRICE_STANDARD?.trim() || '$10',
  3: import.meta.env.VITE_PRICE_PRO?.trim() || '$15',
}
export type SubscriptionStatus = 'none' | 'active' | 'pending' | 'past_due' | 'canceled'
export type HistoryItem = { date: string; action: string; result: string }
export interface Subscription {
  level: number | null; planName: string; status: SubscriptionStatus
  paidUntil: string | null; autoRenew: boolean | null; hasAccess: boolean; history: HistoryItem[]
}
export const NO_SUBSCRIPTION: Subscription = {
  level: 1, planName: 'Free', status: 'none', paidUntil: null, autoRenew: false, hasAccess: false, history: [],
}
const profilePath = '/api/Profile/GetProfile'
const routes = {
  current: import.meta.env.VITE_SUBSCRIPTION_PATH?.trim() || profilePath,
  checkout: import.meta.env.VITE_CHECKOUT_PATH || '/api/Payments/createSession',
  portal: import.meta.env.VITE_PORTAL_PATH || '/api/Payments/createCustomerPortalSession',
  quote: import.meta.env.VITE_QUOTE_PATH || '/api/Payments/upgradePreview',
  upgrade: import.meta.env.VITE_UPGRADE_PATH || '/api/Payments/upgrade',
  status: import.meta.env.VITE_PAYMENT_STATUS_PATH?.trim(),
}
function record(value: unknown): Record<string,unknown> {
  return value && typeof value === 'object' ? value as Record<string,unknown> : {}
}
export function parseSubscription(value: unknown): Subscription {
  if (value === null) return NO_SUBSCRIPTION
  const data = record(value)
  const raw = data.subscription !== undefined ? record(data.subscription) : data
  if (data.subscription === null && !data.subscriptionLevel) return NO_SUBSCRIPTION
  const plan = raw.level ?? raw.subscriptionLevel ?? raw.plan ?? raw.planName ?? raw.tier
  const level = Number(plan) || Number(Object.keys(LEVEL_NAMES).find(k => LEVEL_NAMES[+k].toLowerCase() === String(plan).toLowerCase().replace(/^standart$/, 'standard')))
  const state = String(raw.status ?? raw.subscriptionStatus ?? raw.state ?? '').toLowerCase()
  if (level === 1 || state === 'none') return { ...NO_SUBSCRIPTION, history: history(raw.history) }
  if (![2,3].includes(level)) throw new Error('Сервер не вказав поточний тариф.')
  const end = raw.paidUntil ?? raw.currentPeriodEnd ?? raw.subscriptionEndDate ?? raw.endDate ?? raw.expiresAt ?? raw.expiryDate
  const paidUntil = typeof end === 'string' && Number.isFinite(Date.parse(end)) ? end : null
  const dateOnly = paidUntil && /^\d{4}-\d{2}-\d{2}$/.test(paidUntil)
  const expired = !!paidUntil && Date.parse(paidUntil) + (dateOnly ? 86400000 : 0) <= Date.now()
  const validPeriod = !state && !!paidUntil && raw.expiryDate === paidUntil && !expired && raw.hasAccess !== false && raw.isActive !== false
  const status = expired || ['canceled','cancelled','expired','inactive'].includes(state) ? 'canceled'
    : ['pending','incomplete','processing'].includes(state) ? 'pending'
    : ['past_due','failed','unpaid'].includes(state) ? 'past_due'
    : validPeriod || ['active','paid','trialing'].includes(state) || raw.hasAccess === true || raw.isActive === true ? 'active' : null
  if (!status) throw new Error('Сервер не підтвердив стан підписки.')
  const flag = raw.hasAccess ?? raw.isActive
  const hasAccess = !expired && (typeof flag === 'boolean' ? flag : status === 'active' || (status === 'canceled' && !!paidUntil && state !== 'expired'))
  const renewal = raw.autoRenew ?? raw.autoRenewal ?? raw.isAutoRenew
  const autoRenew = typeof renewal === 'boolean' ? renewal
    : typeof raw.cancelAtPeriodEnd === 'boolean' ? !raw.cancelAtPeriodEnd : null
  return { planName: levelName(level), level, status, paidUntil, autoRenew, hasAccess, history: history(raw.history) }
}
function history(items: unknown): HistoryItem[] {
  return Array.isArray(items) ? items.filter(i => i && typeof i.action === 'string' && typeof i.result === 'string' && Number.isFinite(Date.parse(i.date))) : []
}
export async function getSubscription(): Promise<Subscription> {
  if (routes.current !== profilePath) {
    try {
      const { data, status } = await apiClient.get(routes.current)
      return status === 204 ? NO_SUBSCRIPTION : parseSubscription(data)
    } catch (e) {
      if (!axios.isAxiosError(e) || e.response?.status !== 404) throw e
    }
  }
  const { data } = await apiClient.get(profilePath)
  if (!('subscription' in record(data) || 'subscriptionLevel' in record(data))) {
    throw new Error('Сервіс підписок недоступний. Онови дані трохи пізніше.')
  }
  return parseSubscription(data)
}
export function safeRedirectUrl(raw: unknown) {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('Сервер не повернув посилання на оплату.')
  const url = new URL(raw, location.origin)
  if (!['https://checkout.stripe.com','https://billing.stripe.com','https://invoice.stripe.com'].includes(url.origin)) throw new Error('Не вдалося перевірити адресу Stripe.')
  return url.href
}
export type Quote = { amount: number; currency: string; quoteId: string; expiresAt: string }
export async function getQuote(): Promise<Quote> {
  const { data } = await apiClient.get(routes.quote, { params: { level: 3 } })
  if (!Number.isSafeInteger(data?.amount) || data.amount < 0 || !/^[A-Z]{3}$/.test(data.currency) ||
    !data.quoteId || !(Date.parse(data.expiresAt) > Date.now())) throw new Error('Не вдалося підтвердити суму доплати.')
  return data
}
const key = () => 'astera.order:' + readSession()?.email
export type Order = { film: string | null; level: number; id: string | null; created: number }
export function readOrder(): Order | null {
  try {
    const order = JSON.parse(sessionStorage.getItem(key()) || 'null')
    return order && [2,3].includes(order.level) && Date.now() - order.created < 86400000 ? order : null
  } catch { return null }
}
export async function startCheckout(level: number, film: string | null, quote?: Quote) {
  if (quote && Date.parse(quote.expiresAt) <= Date.now()) throw new Error('Час дії суми минув. Онови розрахунок.')
  const owner = key()
  const { data } = await apiClient.post(quote ? routes.upgrade : routes.checkout, quote ? { quoteId: quote.quoteId } : null, { params: { level } })
  const url = safeRedirectUrl(typeof data === 'string' ? data : data?.url ?? data?.checkoutUrl ?? data?.sessionUrl)
  if (owner !== key()) throw new Error('Акаунт змінився. Повтори оформлення.')
  const id = data?.sessionId ?? new URL(url).pathname.match(/cs_(?:test|live)_[a-zA-Z0-9]+/)?.[0] ?? null
  sessionStorage.setItem(owner, JSON.stringify({ film, level, id, created: Date.now() }))
  return url
}
export async function openBillingPortal() {
  const { data } = await apiClient.post(routes.portal)
  return safeRedirectUrl(typeof data === 'string' ? data : data?.url ?? data?.sessionUrl ?? data?.portalUrl)
}
export async function checkPayment(sessionId: string, order: Order) {
  if (order.id && order.id !== sessionId) throw new Error('Номер платежу не збігається.')
  if (!routes.status && !order.id) throw new Error('Не вдалося зіставити оплату із замовленням.')
  if (routes.status) {
    const { data } = await apiClient.get(routes.status, { params: { sessionId } })
    if (['failed','cancelled','canceled','expired'].includes(data?.status)) return 'failed'
    if (!['paid','confirmed','succeeded'].includes(data?.status)) return 'pending'
  }
  const sub = await getSubscription()
  return sub.hasAccess && sub.level === order.level ? sub : 'pending'
}
export type VideoLink = { url: string; expiresAt: number | null }
export async function getVideoLink(id: string, signal?: AbortSignal): Promise<VideoLink> {
  const { data } = await apiClient.get('/api/Video/GetTempUrl', { params: { id }, signal })
  const raw = typeof data === 'string' ? data : data?.url ?? data?.videoUrl ?? data?.sasUrl ?? data?.link ?? data?.tempUrl
  if (!raw || typeof raw !== 'string') throw new Error('Відео поки недоступне.')
  const url = new URL(raw, location.origin)
  if (url.protocol !== 'https:' && url.origin !== location.origin) throw new Error('Недійсна адреса відео.')
  const end = Date.parse(data?.expiresAt ?? data?.expiration ?? data?.expiresOn ?? url.searchParams.get('se'))
  const ttl = Number(data?.expiresInSeconds ?? data?.expiresIn ?? (data?.expiryMinutes * 60))
  const expiresAt = Number.isFinite(end) ? end : ttl > 0 ? Date.now() + ttl * 1000 : null
  if (expiresAt && expiresAt <= Date.now()) throw new Error('Термін дії посилання минув.')
  return { url: url.href, expiresAt }
}
