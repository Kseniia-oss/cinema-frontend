import configured from './contract-snapshot.json'

type Schema = { $ref?: string; properties?: Record<string, Schema>; type?: string; required?: string[]; allOf?: Schema[] }
type Param = { name: string; in: string; required?: boolean }
type Operation = { parameters?: Param[]; requestBody?: { content?: Record<string, { schema?: Schema }> } }
type Verb = 'get' | 'post' | 'delete'
type Document = { paths: Record<string, Partial<Record<Verb, Operation>> & {parameters?: Param[]}>; components?: { schemas?: Record<string, Schema> } }
let snapshot: Promise<Document> | undefined
async function document(): Promise<Document> {
  if (!snapshot) snapshot = (async () => {
    const base = import.meta.env.VITE_API_BASE_URL?.trim()
    if (!base) throw new Error('Не налаштовано адресу API.')
    const r = await fetch(new URL('/swagger/v1/swagger.json', new URL(base, window.location.origin)), { credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(10000) })
    if (!r.ok) throw new Error('Опис доступних функцій сервера тимчасово недоступний.')
    const d = await r.json() as Document
    if (!d?.paths || typeof d.paths !== 'object') throw new Error('Некоректний опис API.')
    return d
  })().catch(() => { snapshot = undefined; throw new Error('Не вдалося перевірити доступні функції сервера. Спробуй пізніше.') })
  return snapshot
}
function schema(s: Schema | undefined, d: Document): Schema | undefined {
  if (!s?.$ref) return s
  return d.components?.schemas?.[s.$ref.split('/').pop() ?? '']
}
export async function published(verb: Verb, routes: string[], feature: string) {
  const pinned: Document = configured
  const d = routes.some(route => Object.keys(pinned.paths).some(p=>p.toLowerCase()===route.toLowerCase())) ? pinned : await document()
  for (const route of routes) {
    const path = Object.keys(d.paths).find(p => p.toLowerCase() === route.toLowerCase())
    if (!path) continue
    const item = d.paths[path], op = item[verb]
    if (!op) continue
    const body = schema(op.requestBody?.content?.['application/json']?.schema, d)
    return { path, params: [...(item.parameters ?? []), ...(op.parameters ?? [])], props: body?.properties ?? {}, required: body?.required ?? [] }
  }
  throw new Error(feature + ' поки недоступне на цьому сервері.')
}
export function candidates(groups: string[], actions: string[]) {
  return groups.flatMap(g => actions.map(a => '/api/' + g + (a ? '/' + a : '')))
}
