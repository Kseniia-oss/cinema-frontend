import type { FormikErrors } from 'formik'

export interface MovieFormValues {
  title: string
  year: number | string
  country: string
  rating: number | string
  genre: string
  description: string
  access: string
}

export function validateMovieForm(
  values: MovieFormValues,
): FormikErrors<MovieFormValues> {
  const errors: FormikErrors<MovieFormValues> = {}

  if (!values.title.trim()) {
    errors.title = 'Введи назву фільму.'
  }

  if (values.title.trim().length > 250) errors.title = 'Назва має містити не більше ніж 250 символів.'
  if (!values.description.trim()) errors.description = 'Введи опис фільму.'
  if (!values.country.trim() || values.country.trim().length > 250) errors.country = 'Вкажи країну (до 250 символів).'
  if (!values.genre.trim() || values.genre.trim().length > 250) errors.genre = 'Вкажи жанр (до 250 символів).'
  const rating = Number(values.rating)
  if (values.rating === '' || !Number.isFinite(rating) || rating < 0 || rating > 10) errors.rating = 'Рейтинг має бути від 0 до 10.'
  const current = new Date().getUTCFullYear()
  const year = Number(values.year)

  if (!Number.isInteger(year) || year < 1880 || year > current) {
    errors.year = 'Вкажи рік від 1880 до ' + current + '.'
  }

  return errors
}
