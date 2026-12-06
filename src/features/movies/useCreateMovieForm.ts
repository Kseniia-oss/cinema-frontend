import { useState } from 'react'
import { useFormik } from 'formik'
import { useNavigate, useParams } from 'react-router'
import { apiError } from '../../api/apiError'
import { createMovie, updateMovie } from './movies.api'
import {
  validateMovieForm,
  type MovieFormValues,
} from './movieForm.validation'
import { useMovie } from './useMovie'
import { useEffect } from 'react'
import { LEVEL_FREE, serverFilmAccessField } from '../subscription/subscription.api'

export function useCreateMovieForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const detail = useMovie(id)
  const [submitError, setSubmitError] = useState('')
  const [accessField, setAccessField] = useState<'requiredSubscription' | 'subscriptionLevel' | null | undefined>()

  useEffect(() => {
    let active = true
    serverFilmAccessField().then((field) => { if (active) setAccessField(field) })
    return () => { active = false }
  }, [])

  const formik = useFormik<MovieFormValues>({
    initialValues: {
      title: detail.movie?.title ?? '',
      genre: detail.movie?.genres.join(', ') ?? '',
      description: detail.movie?.description ?? '',
      year: detail.movie?.year || '',
      access: detail.movie?.isPaid ? String(detail.movie.subscriptionLevel) : String(LEVEL_FREE),
    },

    enableReinitialize: true,
    validate: validateMovieForm,

    onSubmit: async (values) => {
      if (id && !detail.movie) return

      setSubmitError('')

      const input = {
        title: values.title.trim(),
        description: [values.genre.trim() ? 'Жанр: ' + values.genre.trim().replace(/[.]+$/, '') + '.' : '', values.description.trim()].filter(Boolean).join(' '),
        year: Number(values.year),
        ...(accessField ? { [accessField]: Number(values.access) || LEVEL_FREE } : {}),
      }

      try {
        if (id) {
          await updateMovie(id, input)
        } else {
          await createMovie(input)
        }

        navigate('/admin', { replace: true })
      } catch (cause: unknown) {
        setSubmitError(apiError(cause))
      }
    },
  })

  return {
    formik,
    isEditing: id !== undefined,
    accessSupported: accessField === undefined ? undefined : accessField !== null,
    detail,
    submitError,
  }
}
