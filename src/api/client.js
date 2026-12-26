import axios from 'axios'
import { getToken, setToken, removeToken, getCsrfToken, setCsrfToken } from '../utils/token'
import { toast } from '../utils/toast'
import i18n from '../i18n'
import { getActAs } from '../utils/actAs'

const baseURL = import.meta.env.VITE_API_URL

const client = axios.create({
  baseURL,
  timeout: 15000,
  withCredentials: true, // чтобы браузер слал httpOnly refresh-cookie на /auth/refresh
})

// Подставляем access-токен в каждый запрос
client.interceptors.request.use((cfg) => {
  const token = getToken()
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  cfg.headers['X-Act-As'] = getActAs() // режим админа; у остальных сервер его игнорирует
  cfg.headers['X-Lang'] = i18n.resolvedLanguage || i18n.language // на этом языке ИИ пишет контент (utils/aiLanguage на бэке)
  // CSRF: только на мутирующие методы — на них сервер и проверяет
  const method = (cfg.method || 'get').toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') {
    const csrf = getCsrfToken()
    if (csrf) cfg.headers['X-CSRF-Token'] = csrf
  }
  return cfg
})

// Сервер пишет ошибки по-русски. Частые ошибки он помечает кодом (`code`), и здесь текст
// заменяется переводом (common.json → errors.*) — один раз для всех мест, где ошибку показывают,
// в т.ч. тех, что читают data.error напрямую. В русском интерфейсе текст сервера точнее перевода
// (у валидации — конкретное поле) — его не трогаем. 5xx без кода на других языках — общий текст.
const STATUS_ERROR = { 400: 'BAD_REQUEST', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT', 429: 'RATE_LIMIT' }

function localizeServerError(data, status) {
  if (!data || typeof data !== 'object') return
  const lang = i18n.resolvedLanguage || i18n.language
  if (lang === 'ru' || data.code === 'PLAN_LIMIT') return // PLAN_LIMIT собирается ниже, с кнопкой
  const key = `common:errors.${data.code}`
  if (data.code && i18n.exists(key)) data.error = i18n.t(key, { limit: data.limit })
  else if (status >= 500) data.error = i18n.t('common:serverError')
  // Остальные ответы сервера без кода — русский текст. Не на русском интерфейсе
  // показываем общий смысл по статусу: понятнее, чем фраза на чужом языке.
  else if (STATUS_ERROR[status]) data.error = i18n.t(`common:errors.${STATUS_ERROR[status]}`)
}

// Сервер обновляет CSRF-токен вместе с сессией (login/register/refresh/me) — подхватываем.
// В login/register он лежит внутри data (рядом с token), в /auth/me — на верхнем уровне.
client.interceptors.response.use((res) => {
  setCsrfToken(res.data?.data?.csrfToken || res.data?.csrfToken)
  return res
})

// Один общий промис refresh — чтобы параллельные 401 не дёргали /refresh пачкой.
let refreshing = null
const doRefresh = () => {
  if (!refreshing) {
    refreshing = axios
      .post(`${baseURL}/auth/refresh`, {}, { withCredentials: true })
      .then((r) => {
        setToken(r.data.data.token)
        setCsrfToken(r.data.data.csrfToken) // идёт вместе с новой сессией
        return r.data.data.token
      })
      .finally(() => { refreshing = null })
  }
  return refreshing
}

// Ответы: access истёк (401) → пробуем refresh → повторяем запрос. Не вышло → logout.
client.interceptors.response.use(
  (res) => res,
  async (err) => {
    // Отменённый запрос (AbortController при переходе между страницами / размонтировании)
    // — это НЕ ошибка сети. Тихо пробрасываем, без тоста «Нет связи с сервером».
    if (axios.isCancel(err) || err.code === 'ERR_CANCELED' || err.name === 'CanceledError') {
      return Promise.reject(err)
    }

    const status = err.response?.status
    const original = err.config
    localizeServerError(err.response?.data, status)
    const isAuthCall = original?.url?.includes('/auth/refresh') || original?.url?.includes('/auth/login')

    if (status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true
      try {
        const token = await doRefresh()          // refresh-cookie → новый access
        original.headers.Authorization = `Bearer ${token}`
        return client(original)                  // повторяем исходный запрос
      } catch {
        removeToken()
        window.dispatchEvent(new CustomEvent('auth:logout'))
        return Promise.reject(err)
      }
    }

    if (status === 401) {
      removeToken()
      window.dispatchEvent(new CustomEvent('auth:logout'))
    } else if (!err.response && !original?.quiet) { // quiet: обрыв обрабатывает вызывающий
      toast.error(i18n.t('common:noConnection'))
    } else if (status >= 500) {
      toast.error(err.response?.data?.error || i18n.t('common:serverError'))
    } else if (err.response?.data?.code === 'PLAN_LIMIT') {
      // Упор в лимит тарифа — не «просто ошибка». Объясняем на языке пользователя
      // и даём кнопку к тарифам. Здесь, а не в каждом из десятка мест, где лимит может сработать.
      const { resource, max } = err.response.data
      toast.error(
        i18n.t('app:planLimit.message', {
          max,
          resource: i18n.t(`app:planLimit.resource.${resource}`, { count: max, defaultValue: resource }),
        }),
        {
          duration: 8000,
          action: {
            label: i18n.t('app:planLimit.action'),
            onClick: () => { window.location.href = '/plans' },
          },
        },
      )
      err.planLimitShown = true // errMsg вернёт пустоту → вызывающий не покажет второй тост
    }
    return Promise.reject(err)
  }
)

// Запросы, которые ждут ответа ИИ: сильная модель пишет 15–40 с, а при запасном канале дольше.
// Общих 15 с не хватало — браузер обрывал запрос, ответ ИИ оплачен, а до экрана не доходил.
export const AI_TIMEOUT = 120000

export default client
