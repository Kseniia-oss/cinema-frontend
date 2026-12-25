import { Link, useParams } from 'react-router'
import { usePlans } from '../features/subscription/plans'
import CastEditor from '../features/movies/CastEditor'
import MoviePosterUpload from '../features/movies/MoviePosterUpload'
import MovieTrailers from '../features/movies/MovieTrailers'
import MovieVideoUpload from '../features/movies/MovieVideoUpload'
import { useCreateMovieForm } from '../features/movies/useCreateMovieForm'
import './AdminPage.css'
import './MovieForm.css'

const fields = [
  { name: 'title', label: 'Назва фільму', type: 'text' },
  { name: 'genre', label: 'Жанр', type: 'text' },
  { name: 'country', label: 'Країна', type: 'text' },
  { name: 'rating', label: 'Рейтинг', type: 'number' },
  { name: 'year', label: 'Рік випуску', type: 'number' },
] as const

export default function CreateMoviePage() {
  const tariffs = usePlans()
  const { id: movieId } = useParams<{ id: string }>()
  const { formik, isEditing, detail, submitError } = useCreateMovieForm()

  if (detail.loading) {
    return <p role="status">Завантажуємо фільм…</p>
  }

  if (detail.error) {
    return (
      <section className="admin-page">
        <p role="alert">{detail.error}</p>
        <button type="button" onClick={detail.retry}>
          Спробувати ще раз
        </button>
        <Link to="/admin" className="admin-back">
          До адмінпанелі
        </Link>
      </section>
    )
  }

  return (
    <div className="admin-page">
      <header className="admin-heading">
        <div>
          <p className="admin-eyebrow">Керування контентом</p>
          <h1>{isEditing ? 'Редагувати фільм' : 'Додати фільм'}</h1>
        </div>

        <Link to="/admin" className="admin-back">
          До адмінпанелі
        </Link>
      </header>

      {submitError && (
        <p className="admin-notice" role="alert">
          {submitError}
        </p>
      )}

      <form className="movie-form" onSubmit={formik.handleSubmit} noValidate>
        <div className="movie-form-grid">
          {fields.map((field) => {
            const id = `movie-${field.name}`
            const error = formik.touched[field.name]
              ? formik.errors[field.name]
              : undefined

            return (
              <div className="movie-form-field" key={field.name}>
                <label htmlFor={id}>{field.label}</label>
                <input
                  id={id}
                  type={field.type}
                  step={field.name === 'rating' ? 'any' : undefined}
                  {...formik.getFieldProps(field.name)}
                  required
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${id}-error` : undefined}
                />

                {error && (
                  <p id={`${id}-error`} className="movie-form-error" role="alert">
                    {error}
                  </p>
                )}
              </div>
            )
          })}
        </div>

        <div className="movie-form-field">
          <p>{detail.movie?.duration ? 'Тривалість: ' + detail.movie.duration : 'Тривалість визначається автоматично після завантаження відео.'}</p>
          <label htmlFor="movie-access">Доступ до перегляду</label>
          <select id="movie-access" {...formik.getFieldProps('access')}>
            {isEditing && <option value="">Не змінювати доступ{detail.movie?.planTitle ? ': ' + detail.movie.planTitle : detail.movie?.isPaid ? '' : ': Free'}</option>}
            <option value="free">Безкоштовний</option>
            {tariffs.plans.filter(p => p.price > 0).map(p => <option key={p.id} value={p.id}>{p.title} · {p.label}</option>)}
          </select>
          {tariffs.loading && <p role="status">Завантажуємо тарифи…</p>}
          {tariffs.error && <p role="alert">{tariffs.error} <button type="button" className="btn" onClick={tariffs.reload}>Оновити тарифи</button></p>}
          <label htmlFor="movie-description">Опис</label>
          <textarea
            id="movie-description"
            rows={5}
            {...formik.getFieldProps('description')}
          />
          {formik.touched.description && formik.errors.description && <p role="alert" className="movie-form-error">{formik.errors.description}</p>}
        </div>

        <div className="movie-form-actions">
          <button
            type="submit"
            className="movie-form-submit"
            disabled={formik.isSubmitting}
          >
            {formik.isSubmitting
              ? 'Зберігаємо…'
              : isEditing ? 'Зберегти зміни' : 'Додати фільм'}
          </button>

          <Link to="/admin" className="admin-back">
            Скасувати
          </Link>
        </div>
      </form>

      {isEditing && movieId && (
        <>
          <MoviePosterUpload key={`poster-${movieId}`} movieId={movieId} />
          <MovieVideoUpload key={`video-${movieId}`} movieId={movieId} />
          {<>
            <CastEditor key={movieId} movieId={movieId} />
            <MovieTrailers movieId={movieId} editable />
          </>}
        </>
      )}
    </div>
  )
}
