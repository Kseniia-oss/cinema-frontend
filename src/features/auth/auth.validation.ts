import type { FormikErrors } from 'formik'
import type { LoginFormValues } from './auth.types'

export function validateLogin(
  values: LoginFormValues,
): FormikErrors<LoginFormValues> {
  const errors: FormikErrors<LoginFormValues> = {}

  if (!values.email.trim()) {
    errors.email = 'Введи пошту або ім’я користувача'
  }

  if (!values.password) {
    errors.password = 'Введи пароль'
  } else if (values.password.length < 8) {
    errors.password = 'Пароль має містити щонайменше 8 символів'
  }

  return errors
}
