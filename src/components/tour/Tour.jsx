import { useState, useLayoutEffect, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { tourFor } from './tours'
import useAuth from '../../hooks/useAuth'
import { getCachedUser } from '../../utils/token'
import { markTourSeen } from '../../api/profile.api'

// Тур по странице: подсветка настоящего элемента + карточка с пояснением, шаги — от главного
// к продвинутому (tours.js). Сам запускается при первом заходе на каждую вкладку; повтор —
// событием 'lf:tour-start' (меню профиля, справка). Без внешних зависимостей.

// Отметки дублируются в аккаунте (User.tourSeen): иначе тур шёл бы заново на телефоне,
// в установленном приложении и после очистки браузера.
const SEEN_KEY = 'lf_tour_seen' // { "teacher.dashboard": 1, ... } — какие туры человек уже видел
const OFF_KEY  = 'lf_tour_off'  // '1' — «больше не показывать»: сами не запускаются, по кнопке — да
const CARD_W = 320
const GAP = 12

const readSeen = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {} } catch { return {} } }
// Отметки из аккаунта: сохранённый профиль обновляют и /auth/me, и updateUser
const serverSeen = () => getCachedUser()?.tourSeen || {}
const isOff  = () => localStorage.getItem(OFF_KEY) === '1' || !!serverSeen().off
const isSeen = (key) => !!(readSeen()[key] || serverSeen()[key])
const markSeen = (key) => {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify({ ...readSeen(), [key]: 1 })) } catch { /* приватный режим */ }
}

// Первый ВИДИМЫЙ элемент с опорой: у шапки и меню есть копии для телефона и компьютера,
// одна из них всегда скрыта (ширина 0).
const findTarget = (sel) => {
  if (!sel) return null
  for (const el of document.querySelectorAll(`[data-tour="${sel}"]`)) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return el
  }
  return null
}

// Ждём, пока страница загрузится (шапка страницы появляется после скелетона), но не дольше 6 с.
const waitForPage = () => new Promise((resolve) => {
  const t0 = Date.now()
  const tick = () => (findTarget('page-title') || Date.now() - t0 > 6000 ? resolve() : setTimeout(tick, 200))
  tick()
})

export default function Tour({ role }) {
  const { t } = useTranslation('tour')
  const { pathname } = useLocation()
  const { updateUser } = useAuth()
  // Отметка в аккаунт — в фоне: сбой сети не должен мешать туру
  const saveSeen = useCallback((key) => {
    markTourSeen(key).then(seen => updateUser({ tourSeen: seen })).catch(() => {})
  }, [updateUser])
  const [tour, setTour] = useState(null) // { key, page, steps }
  const [i, setI]       = useState(0)
  const [measured, setMeasured] = useState(null) // { key: шаг, r: прямоугольник цели }
  const [pos, setPos]   = useState(null)
  const cardRef         = useRef(null)

  const start = useCallback(async (force) => {
    const found = tourFor(window.location.pathname, role)
    if (!found) return
    const key = `${role}.${found.page}`
    if (!force) {
      if (isOff() || isSeen(key)) return
    }
    await waitForPage()
    await new Promise(r => setTimeout(r, 300)) // дать данным дорисоваться
    // Пока ждали, мог прийти профиль с сервера, где тур уже отмечен (другое устройство)
    if (!force && (isOff() || isSeen(key))) return
    // Пока ждали, человек мог уйти на другую страницу — тогда этот тур не нужен
    if (tourFor(window.location.pathname, role)?.page !== found.page) return
    const steps = found.steps.filter(s => !s.optional || findTarget(s.sel))
    if (!steps.length) return
    markSeen(key) // сразу: ушёл посреди тура — на этой вкладке он больше сам не всплывёт
    if (!serverSeen()[key]) saveSeen(key)
    setI(0); setPos(null)
    setTour({ key, page: found.page, steps, path: window.location.pathname })
  }, [role, saveSeen])

  const close = useCallback(() => setTour(null), [])
  const never = useCallback(() => {
    try { localStorage.setItem(OFF_KEY, '1') } catch { /* приватный режим */ }
    saveSeen('off')
    setTour(null)
  }, [saveSeen])

  // Смена страницы: авто-старт, если тур этой страницы ещё не видели.
  // Тур прежней страницы гаснет сам — он привязан к своему адресу (tour.path).
  useEffect(() => {
    const id = setTimeout(() => start(false), 0)
    return () => clearTimeout(id)
  }, [pathname, role, start])

  // Повтор по кнопке — даже если тур уже видели или подсказки выключены
  useEffect(() => {
    const h = () => start(true)
    window.addEventListener('lf:tour-start', h)
    return () => window.removeEventListener('lf:tour-start', h)
  }, [start])

  const active = tour && tour.path === pathname ? tour : null
  const steps = active?.steps ?? []
  const step  = steps[i]
  const last  = i === steps.length - 1
  const next  = useCallback(() => (last ? close() : setI(v => v + 1)), [last, close])
  const prev  = useCallback(() => setI(v => Math.max(0, v - 1)), [])

  // Клавиатура: Esc — закрыть, стрелки — листать
  useEffect(() => {
    if (!active) return
    const h = (e) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [active, close, next, prev])

  // Подсветка: меряем цель шага, следим за прокруткой и размером окна.
  // Замер помечен шагом: у шага без цели старого замера нет — карточка по центру.
  const stepKey = active && step ? `${active.key}:${i}` : null
  const rect = measured?.key === stepKey ? measured.r : null
  useLayoutEffect(() => {
    if (!stepKey) return
    const el = findTarget(step.sel)
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    const measure = () => setMeasured({ key: stepKey, r: el.getBoundingClientRect() })
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [stepKey, step])

  // Карточка: по реальному размеру. Высокая цель (меню слева) — сбоку; иначе снизу, не влезает — сверху.
  // Без цели или на узком экране, где места нет, — по центру.
  useLayoutEffect(() => {
    if (!stepKey) return
    const place = () => {
      const card = cardRef.current
      const w = card?.offsetWidth || CARD_W
      const h = card?.offsetHeight || 200
      const vw = window.innerWidth, vh = window.innerHeight
      if (!rect) return { top: Math.max(GAP, (vh - h) / 2), left: Math.max(GAP, (vw - w) / 2) }
      let top, left
      if (rect.height > vh * 0.5 && rect.right + GAP + w < vw) {
        top = rect.top + 40; left = rect.right + GAP
      } else if (rect.bottom + GAP + h < vh) {
        top = rect.bottom + GAP; left = rect.left
      } else if (rect.top - GAP - h > 0) {
        top = rect.top - GAP - h; left = rect.left
      } else {
        top = vh - h - GAP; left = (vw - w) / 2
      }
      return {
        left: Math.max(GAP, Math.min(left, vw - w - GAP)),
        top:  Math.max(GAP, Math.min(top,  vh - h - GAP)),
      }
    }
    setPos(place())
  }, [stepKey, rect])

  if (!active || !step) return null

  const base = `${role}.${active.page}.${step.id}`
  const pad = 6
  const hole = rect && { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }

  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={t(`${base}.title`)}>
      {/* Блокер кликов: во время тура страница не нажимается */}
      <div className="absolute inset-0" style={hole ? undefined : { background: 'rgba(15,23,42,0.55)' }} />

      {/* Подсветка: «дырка» в затемнении через огромную тень */}
      {hole && (
        <div className="absolute rounded-xl pointer-events-none transition-all duration-300"
          style={{ ...hole, boxShadow: '0 0 0 9999px rgba(15,23,42,0.55)', outline: '2px solid #2BB0AE' }} />
      )}

      <div ref={cardRef}
        className="absolute rounded-2xl bg-white shadow-xl border border-slate-200 p-4 transition-opacity duration-150"
        style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width: CARD_W, maxWidth: 'calc(100vw - 24px)', opacity: pos ? 1 : 0 }}>
        <div className="text-xs font-medium text-teal-600 mb-1">{t('ui.step', { n: i + 1, total: steps.length })}</div>
        <h3 className="text-base font-semibold text-slate-900 mb-1">{t(`${base}.title`)}</h3>
        <p className="text-sm text-slate-600 mb-4 leading-relaxed">{t(`${base}.text`)}</p>
        <div className="flex items-center justify-between gap-2">
          <button onClick={close} className="text-sm text-slate-400 hover:text-slate-600 transition-colors cursor-pointer">{t('ui.skip')}</button>
          <div className="flex gap-2">
            {i > 0 && (
              <button onClick={prev} className="h-8 px-3 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer">{t('ui.back')}</button>
            )}
            <button onClick={next} autoFocus className="h-8 px-4 rounded-lg bg-teal-500 text-white text-sm font-medium hover:bg-teal-600 transition-colors cursor-pointer">
              {last ? t('ui.done') : t('ui.next')}
            </button>
          </div>
        </div>
        <button onClick={never} className="mt-3 text-xs text-slate-400 hover:text-slate-600 underline-offset-2 hover:underline transition-colors cursor-pointer">
          {t('ui.never')}
        </button>
      </div>
    </div>,
    document.body,
  )
}
