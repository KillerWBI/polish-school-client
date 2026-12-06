import { useState, Suspense } from 'react'
import { Outlet, Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PageSpinner } from '../ui/Spinner'
import useAuth from '../../hooks/useAuth'
import Sidebar from './Sidebar'
import Topbar, { NotifBell, ProfileMenu, RoleBadge } from './Topbar'
import Tour from '../tour/Tour'
import EmailVerificationBanner from '../auth/EmailVerificationBanner'
import { IconMenu } from '../ui/icons'

// Светлый SaaS-каркас: сайдбар во всю высоту слева + шапка с уведомлениями и профилем.
export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { isTeacher } = useAuth()
  const { t } = useTranslation('app')
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-[#F1F3F6] flex">
      {/* Десктопный сайдбар: сам закреплён слева, здесь — полоса под свёрнутое состояние */}
      <div className="hidden lg:block w-16 shrink-0" />
      <div className="hidden lg:block"><Sidebar /></div>

      {/* Мобильная шторка — сайдбар всегда развёрнут */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 flex">
            <Sidebar collapsible={false} onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Контент */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Мобильный хедер */}
        <header className="lg:hidden flex items-center gap-2 px-3 h-14 bg-white border-b border-[#EAECEF]">
          <button data-tour="menu" onClick={() => setMobileOpen(true)} aria-label={t('topbar.openMenu')}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] transition-colors cursor-pointer">
            <IconMenu size={20} />
          </button>
          <Link to="/dashboard" className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-[2px] bg-teal-500" />
            <span className="font-mono text-sm font-semibold text-[#0F172A]">Peravenor</span>
          </Link>
          {/* Прятать через обёртку: `hidden` на самом бейдже проигрывает его `inline-flex`,
              и на узком телефоне бейдж выталкивал меню профиля за край экрана */}
          <span className="hidden min-[420px]:inline-flex">
            <RoleBadge className="!h-6 !px-2 !text-[11px]" />
          </span>
          <div className="ml-auto flex items-center gap-1">
            <span data-tour="bell"><NotifBell navigate={navigate} /></span>
            <span data-tour="profile"><ProfileMenu navigate={navigate} onNavigate={() => setMobileOpen(false)} /></span>
          </div>
        </header>

        <Topbar />
        <EmailVerificationBanner />

        {/* Без overflow: прокручивается окно, а не main (каркас min-h-screen, высота main не ограничена).
            overflow-y-auto здесь ничего не прокручивал, но делал main опорой для sticky — и панели
            «прилипнуть к низу/верху» (тест, сохранение профиля, сводка оплаты) не прилипали никогда.
            Заодно горизонтальное переполнение больше не прячется в полосу прокрутки внутри main. */}
        <main className="flex-1">
          {/* Центрируем контент и ограничиваем ширину — чтобы страницы не «растягивались» на весь монитор */}
          <div className="mx-auto w-full max-w-[1320px]">
            <Suspense fallback={<PageSpinner />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>

      {/* Тур по странице: при первом заходе на каждую вкладку, повтор — из меню профиля */}
      <Tour role={isTeacher ? 'teacher' : 'student'} />
    </div>
  )
}
