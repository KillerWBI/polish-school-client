import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Cookie } from 'lucide-react'

const KEY = 'cookie-consent' // ключ в localStorage — согласие сохраняется, баннер больше не появляется

// Баннер согласия на cookies. Сейчас используются только необходимые cookies (сессия/вход),
// поэтому достаточно информирования + кнопки «Принять». Показывается, пока пользователь не принял.
// На телефоне — одна узкая строка без иконки: высокий баннер закрывал главную кнопку лендинга.
export default function CookieBanner() {
  const { t } = useTranslation('common')
  // Согласие читаем сразу при инициализации состояния, а не в эффекте:
  // иначе баннер успевал мигнуть скрытым и появиться вторым рендером.
  const [show, setShow] = useState(() => !localStorage.getItem(KEY))

  if (!show) return null

  const accept = () => {
    localStorage.setItem(KEY, 'accepted') // запомнили выбор
    setShow(false)
  }

  return (
    <div className="fixed bottom-0 inset-x-0 z-[60] p-2 sm:p-4">
      <div className="max-w-3xl mx-auto rounded-xl sm:rounded-2xl border border-slate-200 bg-white shadow-lg px-3 py-2 sm:p-4 flex items-center gap-3">
        <Cookie className="hidden sm:block w-5 h-5 text-teal-600 shrink-0" />
        <p className="text-xs sm:text-sm text-slate-600 flex-1 leading-snug">
          {t('cookie.text')}{' '}
          <Link to="/privacy" className="text-teal-600 hover:underline">{t('cookie.policy')}</Link>.
        </p>
        <button type="button" onClick={accept}
          className="shrink-0 h-9 px-4 sm:px-5 rounded-xl bg-teal-500 text-white text-sm font-medium hover:bg-teal-600 transition-colors">
          {t('cookie.accept')}
        </button>
      </div>
    </div>
  )
}
