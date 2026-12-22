import { Link } from 'react-router'
import { useEffect, useState } from 'react'
import { apiError } from '../../api/apiError'
import { getFilmParticipants, type FilmCastMember } from './participants.api'

type State =
  | { status: 'loading' }
  | { status: 'ready'; people: FilmCastMember[] }
  | { status: 'error'; message: string }

function CastSection({ movieId }: { movieId: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true

    getFilmParticipants(movieId)
      .then((people) => active && setState({ status: 'ready', people }))
      .catch((cause: unknown) => active && setState({ status: 'error', message: apiError(cause) }))

    return () => {
      active = false
    }
  }, [movieId, attempt])

  if (state.status==='ready' && !state.people.length) return null
  return (
    <section aria-label="Учасники фільму">
      <h2>Акторський склад</h2>

      {state.status === 'loading' && <p role="status">Завантажуємо учасників…</p>}

      {state.status === 'error' && (
        <div>
          <p role="alert">Не вдалося завантажити учасників. {state.message}</p>
          <button type="button" onClick={() => {
            setState({ status: 'loading' })
            setAttempt((value) => value + 1)
          }}>
            Спробувати ще раз
          </button>
        </div>
      )}


      {state.status === 'ready' && state.people.length > 0 && (
        <ul className="cast-list">
          {state.people.map((person) => (
            <li key={person.id}>
              <Link to={'/actors/' + encodeURIComponent(person.id)} className="cast-name">{person.photo?<img src={person.photo} alt=""/>:<span>{person.name.split(' ').slice(0,2).map(w=>w[0]).join('')}</span>}{person.name}</Link>
              <span className="cast-role">
                {person.roles.length > 0 ? person.roles.join(', ') : 'Роль не вказано'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function MovieParticipants({ movieId }: { movieId: string }) {
  return <CastSection key={movieId} movieId={movieId} />
}
