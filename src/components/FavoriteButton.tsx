import { useFavorites } from '../features/favorites/useFavorites'
import './FavoriteButton.css'

interface Props {
  movieId: string
  title: string

  variant?: 'card' | 'full'
}

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"
      fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"
      strokeLinejoin="round">
      <path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.7 3.4 4.5 6.7 4.5c2 0 3.7 1.2 5.3 3.1 1.6-1.9 3.3-3.1 5.3-3.1 3.3 0 5.2 3.2 4 6.6-1.8 4.8-9.3 9.4-9.3 9.4Z" />
    </svg>
  )
}

export default function FavoriteButton({ movieId, title, variant = 'card' }: Props) {
  const { isFavorite, toggle, disabled, pending } = useFavorites()
  const active = isFavorite(movieId)

  return (
    <button
      type="button"
      className={`favorite-button favorite-button--${variant}${active ? ' is-active' : ''}`}
      disabled={disabled(movieId)}
      aria-busy={pending(movieId)}
      aria-pressed={active}
      aria-label={
        variant === 'card'
          ? `${active ? 'Прибрати з обраного' : 'Додати в обране'}: ${title}`
          : undefined
      }
      onClick={() => toggle(movieId)}
    >
      {pending(movieId) ? <span role="status" aria-label="Зберігаємо обране">…</span> : <Heart filled={active} />}
      {variant === 'full' && (active ? 'В обраному' : 'Улюблене')}
    </button>
  )
}
