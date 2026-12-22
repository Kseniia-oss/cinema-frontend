import { useState, useEffect, useSyncExternalStore } from 'react'

type Entry = { at: number; kind: 'favorite' | 'completed' | 'rating' | 'watch' | 'share'; film: string; seconds: number }
type Review = { film: string; body: string; stars: number; date: number }
type Activity = {
  entries: Entry[]
  reviews: Review[]
  bio: string
  cover: number
  frame: number
  privacy: boolean[]
}
const empty: Activity = { entries: [], reviews: [], bio: '', cover: 0, frame: -1, privacy: [false, true, true, true] }
const key = (email: string) => 'astera.viewer.v1:' + email.toLowerCase()
const change = 'astera:viewer'
function get(email: string) {
  try { return email ? localStorage.getItem(key(email)) : null } catch { return null }
}
function parse(raw: string | null): Activity {
  try {
    const value = JSON.parse(raw || 'null')
    if (value && Array.isArray(value.entries) && Array.isArray(value.reviews)) return { ...empty, ...value }
  } catch { return empty }
  return empty
}
function subscribe(fn: () => void) {
  window.addEventListener(change, fn)
  window.addEventListener('storage', fn)
  return () => { window.removeEventListener(change, fn); window.removeEventListener('storage', fn) }
}
export function useActivity(email = '') {
  return parse(useSyncExternalStore(subscribe, () => get(email)))
}
export function updateActivity(email: string, edit: (current: Activity) => Partial<Activity>) {
  if (!email) return false
  try {
    const current = parse(get(email))
    localStorage.setItem(key(email), JSON.stringify({ ...current, ...edit(current) }))
    window.dispatchEvent(new Event(change))
    return true
  } catch { return false }
}
export function logAction(email: string | undefined, kind: Entry['kind'], film: string, seconds = 0) {
  if (!email) return
  updateActivity(email, ({ entries }) => {
    const at = Date.now()
    const same = entries.find(e => e.kind === kind && e.film === film && new Date(e.at).toDateString() === new Date(at).toDateString())
    if (same) {
      same.seconds += seconds
      same.at = at
      return { entries }
    }
    return { entries: [{ at, kind, film, seconds }, ...entries].slice(0, 2000) }
  })
}
export function summary(data: Activity, now: Date) {
  const day = new Date(now)
  day.setHours(0,0,0,0)
  const today = data.entries.filter(e => e.at >= +day)
  const start = new Date(day)
  start.setDate(day.getDate() - (day.getDay() + 6) % 7)
  const end = new Date(start)
  end.setDate(start.getDate() + 7)
  const week = data.entries.filter(e => e.at >= +start)
  const seconds = (a: Entry[]) => a.reduce((sum,e) => sum + e.seconds, 0)
  const count = (kind: Entry['kind']) => today.filter(e => e.kind === kind).length
  const completed = new Set(data.entries.filter(e => e.kind === 'completed').map(e => e.film))
  const tasks: [string, number, number, number][] = [
    ['Перегляньте 1 фільм', count('completed'), 1, 50],
    ['Додайте 3 фільми до обраного', count('favorite'), 3, 30],
    ['Оцініть фільм', count('rating'), 1, 20],
    ['Поділіться фільмом', count('share'), 1, 40],
  ]
  const daily = new Map<string,Record<string,number>>()
  const weeks = new Map<number,number>()
  for (const e of data.entries) {
    const date = new Date(e.at)
    const k = date.toDateString()
    const row = daily.get(k) || {}
    row[e.kind] = (row[e.kind] || 0) + 1
    daily.set(k,row)
    date.setHours(0,0,0,0)
    date.setDate(date.getDate() - (date.getDay()+6)%7)
    weeks.set(+date, (weeks.get(+date) || 0)+e.seconds)
  }
  const xp = [...daily.values()].reduce((sum,d) => sum + (d.completed ? 50 : 0) + (d.favorite >= 3 ? 30 : 0) + (d.rating ? 20 : 0) + (d.share ? 40 : 0),0) + 150 * [...weeks.values()].filter(s => s >= 36000).length
  const medals = [
    ['Новачок', true, 'Створити профіль'],
    ['Кінознавець', data.reviews.length > 0, 'Оцінити фільм'],
    ['Колекціонер', [...daily.values()].some(d => d.favorite >= 3), 'Зберегти 3 фільми за день'],
    ['Нічний глядач', data.entries.some(e => e.seconds > 0 && new Date(e.at).getHours() < 6), 'Дивитися між 00:00 і 06:00'],
    ['Марафонець', seconds(data.entries) >= 36000, 'Дивитися 10 годин'],
    ['Бліц-глядач', [...daily.values()].some(d => d.completed >= 2), 'Переглянути 2 фільми за день'],
  ] as const
  return { tasks, completed, medals, xp, hours: seconds(week)/3600, minutes: Math.floor(seconds(data.entries)/60), until: Math.ceil((+end - +now)/3600000) }
}

export function useViewer(email?: string) {
  const activity = useActivity(email)
  const [now, setNow] = useState(()=>new Date())
  useEffect(()=> {
    const timer = window.setInterval(()=>setNow(new Date()),60000)
    return ()=>window.clearInterval(timer)
  },[])
  return {activity,stats:summary(activity,now)}
}
