import { readFile } from 'node:fs/promises'
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const apply = args.includes('--apply')
const online = apply || args.includes('--compare')
const removals = new Set(args.filter(a => a.startsWith('--remove-test=')).map(a => a.slice('--remove-test='.length)))
const key = (f) => String(f.title).trim().toLocaleLowerCase('uk') + '|' + f.year
const testTitle = v => /^(п{2,}|тест|test|asdf|qwerty)$/iu.test(String(v).trim())
const base = process.env.API_URL ?? process.env.VITE_API_BASE_URL ?? (() => {
  for (const name of ['.env.local', '.env', '.env.example']) {
    const path = join(here, '..', name)
    if (existsSync(path)) { const value = /^VITE_API_BASE_URL=(.+)$/m.exec(readFileSync(path, 'utf8'))?.[1].trim(); if (value) return value }
  }
  return ''
})()
let token = ''
function url(path, params) {
  const u = new URL(path, base)
  if (u.protocol !== 'https:' && !['localhost','127.0.0.1','[::1]'].includes(u.hostname)) throw new Error('Потрібна адреса API з HTTPS.')
  for (const [k, v] of Object.entries(params ?? {})) u.searchParams.set(k, v)
  return u
}
async function req(method, path, { params, json, form, binary } = {}) {
  const res = await fetch(url(path, params), { method, redirect: 'error', signal: AbortSignal.timeout(60000),
    headers: { Accept: binary ? 'image/*' : 'application/json', ...(json && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) },
    body: json ? JSON.stringify(json) : form })
  if (binary && (res.status === 404 || res.status === 204)) return false
  if (!res.ok) throw new Error(method + ' ' + path + ' → HTTP ' + res.status)
  if (binary) {
    const media = res.headers.get('content-type') ?? ''
    if (!/^(image\/|application\/octet-stream)/i.test(media)) throw new Error('Сервер не повернув зображення для перевірки постера.')
    const blob = await res.blob()
    if (!blob.size) throw new Error('Порожня відповідь замість постера.')
    return true
  }
  const raw = await res.text()
  if (!raw.trim()) return null
  if (/^\s*</.test(raw)) throw new Error('Неочікувана HTML-відповідь: ' + path)
  return /json/i.test(res.headers.get('content-type') ?? '') ? JSON.parse(raw) : raw
}
const list = async () => {
  const rows = await req('GET','/api/Film/GetAll')
  if (!Array.isArray(rows) || rows.some(f => !f || f.id == null || !('title' in f))) throw new Error('Невідомий формат каталогу.')
  return rows
}
async function main() {
  if (args.some(a => !['--dry-run','--apply','--compare'].includes(a) && !a.startsWith('--remove-test=')) ||
      (apply && args.includes('--dry-run')) || (removals.size && !apply)) throw new Error('Перевір параметри: --dry-run, --compare або --apply [--remove-test=ID].')
  const films = JSON.parse(await readFile(join(here,'films.json'),'utf8'))
  const keys = new Set(), posters = []
  for (const [i,f] of films.entries()) {
    if (keys.has(key(f)) || !f.title?.trim() || !f.genre?.trim() || !f.description?.trim() || !Number.isInteger(f.year)) throw new Error('Некоректна картка №' + (i+1))
    keys.add(key(f))
    const bytes = await readFile(join(here,'posters',String(i+1).padStart(2,'0') + '.jpg'))
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes.length < 1000) throw new Error('Неправильний JPEG №' + (i+1))
    posters.push(bytes)
  }
  console.log('Перевірено карток: ' + films.length + '; JPEG-постерів: ' + posters.length + '.')
  if (!online) { console.log('Локальна перевірка. Запитів до API не було.'); return }
  if (!base) throw new Error('Укажи API_URL.')
  token = process.env.ADMIN_ACCESS_TOKEN ?? ''
  if (!token && process.env.ADMIN_USER && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const session = await req('POST','/api/Auth/login',{json:{userName:process.env.ADMIN_USER,email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD}})
    if (!session?.accessToken) throw new Error('Не вдалося отримати сесію адміністратора.')
    token=session.accessToken
  }
  if (apply && !token) throw new Error('Для імпорту потрібна локальна сесія Admin або ContentManager: ADMIN_ACCESS_TOKEN або ADMIN_USER, ADMIN_EMAIL, ADMIN_PASSWORD.')
  let rows=await list()
  const candidates=rows.filter(f=>testTitle(f.title))
  candidates.forEach(f=>console.log('Тестовий запис: ' + f.title + ' · ID ' + f.id))
  for (const id of removals) if (!candidates.some(f=>String(f.id)===id)) throw new Error('Видалення скасоване: ID не збігається з тестовим записом.')
  const known = new Set(rows.map(key))
  const missing=films.filter(f=>!known.has(key(f)))
  console.log('Нових карток: ' + missing.length + '.')
  if (!apply) { console.log('Дані не змінено.'); return }
  for (const f of missing) await req('POST','/api/Film/Create',{json:{title:f.title,year:f.year,description:'Жанр: ' + f.genre + '. ' + f.description}})
  rows=await list()
  for (const [i,f] of films.entries()) {
    const matches=rows.filter(r=>key(r)===key(f))
    if (matches.length!==1) throw new Error('Не вдалося однозначно визначити запис: ' + f.title)
    const record=matches[0], params={id:record.id}
    if (!(await req('GET','/api/Poster/Get',{params,binary:true}))) {
      const form=new FormData()
      form.append('poster', new Blob([posters[i]],{type:'image/jpeg'}), String(i+1)+'.jpg')
      await req('POST','/api/Poster/Create',{params,form})
      if (!(await req('GET','/api/Poster/Get',{params,binary:true}))) throw new Error('Постер не збережено: '+f.title)
    }
  }
  for (const id of removals) await req('DELETE','/api/Film/Delete',{params:{id}})
  console.log('Перевірено фільми й постери: ' + films.length + '. Видалено вибраних тестових записів: ' + removals.size + '.')
}
main().catch(e=>{ console.error(e.message); process.exitCode=1 })
