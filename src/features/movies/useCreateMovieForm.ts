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
import { LEVEL_FREE } from '../subscription/subscription.api'

export function useCreateMovieForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const detail = useMovie(id)
  const [submitError, setSubmitError] = useState('')
  const formik = useFormik<MovieFormValues>({
    initialValues: {
      title: detail.movie?.title ?? '',
      country: detail.movie?.country ?? '',
      rating: detail.movie?.rating ?? 0,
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
        description: values.description.trim(),
        genre: values.genre.trim(),
        country: values.country.trim(),
        rating: Number(values.rating),
        year: Number(values.year),
        requiredSubscription: values.access === '0' ? undefined : Number(values.access),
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
    detail,
    submitError,
  }
}
