import i18n from '../i18n'

// Даты — на языке интерфейса через Intl. Раньше месяцы и дни недели были зашиты по-русски,
// и польский интерфейс показывал «Termin oddania: 1 декабря 2026».
const lang = () => i18n.resolvedLanguage || i18n.language || 'en'

// 'YYYY-MM-DD' (или полная ISO-строка — берём дату) → локальная дата без сдвига часового пояса
const toDate = (str) => {
  const [y, m, d] = String(str).slice(0, 10).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, 12)
}
const fmt = (str, opts) => {
  const date = toDate(str)
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(lang(), opts).format(date)
}
const cap = (s) => s.charAt(0).toLocaleUpperCase(lang()) + s.slice(1)

// '2026-05-19' → '19 мая 2026 г.' / '19 maja 2026' / 'May 19, 2026'
export const formatDate = (str) => (str ? fmt(str, { day: 'numeric', month: 'long', year: 'numeric' }) : '')

// '2026-05-19' → '19 мая' / '19 maj'
export const formatDateShort = (str) => (str ? fmt(str, { day: 'numeric', month: 'short' }) : '')

// '2026-05-19' → 'Вт' / 'Wt' / 'Tue'
export const formatDayName = (str) => (str ? cap(fmt(str, { weekday: 'short' })) : '')

// day index 0-6 (0 = воскресенье) → 'Пн'. 2026-11-01 — воскресенье.
export const dayLabel = (day) => (day >= 0 && day <= 6 ? formatDayName(`2026-11-0${day + 1}`) : '')

// '2026-05' → 'Май 2026' / 'Maj 2026'
export const formatMonth = (str) => (str ? cap(fmt(`${str}-01`, { month: 'short', year: 'numeric' })) : '')

// Current month as 'YYYY-MM'
export const currentMonth = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

// First/last day of a month given 'YYYY-MM'
export const monthRange = (ym) => {
  const [y, m] = ym.split('-').map(Number)
  const from = `${y}-${String(m).padStart(2, '0')}-01`
  const to   = new Date(y, m, 0).toISOString().slice(0, 10)
  return { from, to }
}
