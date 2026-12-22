import { apiClient } from '../../api/apiClient'

const links = '/api/FilmParticipationController'
const people = '/api/Participant'
export interface Person { id: string; name: string; photo?: string; age: number | null }
export interface Assignment { id: string; participantId: string; role: string }
export interface FilmCastMember { id: string; name: string; photo?: string; roles: string[] }
const text = (v: unknown) => typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : ''
function row(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Некоректний запис учасника.')
  return v as Record<string, unknown>
}
function list(data: unknown) {
  if (!Array.isArray(data)) throw new Error('Сервер повернув невідомий формат списку учасників.')
  return data.map(row)
}
export async function readCast(filmId: string, signal?: AbortSignal) {
  const [p, l] = await Promise.all([apiClient.get<unknown>(people + '/GetAll', { signal }), apiClient.get<unknown>(links + '/GetAll', { signal })])
  const persons: Person[] = list(p.data).map(x => {
    const id = text(x.id ?? x.participantId), name = text(x.fullName ?? x.name)
    if (!id || !name) throw new Error('В учасника немає імені або ID.')
    return { id, name, photo: portrait(x.photoUrl ?? x.imageUrl ?? x.avatar), age: typeof x.age === 'number' ? x.age : null }
  })
  const assignments: Assignment[] = []
  for (const x of list(l.data)) {
    const movie = text(x.filmId ?? (x.film && row(x.film).id))
    if (!movie) throw new Error('У записі участі немає ID фільму.')
    if (movie !== filmId) continue
    const participantId = text(x.participantId ?? (x.participant && row(x.participant).id))
    const role = Array.isArray(x.participantRoles) ? x.participantRoles.map(text).filter(Boolean).join(', ') : text(x.participantRole ?? x.role)
    if (!participantId || !role) throw new Error('У записі участі немає людини або ролі.')
    assignments.push({ id: text(x.id ?? x.filmParticipationId), participantId, role })
  }
  return { persons, assignments }
}
export async function getFilmParticipants(filmId: string): Promise<FilmCastMember[]> {
  const { persons, assignments } = await readCast(filmId)
  const result = new Map<string, FilmCastMember>()
  for (const a of assignments) {
    const p = result.get(a.participantId) ?? { id: a.participantId, photo: persons.find(x => x.id === a.participantId)?.photo, name: persons.find(x => x.id === a.participantId)?.name ?? 'Ім’я недоступне', roles: [] }
    for (const role of a.role.split(', ')) if (!p.roles.includes(role)) p.roles.push(role)
    result.set(p.id, p)
  }
  return [...result.values()]
}
export function saveAssignment(filmId: string, participantId: string, participantRole: string, id?: string) {
  const data = { filmId, participantId, participantRoles: participantRole.split(',').map(s=>s.trim()).filter(Boolean) }
  return id ? apiClient.put(links + '/Update', data, { params: { id } }) : apiClient.post(links + '/Create', data)
}
export function removeAssignment(id: string) { return apiClient.delete(links + '/Delete', { params: { id } }) }
export function savePerson(fullName: string, age: number, id?: string) {
  const data = { fullName: fullName.trim(), age }
  return id ? apiClient.put(people + '/Update', data, { params: { id } }) : apiClient.post(people + '/Create', data)
}

export function portrait(value: unknown) {
  return typeof value === 'string' && /^https:\/\//i.test(value) ? value : undefined
}
