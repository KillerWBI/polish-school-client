import client from './client'
import { getSignupSource } from '../utils/signupSource'

// POST /auth/register — публичная регистрация (student).
// invite — токен из ссылки в письме: сервер сразу зачислит в группу, куда звали.
export const register = async ({ name, email, password, invite }) => {
  const { data } = await client.post('/auth/register', { name, email, password, invite, ref: getSignupSource() })
  return data.data
}

// POST /auth/register-teacher — открытая регистрация учителя (invite — если позвал ученик)
export const registerTeacher = async ({ name, email, password, invite }) => {
  const { data } = await client.post('/auth/register-teacher', { name, email, password, invite, ref: getSignupSource() })
  return data.data
}

// POST /auth/login — вход для любой роли
export const login = async ({ email, password }) => {
  const { data } = await client.post('/auth/login', { email, password })
  return data.data
}

// GET /auth/me — текущий пользователь (по токену)
export const fetchMe = async () => {
  const { data } = await client.get('/auth/me')
  return data.data
}

// POST /auth/logout — гасит refresh-cookie на сервере (best-effort)
export const logoutServer = async () => {
  try { await client.post('/auth/logout') } catch { /* уже разлогинен — не мешаем */ }
}

// PUT /users/:id — обновить имя
export const updateUserName = async (id, name) => {
  const { data } = await client.put(`/users/${id}`, { name })
  return data.data
}

// PUT /auth/password — сменить пароль
export const changePassword = async (currentPassword, newPassword) => {
  const { data } = await client.put('/auth/password', { currentPassword, newPassword })
  return data.data
}

// GET /auth/verify-email?token=... — подтвердить email
export const verifyEmail = async (token) => {
  const { data } = await client.get('/auth/verify-email', { params: { token } })
  return data.data
}

// POST /auth/resend-verification — повторно отправить письмо
export const resendVerification = async () => {
  const { data } = await client.post('/auth/resend-verification')
  return data.data
}

// POST /auth/forgot-password — запросить ссылку на сброс пароля
export const forgotPassword = async (email) => {
  const { data } = await client.post('/auth/forgot-password', { email })
  return data.data
}

// POST /auth/reset-password — задать новый пароль по токену из письма
export const resetPassword = async (token, password) => {
  const { data } = await client.post('/auth/reset-password', { token, password })
  return data.data
}
