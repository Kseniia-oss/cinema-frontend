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
export function resolveLevel(value: unknown) {
  const key = String(value).trim().toLowerCase().split(/\s*\/\s*/)[0]
  if (['free','basic','базовий','1'].includes(key)) return 1
  if (['standard','standart','стандарт','2'].includes(key)) return 2
  if (['premium','pro','преміум','3'].includes(key)) return 3
  return null
}
export type SubscriptionStatus = 'none' | 'active' | 'pending' | 'past_due' | 'canceled'
export type HistoryItem = { date: string; action: string; result: string }
export interface Subscription {
  level: number | null; planId?: string; planName: string; status: SubscriptionStatus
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
  quote: import.meta.env.VITE_QUOTE_PATH?.trim(),
  upgrade: import.meta.env.VITE_UPGRADE_PATH?.trim(),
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
  const tariff = record(raw.tariff)
  const plan = tariff.level ?? raw.level ?? raw.subscriptionLevel ?? raw.plan ?? raw.planName ?? raw.tier ?? tariff.title
  const level = resolveLevel(plan)
  const state = String(raw.paymentStatus ?? raw.status ?? raw.subscriptionStatus ?? raw.state ?? '').toLowerCase()
  if (level === 1 || state === 'none') return { ...NO_SUBSCRIPTION, planName: level === 1 && typeof tariff.title === 'string' ? tariff.title : 'Free', history: history(raw.history) }
  if (!level && !(tariff.id && tariff.title)) throw new Error('Сервер не вказав поточний тариф.')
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
  const name = tariff.title ?? raw.planName
  return { planId: String(tariff.id ?? raw.planId ?? ''), planName: typeof name === 'string' && name.trim() ? name : levelName(level ?? 0), level, status, paidUntil, autoRenew, hasAccess, history: history(raw.history) }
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
export const upgradeAvailable = Boolean(routes.quote && routes.upgrade)
export type Quote = {
  amount: number; currency: string; quoteId: string; expiresAt: string
  periodStart: string; periodEnd: string
}
export async function getQuote(paidUntil: string | null, planId?: string): Promise<Quote> {
  if (!upgradeAvailable) throw new Error('Перехід поки недоступний.')
  const { data } = await apiClient.get(routes.quote, { params: planId ? { planId } : { level: 3 } })
  if (!Number.isSafeInteger(data?.amount) || data.amount < 0 || !/^[A-Z]{3}$/.test(data.currency) ||
    typeof data.quoteId !== 'string' || !data.quoteId.trim() || !(Date.parse(data.expiresAt) > Date.now()))
    throw new Error('Не вдалося підтвердити суму доплати.')
  if (!paidUntil || !(Date.parse(data.periodStart) < Date.parse(data.periodEnd)) ||
      Date.parse(data.periodEnd) !== Date.parse(paidUntil) || Date.parse(data.periodEnd) <= Date.now())
    throw new Error('Період доплати не збігається з оплаченим. Онови дані профілю.')
  return data
}
const key = () => 'astera.order:' + readSession()?.email
export type Order = { film: string | null; level: number; id: string | null; created: number; periodEnd?: string; planId?: string }
export function readOrder(): Order | null {
  try {
    const order = JSON.parse(sessionStorage.getItem(key()) || 'null')
    return order && ([2,3].includes(order.level) || (order.level === 0 && order.planId)) && Date.now() - order.created < 86400000 ? order : null
  } catch { return null }
}
export async function startCheckout(level: number, film: string | null, quote?: Quote, planId?: string, title?: string) {
  if (quote && (!upgradeAvailable || level !== 3)) throw new Error('Перехід поки недоступний.')
  if (planId && !quote && !title?.trim()) throw new Error('Оформлення цього тарифу поки недоступне.')
  if (quote && (Date.parse(quote.expiresAt) <= Date.now() || Date.parse(quote.periodEnd) <= Date.now())) throw new Error('Час дії суми минув. Онови розрахунок.')
  const owner = key()
  const path = quote ? routes.upgrade : routes.checkout
  const body = quote ? { quoteId: quote.quoteId, planId } : null
  const { data } = await apiClient.post(path, body, quote ? {} : { params: { level: planId ? title : level } })
  const url = safeRedirectUrl(typeof data === 'string' ? data : data?.url ?? data?.checkoutUrl ?? data?.sessionUrl)
  if (owner !== key()) throw new Error('Акаунт змінився. Повтори оформлення.')
  const id = data?.sessionId ?? new URL(url).pathname.match(/cs_(?:test|live)_[a-zA-Z0-9]+/)?.[0] ?? null
  sessionStorage.setItem(owner, JSON.stringify({ film, level, id, planId, periodEnd: quote?.periodEnd, created: Date.now() }))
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
  if ((!order.planId && sub.level !== order.level) || !sub.hasAccess || sub.status !== 'active') return 'pending'
  if (order.planId && order.planId !== sub.planId) return 'pending'
  if (order.periodEnd && (!sub.paidUntil || Date.parse(sub.paidUntil) !== Date.parse(order.periodEnd)))
    throw new Error('Перевір дату закінчення тарифу в профілі.')
  return sub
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
