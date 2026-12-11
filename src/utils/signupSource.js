// Откуда пришёл посетитель — уходит на сервер при регистрации (User.signupSource),
// в админке видно, какой канал продвижения приносит регистрации.
// Метка из ссылки (?ref=fb-korepetycje или utm_source) перекрывает прежнюю: это осознанный
// переход по нашей ссылке. Сайт-реферер (facebook.com) пишется, только если ничего ещё нет.
// Набрал адрес сам — ничего не пишем, чтобы следующий переход по метке засчитался.
const KEY = 'lf_src'

const clean = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9._:-]/g, '').slice(0, 60)

export function captureSignupSource(loc = window.location, referrer = document.referrer) {
  try {
    const p = new URLSearchParams(loc.search)
    const tag = clean(p.get('ref') || p.get('utm_source'))
    if (tag) return localStorage.setItem(KEY, tag)
    if (localStorage.getItem(KEY) || !referrer) return
    const host = new URL(referrer).hostname.replace(/^(www|m|l|lm|mobile)\./, '')
    if (host && !host.endsWith('peravenor.com') && host !== loc.hostname) localStorage.setItem(KEY, clean(host))
  } catch { /* localStorage недоступен или битый referrer — источник просто не запишется */ }
}

export function getSignupSource() {
  try { return localStorage.getItem(KEY) || undefined } catch { return undefined }
}
