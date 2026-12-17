import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { toast } from '../../utils/toast'
import { Users, GraduationCap, CreditCard, Sparkles, Search, ChevronLeft, ChevronRight, RefreshCw, LifeBuoy, Check } from 'lucide-react'
import { getAdminStats, getAdminAiUsage, getAdminUsers, deactivateUser, activateUser, setUserRole, setUserPlan, getSupportTickets, replySupportTicket } from '../../api/admin.api'
import useApiQuery from '../../hooks/useApiQuery'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import PageContainer from '../../components/ui/PageContainer'
import PageHeader from '../../components/ui/PageHeader'
import Tabs from '../../components/ui/Tabs'

// Ключи лейблов ролей/статусов; цвета — в коде. Резолвятся t() при рендере.
const ROLE_KEY    = { teacher: 'admin.roleTeacher', student: 'admin.roleStudent', admin: 'admin.roleAdmin' }
const ROLE_COLOR  = { teacher: 'bg-teal-100 text-teal-700', student: 'bg-emerald-100 text-emerald-700', admin: 'bg-purple-100 text-purple-700' }
const PLAN_LABEL  = { free: 'Free', basic: 'Basic', pro: 'Pro', school: 'School' }
const PLAN_COLOR  = { free: 'bg-slate-100 text-slate-600', basic: 'bg-teal-100 text-teal-700', pro: 'bg-amber-100 text-amber-700', school: 'bg-indigo-100 text-indigo-700' }

export default function AdminPage() {
  const { t } = useTranslation('teacher')
  const [tab, setTab] = useState('overview')

  return (
    <PageContainer>
      <PageHeader title={t('admin.title')} subtitle={t('admin.subtitle')} />

      <Tabs className="mb-6" value={tab} onChange={setTab} items={[
        { key: 'overview', label: t('admin.tabOverview') },
        { key: 'users',    label: t('admin.tabUsers') },
        { key: 'support',  label: t('admin.tabSupport') },
        { key: 'ai',       label: t('admin.tabAi') },
      ]} />

      {tab === 'overview' && <OverviewTab />}
      {tab === 'users'    && <UsersTab />}
      {tab === 'support'  && <SupportTab />}
      {tab === 'ai'       && <AiUsageTab />}
    </PageContainer>
  )
}

// ─── Обзор ──────────────────────────────────────────────────────────────────

// Только настоящие пользователи (без демо и админа), деньги — только подписки Paddle (GET /admin/stats)
function OverviewTab() {
  const { t, i18n } = useTranslation('teacher')
  const { t: tc } = useTranslation('common')
  const { data: stats, loading } = useApiQuery(['admin-stats'], getAdminStats)

  if (loading) return <div className="h-40 flex items-center justify-center text-sm text-slate-400">{tc('loading')}</div>
  if (!stats)  return null

  // Вызов ИИ стоит доли цента — расходу до 4 знаков, выручке хватит 2
  const usd = (n, max = 2) => new Intl.NumberFormat(i18n.language, {
    style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: max,
  }).format(n)
  const { users, activity, subscriptions: subs, ai } = stats

  const cards = [
    { icon: GraduationCap, label: t('admin.cardTeachers'), value: users.teachers, color: 'bg-teal-50 text-teal-600' },
    { icon: Users,         label: t('admin.cardStudents'), value: users.students, color: 'bg-emerald-50 text-emerald-600' },
    { icon: CreditCard,    label: t('admin.cardPaying'),   value: subs.paying,    color: 'bg-purple-50 text-purple-600',
      note: t('admin.mrr', { gross: usd(subs.mrrGross), net: usd(subs.mrrNet) }) },
    { icon: Sparkles,      label: t('admin.cardAiMonth'),  value: usd(ai.spent, 4), color: 'bg-amber-50 text-amber-600',
      note: t('admin.aiCallsShort', { n: ai.calls }) },
  ]
  const activityCards = [
    [t('admin.cardNew30'),   users.new30],
    [t('admin.cardGroups'),  activity.groups],
    [t('admin.cardLessons'), activity.lessons],
    [t('admin.cardTracks'),  activity.tracks],
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map(({ icon: Icon, label, value, color, note }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="text-2xl font-bold text-slate-900">{value}</div>
            <div className="text-sm text-slate-500 mt-0.5">{label}</div>
            {note && <div className="text-xs text-slate-400 mt-2">{note}</div>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {activityCards.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
            <div className="text-xl font-semibold text-slate-900">{value}</div>
            <div className="text-sm text-slate-500 mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {stats.sources?.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold text-slate-900">{t('admin.sourcesTitle')}</h3>
          <p className="text-xs text-slate-500 mt-1 mb-3">{t('admin.sourcesHint')}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-100">
                  <th className="py-2 pr-4 font-medium">{t('admin.sourceCol')}</th>
                  <th className="py-2 pr-4 font-medium text-right">{t('admin.cardTeachers')}</th>
                  <th className="py-2 pr-4 font-medium text-right">{t('admin.sourceActive')}</th>
                  <th className="py-2 font-medium text-right">{t('admin.cardStudents')}</th>
                </tr>
              </thead>
              <tbody>
                {stats.sources.map((r) => (
                  <tr key={r.source ?? '-'} className="border-b border-slate-50 last:border-0">
                    <td className="py-2 pr-4 text-slate-800">{r.source || <span className="text-slate-400">{t('admin.sourceNone')}</span>}</td>
                    <td className="py-2 pr-4 text-right">{r.teachers}</td>
                    <td className="py-2 pr-4 text-right">{r.teachersActive}</td>
                    <td className="py-2 text-right">{r.students}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="text-xs text-slate-400">{t('admin.realOnly')}</p>

      {stats.demoUsers > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
          {t('admin.demoNote', { n: stats.demoUsers })}{' '}
          <code className="bg-amber-100 px-1 rounded">node seed-demo.js --clean</code>
        </div>
      )}
    </div>
  )
}

// ─── Расходы ИИ ─────────────────────────────────────────────────────────────
// Окупаются ли тарифы: сколько ушло на платный ИИ за месяц против чистой выручки подписок.

function AiUsageTab() {
  const { t, i18n } = useTranslation('teacher')
  const { t: tc } = useTranslation('common')
  const { data, loading } = useApiQuery(['admin-ai-usage'], getAdminAiUsage)

  if (loading) return <div className="h-40 flex items-center justify-center text-sm text-slate-400">{tc('loading')}</div>
  if (!data)   return null

  // Вызов стоит доли цента — до 4 знаков. null — бюджет без потолка (админ)
  const usd = (n) => (n == null ? '∞' : new Intl.NumberFormat(i18n.language, {
    style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 4,
  }).format(n))
  const money = (n) => <span className={n < 0 ? 'text-red-600' : 'text-emerald-600'}>{usd(n)}</span>
  const month = new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' }).format(new Date(data.since))
  const { totals } = data
  const th = 'px-4 py-2.5 text-left text-xs font-medium text-slate-500'
  const td = 'px-4 py-2.5 text-slate-700 whitespace-nowrap'

  return (
    <div className="space-y-6">
      <h2 className="text-sm font-semibold text-slate-700">{t('admin.aiTitle', { month })}</h2>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-2xl font-bold text-slate-900">{usd(totals.spent)}</div>
          <div className="text-sm text-slate-500 mt-0.5">{t('admin.aiSpent')}</div>
          <div className="text-xs text-slate-400 mt-2">
            {t('admin.aiCalls', { calls: totals.calls, premium: totals.premiumCalls, fallback: totals.fallbackCalls })}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-2xl font-bold text-slate-900">{usd(totals.revenueNet)}</div>
          <div className="text-sm text-slate-500 mt-0.5">{t('admin.aiRevenue')}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-2xl font-bold">{money(totals.margin)}</div>
          <div className="text-sm text-slate-500 mt-0.5">{t('admin.aiMargin')}</div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className={th}>{t('admin.aiPlan')}</th>
              <th className={th}>{t('admin.aiPrice')}</th>
              <th className={th}>{t('admin.aiBudget')}</th>
              <th className={th}>{t('admin.aiPaying')}</th>
              <th className={th}>{t('admin.aiPlanRevenue')}</th>
              <th className={th}>{t('admin.aiPlanSpent')}</th>
              <th className={th}>{t('admin.aiPlanMargin')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.plans.map((p) => (
              <tr key={p.plan}>
                <td className={td}><span className={`text-xs font-medium px-2 py-0.5 rounded-full ${PLAN_COLOR[p.plan]}`}>{PLAN_LABEL[p.plan]}</span></td>
                <td className={td}>{usd(p.price)}</td>
                <td className={td}>{usd(p.budget)}</td>
                <td className={td}>{p.paying}</td>
                <td className={td}>{usd(p.revenueNet)}</td>
                <td className={td}>{usd(p.spent)}</td>
                <td className={td}>{money(p.margin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-400">{t('admin.aiFormula', { share: Math.round(data.aiShare * 100) })}</p>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
        <h3 className="px-4 pt-4 pb-2 text-sm font-semibold text-slate-700">{t('admin.aiTopTitle')}</h3>
        {data.top.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-slate-400">{t('admin.aiEmpty')}</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className={th}>{t('admin.aiUser')}</th>
                <th className={th}>{t('admin.aiPlan')}</th>
                <th className={th}>{t('admin.aiPlanSpent')}</th>
                <th className={th}>{t('admin.aiBudget')}</th>
                <th className={th}>{t('admin.aiPremium')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.top.map((u) => (
                <tr key={u.userId || 'deleted'}>
                  <td className={td}>
                    <div className="font-medium text-slate-900">{u.name || t('admin.aiDeleted')}</div>
                    {u.email && <div className="text-xs text-slate-400">{u.email}</div>}
                  </td>
                  <td className={td}>{u.role === 'admin' ? t(ROLE_KEY.admin) : PLAN_LABEL[u.plan] || '—'}</td>
                  <td className={td}>{usd(u.spent)}</td>
                  <td className={td}>{usd(u.budget)}</td>
                  <td className={td}>{u.premiumCalls} / {u.calls}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

// ─── Пользователи ───────────────────────────────────────────────────────────

function UsersTab() {
  const { t, i18n } = useTranslation('teacher')
  const { t: tc } = useTranslation('common')
  const [search, setSearch]   = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [page, setPage]       = useState(1)
  const [q, setQ]             = useState('') // поиск с задержкой — не запрос на каждую букву
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300)
    return () => clearTimeout(id)
  }, [search])

  // Модальные состояния
  const [roleModal, setRoleModal]     = useState(null)  // { user, newRole }
  const [planModal, setPlanModal]     = useState(null)  // { user, newPlan }
  const [confirmDe, setConfirmDe]     = useState(null)  // user to deactivate
  const [confirmAc, setConfirmAc]     = useState(null)  // user to activate
  const [busy, setBusy]               = useState(false)

  // Поиск — на сервере по всей базе (имя, email, ник)
  const { data: res, loading, reload: load } = useApiQuery(
    ['admin-users', { page, roleFilter, q }],
    (signal) => getAdminUsers({ page, limit: 20, ...(roleFilter ? { role: roleFilter } : {}), ...(q ? { q } : {}) }, signal),
  )
  const users = res?.data || []
  const meta = res?.meta || { total: 0, page: 1, pages: 1 }

  // Цены тарифов — с сервера (config/aiBudget), а не вписанные в текст
  const { data: stats } = useApiQuery(['admin-stats'], getAdminStats)
  const priceOf = (plan) => {
    const price = stats?.plans?.find(p => p.plan === plan)?.price
    if (price == null) return ''
    if (price === 0) return t('admin.planFree')
    return t('admin.planPerMonth', {
      price: new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'USD' }).format(price),
    })
  }

  // ── Действия ──

  const doDeactivate = async () => {
    if (!confirmDe) return
    setBusy(true)
    try {
      await deactivateUser(confirmDe.id)
      toast.success(t('admin.deactivatedToast', { name: confirmDe.name }))
      setConfirmDe(null)
      load()
    } catch (e) {
      toast.error(e.response?.data?.error || tc('error'))
    } finally { setBusy(false) }
  }

  const doActivate = async () => {
    if (!confirmAc) return
    setBusy(true)
    try {
      await activateUser(confirmAc.id)
      toast.success(t('admin.activatedToast', { name: confirmAc.name }))
      setConfirmAc(null)
      load()
    } catch (e) {
      toast.error(e.response?.data?.error || tc('error'))
    } finally { setBusy(false) }
  }

  const doSetRole = async () => {
    if (!roleModal) return
    setBusy(true)
    try {
      await setUserRole(roleModal.user.id, roleModal.newRole)
      toast.success(t('admin.roleChanged', { name: roleModal.user.name, role: t(ROLE_KEY[roleModal.newRole]) }))
      setRoleModal(null)
      load()
    } catch (e) {
      toast.error(e.response?.data?.error || tc('error'))
    } finally { setBusy(false) }
  }

  const doSetPlan = async () => {
    if (!planModal) return
    setBusy(true)
    try {
      await setUserPlan(planModal.user.id, planModal.newPlan)
      toast.success(t('admin.planChanged', { name: planModal.user.name, plan: PLAN_LABEL[planModal.newPlan] }))
      setPlanModal(null)
      load()
    } catch (e) {
      toast.error(e.response?.data?.error || tc('error'))
    } finally { setBusy(false) }
  }

  return (
    <div>
      {/* Фильтры */}
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text" placeholder={t('admin.searchPlaceholder')} value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-teal-500/15 focus:border-teal-500"
          />
        </div>
        <select value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setPage(1) }}
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 outline-none focus:ring-2 focus:ring-teal-500/15 focus:border-teal-500">
          <option value="">{t('admin.allRoles')}</option>
          <option value="teacher">{t('admin.teachers')}</option>
          <option value="student">{t('admin.students')}</option>
          <option value="admin">{t('admin.admins')}</option>
        </select>
        <button type="button" onClick={load}
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 transition-colors">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Счётчик */}
      <p className="text-xs text-slate-400 mb-3">{t('admin.found', { n: meta.total })}</p>

      {/* Таблица */}
      {loading ? (
        <div className="h-48 flex items-center justify-center text-sm text-slate-400">{tc('loading')}</div>
      ) : users.length === 0 ? (
        <div className="h-32 flex items-center justify-center text-sm text-slate-400">{t('admin.usersNotFound')}</div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
          {/* min-w: на телефоне таблица не сжимается, а листается вбок до последней колонки */}
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-left">
                <th className="px-4 py-3 text-xs font-medium text-slate-500">{t('admin.colUser')}</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-500">{t('admin.colRole')}</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-500">{t('admin.colPlan')}</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-500">{t('admin.colStatus')}</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-500">{t('admin.colRegDate')}</th>
                <th className="px-4 py-3 text-xs font-medium text-slate-500 text-right">{t('admin.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map(u => (
                <UserRow key={u.id} user={u}
                  onDeactivate={() => setConfirmDe(u)}
                  onActivate={()   => setConfirmAc(u)}
                  onRole={(newRole) => setRoleModal({ user: u, newRole })}
                  onPlan={(newPlan) => setPlanModal({ user: u, newPlan })}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Пагинация */}
      {meta.pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-4">
          <button type="button" disabled={page <= 1} onClick={() => setPage(p => p - 1)}
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm text-slate-600">{page} / {meta.pages}</span>
          <button type="button" disabled={page >= meta.pages} onClick={() => setPage(p => p + 1)}
            className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 transition-colors">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ── Диалоги ── */}

      <ConfirmDialog
        open={!!confirmDe}
        onClose={() => setConfirmDe(null)}
        onConfirm={doDeactivate}
        title={t('admin.deactivateTitle')}
        message={t('admin.deactivateMsg', { name: confirmDe?.name })}
        confirmLabel={t('admin.deactivate')}
      />
      <ConfirmDialog
        open={!!confirmAc}
        onClose={() => setConfirmAc(null)}
        onConfirm={doActivate}
        title={t('admin.activateTitle')}
        message={t('admin.activateMsg', { name: confirmAc?.name })}
        confirmLabel={t('admin.activate')}
      />

      {/* Модалка смены роли */}
      <ChoiceModal
        open={!!roleModal}
        title={t('admin.roleModalTitle')}
        userName={roleModal?.user?.name}
        options={[
          ['teacher', t('admin.roleTeacher'), t('admin.roleTeacherDesc')],
          ['student', t('admin.roleStudent'), t('admin.roleStudentDesc')],
        ]}
        value={roleModal?.newRole}
        unchanged={roleModal?.newRole === roleModal?.user?.role}
        onSelect={(r) => setRoleModal(m => ({ ...m, newRole: r }))}
        onConfirm={doSetRole}
        onClose={() => setRoleModal(null)}
        busy={busy}
      />

      {/* Модалка смены тарифа */}
      <ChoiceModal
        open={!!planModal}
        title={t('admin.planModalTitle')}
        userName={planModal?.user?.name}
        options={[
          ['free',   'Free',   priceOf('free')],
          ['basic',  'Basic',  priceOf('basic')],
          ['pro',    'Pro',    priceOf('pro')],
          ['school', 'School', priceOf('school')],
        ]}
        value={planModal?.newPlan}
        unchanged={planModal?.newPlan === planModal?.user?.plan}
        onSelect={(p) => setPlanModal(m => ({ ...m, newPlan: p }))}
        onConfirm={doSetPlan}
        onClose={() => setPlanModal(null)}
        busy={busy}
      />
    </div>
  )
}

// ─── Строка таблицы ─────────────────────────────────────────────────────────

function UserRow({ user, onDeactivate, onActivate, onRole, onPlan }) {
  const { t, i18n } = useTranslation('teacher')
  const [open, setOpen] = useState(false)
  const [dropPos, setDropPos] = useState({ top: 0, left: 0 })
  const btnRef = useRef(null)

  const handleOpen = () => {
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect()
      const dropW = 208  // w-52
      const dropH = 288  // max-h-72
      // Координаты относительно документа (viewport + прокрутка страницы)
      const pageTop = rect.bottom + window.scrollY
      const pageLeft = Math.max(8, rect.right + window.scrollX - dropW)
      // Если снизу не хватает места — открыть вверх
      const top = (window.innerHeight - rect.bottom) >= dropH
        ? pageTop + 4
        : rect.top + window.scrollY - dropH - 4
      setDropPos({ top, left: pageLeft })
    }
    setOpen(v => !v)
  }

  const regDate = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString(i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '—'

  return (
    <tr className="hover:bg-slate-50 transition-colors">
      {/* Пользователь */}
      <td className="px-4 py-3">
        <div className="font-medium text-slate-900">
          {user.name}
          {user.email?.endsWith('@linguaflow.demo') && (
            <span className="ml-2 inline-flex px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-[11px] font-medium align-middle">{t('admin.demoBadge')}</span>
          )}
        </div>
        <div className="text-xs text-slate-400">{user.email}</div>
        {user.username && <div className="text-xs text-slate-400">@{user.username}</div>}
      </td>

      {/* Роль */}
      <td className="px-4 py-3">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${ROLE_COLOR[user.role] ?? 'bg-slate-100 text-slate-600'}`}>
          {ROLE_KEY[user.role] ? t(ROLE_KEY[user.role]) : user.role}
        </span>
      </td>

      {/* Тариф — у учителей и учеников (лимиты у каждой роли свои); админ работает без лимитов */}
      <td className="px-4 py-3">
        {user.role === 'admin' ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700">{t('admin.planUnlimited')}</span>
        ) : (
          <>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${PLAN_COLOR[user.plan] ?? 'bg-slate-100 text-slate-600'}`}>
              {PLAN_LABEL[user.plan] ?? user.plan ?? '—'}
            </span>
            {user.subscriptionStatus === 'active'
              ? <div className="text-xs text-emerald-600 mt-0.5">{t('admin.subPaddle')}</div>
              : user.plan !== 'free' && <div className="text-xs text-slate-400 mt-0.5">{t('admin.subManual')}</div>}
          </>
        )}
      </td>

      {/* Статус */}
      <td className="px-4 py-3">
        <span className={`inline-flex items-center gap-1 text-xs ${user.active ? 'text-emerald-600' : 'text-red-500'}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${user.active ? 'bg-emerald-500' : 'bg-red-400'}`} />
          {user.active ? t('admin.statusActive') : t('admin.statusBlocked')}
        </span>
        {!user.emailVerified && <div className="text-xs text-amber-500 mt-0.5">{t('admin.emailNotVerified')}</div>}
      </td>

      {/* Дата */}
      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{regDate}</td>

      {/* Действия */}
      <td className="px-4 py-3 text-right">
        {/* Администратор один (ADMIN_EMAIL) и без лимитов — менять ему нечего */}
        {user.role === 'admin' ? <span className="text-slate-300">—</span> : (
        <button ref={btnRef} type="button" onClick={handleOpen}
          className="text-sm px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors">
          {t('admin.actionsBtn')}
        </button>
        )}

        {/* Portal — рендерим в document.body, вне прокрутки таблицы */}
        {open && createPortal(
          <>
            {/* Прозрачный оверлей — закрывает по клику вне */}
            <div className="fixed inset-0 z-[9998]" onClick={() => setOpen(false)} />
            {/* Дропдаун: absolute по координатам страницы, скроллится вместе с ней */}
            <div
              style={{ position: 'absolute', top: dropPos.top, left: dropPos.left, width: 208 }}
              className="bg-white rounded-xl border border-slate-200 shadow-xl z-[9999] py-1 text-left max-h-72 overflow-y-auto"
            >
              <MenuSection label={t('admin.menuRole')}>
                {['teacher', 'student'].map(r => (
                  <MenuBtn key={r} active={user.role === r}
                    onClick={() => { setOpen(false); onRole(r) }}>
                    {t(ROLE_KEY[r])}
                  </MenuBtn>
                ))}
              </MenuSection>

              <MenuSection label={t('admin.menuPlan')}>
                {['free', 'basic', 'pro', 'school'].map(p => (
                  <MenuBtn key={p} active={user.plan === p}
                    onClick={() => { setOpen(false); onPlan(p) }}>
                    {PLAN_LABEL[p]}
                  </MenuBtn>
                ))}
              </MenuSection>

              <div className="border-t border-slate-100 mt-1 pt-1">
                {user.active ? (
                  <MenuBtn danger onClick={() => { setOpen(false); onDeactivate() }}>{t('admin.menuDeactivate')}</MenuBtn>
                ) : (
                  <MenuBtn onClick={() => { setOpen(false); onActivate() }}>{t('admin.menuRestore')}</MenuBtn>
                )}
              </div>
            </div>
          </>,
          document.body
        )}
      </td>
    </tr>
  )
}

function MenuSection({ label, children }) {
  return (
    <div className="px-2 pt-1.5 pb-1">
      <p className="text-xs font-medium text-slate-400 px-2 mb-1">{label}</p>
      {children}
    </div>
  )
}

function MenuBtn({ children, onClick, active, danger }) {
  return (
    <button type="button" onClick={onClick}
      className={`w-full text-left px-2 py-1.5 rounded-lg text-sm transition-colors flex items-center justify-between
        ${active ? 'bg-teal-50 text-teal-700 font-medium' : danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-50'}`}>
      {children}
      {active && <Check className="w-4 h-4 text-teal-600" />}
    </button>
  )
}

// ─── Модалка смены роли ──────────────────────────────────────────────────────

// Выбор одного варианта из списка (роль или тариф) — одна модалка на оба случая.
// options: [[value, label, description], …]
function ChoiceModal({ open, title, userName, options, value, unchanged, onSelect, onConfirm, onClose, busy }) {
  const { t } = useTranslation('teacher')
  const { t: tc } = useTranslation('common')
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidth="max-w-sm"
      footer={
        <>
          <Button variant="secondary" className="flex-1" onClick={onClose}>{tc('cancel')}</Button>
          <Button className="flex-1" onClick={onConfirm} loading={busy} disabled={unchanged}>
            {t('admin.apply')}
          </Button>
        </>
      }>
      <p className="text-sm text-slate-500 mb-4">{t('admin.userLabel')} <b className="text-slate-800">{userName}</b></p>

      <div className="space-y-2">
        {options.map(([val, label, desc]) => (
          <button key={val} type="button" onClick={() => onSelect(val)}
            className={`w-full text-left px-4 py-3 rounded-xl border transition-colors ${value === val ? 'border-teal-400 bg-teal-50' : 'border-slate-200 hover:border-slate-300'}`}>
            <div className="font-medium text-sm text-slate-900">{label}</div>
            <div className="text-xs text-slate-500 mt-0.5">{desc}</div>
          </button>
        ))}
      </div>
    </Modal>
  )
}

// ─── Поддержка ───────────────────────────────────────────────────────────────

const TICKET_STATUS = {
  open:        { key: 'admin.ticketOpen',       cls: 'bg-amber-100 text-amber-700' },
  in_progress: { key: 'admin.ticketInProgress', cls: 'bg-teal-100 text-teal-700' },
  resolved:    { key: 'admin.ticketResolved',   cls: 'bg-emerald-100 text-emerald-700' },
}
const TICKET_CATEGORY_KEY = {
  question: 'admin.catQuestion',
  problem:  'admin.catProblem',
  billing:  'admin.catBilling',
}

function SupportTab() {
  const { t, i18n } = useTranslation('teacher')
  const { t: tc } = useTranslation('common')
  const [statusFilter, setStatusFilter] = useState('')
  const [active, setActive]   = useState(null) // тикет в модалке

  const { data: res, loading, reload: load } = useApiQuery(
    ['support-tickets', statusFilter],
    (signal) => getSupportTickets(statusFilter ? { status: statusFilter } : {}, signal),
  )
  const tickets = res?.data || []
  const counts  = res?.meta?.counts ?? { open: 0, in_progress: 0, resolved: 0 }

  const filters = [
    ['', t('admin.fAll')],
    ['open', t('admin.fOpen', { n: counts.open })],
    ['in_progress', t('admin.fInProgress', { n: counts.in_progress })],
    ['resolved', t('admin.fResolved', { n: counts.resolved })],
  ]

  return (
    <div>
      {/* Фильтры по статусу */}
      <div className="flex flex-wrap gap-2 mb-4">
        {filters.map(([key, label]) => (
          <button key={key} type="button" onClick={() => setStatusFilter(key)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${statusFilter === key ? 'bg-purple-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
            {label}
          </button>
        ))}
        <button type="button" onClick={load}
          className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 transition-colors ml-auto">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {loading ? (
        <div className="h-48 flex items-center justify-center text-sm text-slate-400">{tc('loading')}</div>
      ) : tickets.length === 0 ? (
        <div className="h-40 flex flex-col items-center justify-center text-slate-400 gap-2">
          <LifeBuoy className="w-8 h-8" />
          <span className="text-sm">{t('admin.noTickets')}</span>
        </div>
      ) : (
        <div className="space-y-2">
          {tickets.map(tk => (
            <button key={tk.id} type="button" onClick={() => setActive(tk)}
              className="w-full text-left rounded-2xl border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-slate-900 truncate">{tk.subject}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${TICKET_STATUS[tk.status]?.cls}`}>{TICKET_STATUS[tk.status] ? t(TICKET_STATUS[tk.status].key) : tk.status}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">{TICKET_CATEGORY_KEY[tk.category] ? t(TICKET_CATEGORY_KEY[tk.category]) : tk.category}</span>
                  </div>
                  <div className="text-sm text-slate-500 mt-1 line-clamp-1">{tk.message}</div>
                  <div className="text-xs text-slate-400 mt-1">{tk.name} · {tk.email}</div>
                </div>
                <div className="text-xs text-slate-400 shrink-0">
                  {new Date(tk.createdAt).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' })}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {active && (
        <TicketModal ticket={active} onClose={() => setActive(null)} onSaved={() => { setActive(null); load() }} />
      )}
    </div>
  )
}

function TicketModal({ ticket, onClose, onSaved }) {
  const { t } = useTranslation('teacher')
  const { t: tc } = useTranslation('common')
  const [reply, setReply]   = useState(ticket.adminReply || '')
  const [status, setStatus] = useState(ticket.status)
  const [busy, setBusy]     = useState(false)

  const save = async (withReply) => {
    setBusy(true)
    try {
      const payload = { status }
      if (withReply) payload.adminReply = reply
      await replySupportTicket(ticket.id, payload)
      toast.success(withReply ? t('admin.replySent') : t('admin.statusUpdated'))
      onSaved()
    } catch (e) {
      toast.error(e.response?.data?.error || tc('error'))
    } finally { setBusy(false) }
  }

  return (
    <Modal open onClose={onClose} maxWidth="max-w-lg">
      <div className="p-6">
        <h3 className="text-base font-semibold text-slate-900 mb-1">{ticket.subject}</h3>
        <p className="text-xs text-slate-400 mb-4">
          {ticket.name} · {ticket.email} · {TICKET_CATEGORY_KEY[ticket.category] ? t(TICKET_CATEGORY_KEY[ticket.category]) : ticket.category}
          {ticket.author && <> · <span className="text-slate-500">{ROLE_KEY[ticket.author.role] ? t(ROLE_KEY[ticket.author.role]) : ticket.author.role}</span></>}
        </p>

        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-sm text-slate-700 whitespace-pre-wrap mb-4">
          {ticket.message}
        </div>

        <label className="block text-xs font-medium text-slate-500 mb-1">{t('admin.statusLabel')}</label>
        <select value={status} onChange={e => setStatus(e.target.value)}
          className="w-full h-10 px-3 mb-4 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 outline-none focus:ring-2 focus:ring-teal-500/15 focus:border-teal-500">
          <option value="open">{t('admin.ticketOpen')}</option>
          <option value="in_progress">{t('admin.ticketInProgress')}</option>
          <option value="resolved">{t('admin.ticketResolved')}</option>
        </select>

        <label className="block text-xs font-medium text-slate-500 mb-1">{t('admin.replyLabel', { email: ticket.email })}</label>
        <textarea value={reply} onChange={e => setReply(e.target.value)} rows={4}
          placeholder={t('admin.replyPlaceholder')}
          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 outline-none focus:ring-2 focus:ring-teal-500/15 focus:border-teal-500 resize-none mb-4" />

        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => save(false)} loading={busy}>
            {t('admin.onlyStatus')}
          </Button>
          <Button className="flex-1" onClick={() => save(true)} loading={busy} disabled={!reply.trim()}>
            {t('admin.replyAndClose')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Модалка смены тарифа ────────────────────────────────────────────────────

