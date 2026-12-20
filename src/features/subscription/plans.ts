import axios from 'axios'
import { useEffect, useState } from 'react'
import { apiClient } from '../../api/apiClient'
import { apiError } from '../../api/apiError'
import { useAppSelector } from '../../app/hooks'
import { levelName, PLAN_PRICE_LABELS, resolveLevel } from './subscription.api'

const list = '/api/Tariff/GetAllTariffs'
const periods = { month: 'місяць', year: 'рік', week: 'тиждень' }
export type Draft = { title: string; description: string; price: number }
export type Plan = Draft & {
  id?: string; level: number; label: string; period: string
}
function parse(data: unknown): Plan[] {
  if (!Array.isArray(data)) throw new Error('Невідомий формат тарифів.')
  const seen = new Set<string>()
  return data.filter(item => item?.isActive !== false).map(item => {
    const id = String(item?.id ?? '').trim()
    const title = typeof item?.title === 'string' ? item.title.trim() : ''
    const currency = String(item?.currency ?? 'USD').toUpperCase()
    const period = periods[(item?.period ?? 'month') as keyof typeof periods]
    if (!id || seen.has(id) || !title || !Number.isFinite(item.price) || item.price < 0 ||
        !/^[A-Z]{3}$/.test(currency) || typeof period !== 'string')
      throw new Error('Не вдалося прочитати умови тарифу.')
    seen.add(id)
    return {
      id, title, period, description: String(item.description ?? ''), price: Number(item.price),
      level: resolveLevel(item.level ?? title) ?? 0,
      label: new Intl.NumberFormat('uk-UA', { style: 'currency', currency, minimumFractionDigits: 0 }).format(item.price),
    }
  }).sort((a,b) => a.price - b.price)
}

async function loadPlans(admin: boolean, signal: AbortSignal): Promise<Plan[]> {
  const custom = import.meta.env.VITE_PLANS_PATH?.trim()
  try {
    const { data } = await apiClient.get(!admin && custom || list, { signal })
    return parse(data?.items ?? data)
  } catch (error) {
    if (!axios.isAxiosError(error)) throw error
    if (!admin && [401,403].includes(error.response?.status ?? 0))
      throw new Error('Список тарифів зараз недоступний. Спробуй пізніше.', { cause: error })
    if (admin || custom || error.response?.status !== 404) throw error
    if (import.meta.env.VITE_TARIFF_MODE === 'dynamic') throw error
    return [2,3].map(level => ({ title: levelName(level), level, description: '', price: 0, label: PLAN_PRICE_LABELS[level], period: 'місяць' }))
  }
}

export function usePlans(admin = false) {
  const token = useAppSelector(s => s.auth.session?.accessToken)
  const [attempt, retry] = useState(0)
  const [result, set] = useState<{ plans?: Plan[]; error?: string; attempt: number; token?: string }>()
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    loadPlans(admin,signal).then(plans => {
      if (!signal.aborted) set({ plans, attempt, token })
    }).catch(e => { if (!signal.aborted) set({ error: apiError(e), attempt, token }) })
    return () => controller.abort()
  }, [admin, attempt, token])
  const current = result?.attempt === attempt && result.token === token ? result : null
  return { plans: current?.plans || [], error: current?.error, loading: !current, reload: () => retry(n => n + 1) }
}

export async function createPlan({ title, description, price }: Draft) {
  if (!title.trim() || !description.trim() || !Number.isFinite(price) || price <= 0)
    throw new Error('Перевір назву, умови й ціну тарифу.')
  const { data } = await apiClient.post('/api/Tariff/CreateTariff', { title: title.trim(), description: description.trim(), price })
  if (!data?.id) throw new Error('Сервер не підтвердив створення. Онови список перед повтором.')
}

export async function deletePlan(id: string) {
  await apiClient.delete('/api/Tariff/DeleteTariff/' + encodeURIComponent(id))
}
