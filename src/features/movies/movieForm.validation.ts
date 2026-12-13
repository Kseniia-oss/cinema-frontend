import type { FormikErrors } from 'formik'

export interface MovieFormValues {
  title: string
  year: number | string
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
  const year = Number(values.year)

  if (!Number.isInteger(year) || year < 1888 || year > 2100) {
    errors.year = 'Вкажи рік від 1888 до 2100.'
  }

  return errors
}
