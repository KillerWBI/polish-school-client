import { useState } from 'react'
import { toast } from '../../utils/toast'
import { useTranslation } from 'react-i18next'
import { Check, Sparkles } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import { openCheckout, paddleConfigured } from '../../utils/paddle'
import { fetchMe } from '../../api/auth.api'
import { getBillingStatus, cancelSubscription, resumeSubscription, changePlan } from '../../api/billing.api'
import useApiQuery from '../../hooks/useApiQuery'
import { useCurrency, formatMoney, convert } from '../../utils/money'
import { PLAN_CURRENCY, PLAN_LIMITS, PLAN_PRICE, plansFor, popularPlan } from '../../config/plans'
import PageContainer from '../../components/ui/PageContainer'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import Button from '../../components/ui/Button'

// Внутренние ключи: free/basic/pro/school → Бесплатный/Базовый/Стандартный/Максимальный
const RANK = { free: 0, basic: 1, pro: 2, school: 3 }
const PRICE_BY_PLAN = {
  basic:  import.meta.env.VITE_PADDLE_PRICE_BASIC,  // Базовый (29 zł)
  pro:    import.meta.env.VITE_PADDLE_PRICE_PRO,    // Стандартный (49 zł)
  school: import.meta.env.VITE_PADDLE_PRICE_SCHOOL, // Максимальный (99 zł)
}

// Подписка, которая сейчас списывает деньги: в ней тариф меняем, а не покупаем заново
const LIVE_STATUSES = ['active', 'trialing', 'past_due']

const PLANS = [
  { key: 'free',   periodKey: 'periodForever', nameKey: 'plans.freeName',     taglineKey: 'plans.freeTagline' },
  { key: 'basic',  periodKey: 'periodMonth', nameKey: 'plans.basicName',      taglineKey: 'plans.basicTagline' },
  { key: 'pro',    periodKey: 'periodMonth', nameKey: 'plans.standardName', taglineKey: 'plans.standardTagline' },
  { key: 'school', periodKey: 'periodMonth', nameKey: 'plans.maxName',        taglineKey: 'plans.maxTagline' },
]

export default function PlansPage() {
  const { t } = useTranslation('teacher')
  const { user, updateUser, isStudent } = useAuth()
  const current = user?.plan ?? 'free'
  const role = isStudent ? 'student' : 'teacher'
  // Свой текущий тариф показываем всегда, даже если для роли он обычно скрыт
  const shown = PLANS.filter((p) => plansFor(role).includes(p.key) || p.key === current)
  const money = useCurrency() // { cur, rates } — валюта пользователя по IP + курсы к USD

  const { data: billing, reload: reloadBilling } = useApiQuery(['billing-status'], getBillingStatus)
  const [changingTo, setChangingTo] = useState(null) // тариф, на который переходит уже платящий
  const [changing, setChanging] = useState(false)

  const refetchMe = async () => {
    try { const me = await fetchMe(); if (me) updateUser?.(me) } catch { /* тихо */ }
  }

  const handleUpgrade = async (planKey) => {
    // Второй checkout создал бы вторую подписку, и списывались бы обе
    try {
      const sub = billing ?? await getBillingStatus()
      if (sub?.hasSubscription && LIVE_STATUSES.includes(sub.subscriptionStatus)) { setChangingTo(planKey); return }
    } catch { toast.error(t('plans.manageFailed')); return }

    const priceId = PRICE_BY_PLAN[planKey]
    if (!paddleConfigured() || !priceId) { toast(t('plans.upgradeToast')); return }
    try {
      await openCheckout({
        priceId, email: user?.email, userId: user?.id,
        onSuccess: () => {
          toast.success(t('plans.paymentAccepted'))
          setTimeout(refetchMe, 4000)
        },
      })
    } catch (e) {
      toast.error(e.message || t('plans.checkoutFailed'))
    }
  }

  const confirmChange = async () => {
    setChanging(true)
    try {
      await changePlan(changingTo)
      toast.success(t('plans.changeDone'))
      await Promise.all([refetchMe(), reloadBilling()])
    } catch (e) {
      toast.error(e.response?.data?.error || t('plans.manageFailed'))
    } finally {
      setChanging(false)
      setChangingTo(null)
    }
  }
  const target = PLANS.find((p) => p.key === changingTo)

  return (
    <PageContainer>
      <div className="mb-5 text-center">
        <h1 className="text-2xl font-semibold text-slate-900">{t('plans.title')}</h1>
        <p className="text-sm text-slate-500 mt-1">{t('plans.subtitle')}</p>
      </div>

      {/* Что одинаково на всех тарифах — говорим один раз, а не в каждой карточке.
          Так карточки остаются про то, чем тарифы отличаются: про лимиты. */}
      <div className="max-w-3xl mx-auto mb-5 rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-center">
        <div className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-900">
          <Check className="w-4 h-4 text-emerald-500 shrink-0" /> {t('plans.allFeatures')}
        </div>
        <p className="text-xs text-slate-500 mt-1">{role === 'student' ? t('plans.allFeaturesHintStudent') : t('plans.allFeaturesHint')}</p>
      </div>

      {/* Управление уже купленной подпиской. Пока её нет — блок не рисуется вовсе. */}
      <SubscriptionPanel onChanged={refetchMe} />

      {/* Карточки поставлены плотнее — цены рядом легче сравнить */}
      <div className={`max-w-5xl mx-auto grid sm:grid-cols-2 ${shown.length > 3 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-2.5 items-stretch`}>
        {shown.map((p) => (
          <PlanCard key={p.key} plan={p} current={current} role={role} onUpgrade={handleUpgrade} money={money} />
        ))}
      </div>

      <p className="text-center text-xs text-slate-400 mt-6">{t('plans.footNote')}</p>

      <ConfirmDialog
        open={Boolean(target)}
        onClose={() => setChangingTo(null)}
        onConfirm={confirmChange}
        title={t('plans.changeTitle')}
        message={target ? t('plans.changeText', { plan: t(target.nameKey), price: PLAN_PRICE[target.key] }) : ''}
        confirmLabel={t('plans.changeCta')}
        busy={changing}
      />
    </PageContainer>
  )
}

// Блок «Ваша подписка»: дата следующего списания, отмена и отмена отмены.
// Без него пользователь мог только оплатить, а прекратить платежи — нет.
function SubscriptionPanel({ onChanged }) {
  const { t, i18n } = useTranslation('teacher')
  const { data, reload } = useApiQuery(['billing-status'], getBillingStatus)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!data?.hasSubscription) return null

  const fmtDate = (iso) => new Date(iso).toLocaleDateString(i18n.language, {
    day: 'numeric', month: 'long', year: 'numeric',
  })

  const run = async (fn, successKey) => {
    setBusy(true)
    try {
      await fn()
      toast.success(t(successKey))
      await reload()
      onChanged?.()
    } catch (e) {
      toast.error(e.response?.data?.error || t('plans.manageFailed'))
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto mb-5 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-900">{t('plans.subscriptionTitle')}</div>
          <p className="text-xs text-slate-500 mt-1">
            {data.scheduledCancelAt
              ? t('plans.subscriptionEndsOn', { date: fmtDate(data.scheduledCancelAt) })
              : data.nextBilledAt
                ? t('plans.subscriptionRenewsOn', { date: fmtDate(data.nextBilledAt) })
                : t('plans.subscriptionActive')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {data.updatePaymentUrl && !data.scheduledCancelAt && (
            <a href={data.updatePaymentUrl} target="_blank" rel="noopener noreferrer"
              className="h-9 px-3 inline-flex items-center rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50">
              {t('plans.updatePaymentMethod')}
            </a>
          )}
          {data.manageable && (data.scheduledCancelAt ? (
            <Button size="sm" loading={busy}
              onClick={() => run(resumeSubscription, 'plans.resumeDone')}>
              {t('plans.resume')}
            </Button>
          ) : (
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => setConfirming(true)}>
              {t('plans.cancel')}
            </Button>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => run(cancelSubscription, 'plans.cancelDone')}
        title={t('plans.cancelConfirmTitle')}
        message={t('plans.cancelConfirmText')}
        confirmLabel={t('plans.cancelConfirmCta')}
        busy={busy}
      />
    </div>
  )
}

function PlanCard({ plan, current, role, onUpgrade, money }) {
  const { t, i18n } = useTranslation('teacher')
  const highlight = plan.key === popularPlan(role)
  const isMax = plan.key === 'school'
  const isPaid = plan.key !== 'free'
  const isCurrent = plan.key === current
  const isIncluded = (RANK[plan.key] ?? 0) < (RANK[current] ?? 0) // ниже текущего — уже входит
  const lim = PLAN_LIMITS[role][plan.key]

  // Цена — в злотых (так её списывает Paddle). У кого валюта по IP другая — ещё и примерно в ней.
  const price = PLAN_PRICE[plan.key]
  const code = money?.cur?.code
  const local = isPaid && code !== PLAN_CURRENCY ? convert(price, PLAN_CURRENCY, code, money?.rates) : null
  const priceText = local ? `≈ ${formatMoney(local, code, i18n.language)}` : `${price} zł`

  const rows = role === 'student'
    ? [
        { n: lim.aiPerDay, label: t('plans.aiPerDay') },
        { n: lim.tracks,   label: t('plans.limitTracks', { count: lim.tracks }) },
        { n: lim.vocab,    label: t('plans.limitVocab') },
        { n: lim.notes,    label: t('plans.limitNotes') },
      ]
    : [
        { n: lim.groups,   label: t('plans.limitGroups', { count: lim.groups }) },
        { n: lim.students, label: t('plans.limitStudents') },
        { n: lim.courses,  label: t('plans.limitCourses') },
        { n: lim.aiPerDay, label: t('plans.aiPerDay') },
      ]

  return (
    <div className={`relative rounded-2xl border bg-white p-5 flex flex-col ${
      highlight ? 'border-teal-500 shadow-sm ring-1 ring-teal-500/10' : 'border-slate-200'
    }`}>
      {highlight && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 text-[11px] font-medium bg-teal-500 text-white px-2.5 py-0.5 rounded-full">
          <Sparkles className="w-3 h-3" /> {t('plans.popular')}
        </span>
      )}

      <div className="mb-3">
        <div className="text-sm font-semibold text-slate-900">{t(plan.nameKey)}</div>
        <div className="mt-1 flex items-baseline gap-1">
          <span className="text-xl font-semibold text-slate-900">{priceText}</span>
          <span className="text-xs text-slate-400">{t(`plans.${plan.periodKey}`)}</span>
        </div>
        {local && <div className="text-[11px] text-slate-400 mt-0.5">{t('plans.approxFrom', { price })}</div>}
        <p className="text-xs text-slate-500 mt-1.5">{t(plan.taglineKey)}</p>
      </div>

      {/* Лимиты — в этом и разница между тарифами, поэтому числа крупнее цены */}
      <div className="text-xs font-medium text-slate-500 mb-2">{t('plans.limitsTitle')}</div>
      <ul className="space-y-1.5 mb-5 flex-1">
        {rows.map((r, i) => (
          <li key={i} className="text-sm leading-snug text-slate-500">
            {t('plans.upTo')}{' '}
            <span className={`font-semibold tabular-nums ${isMax ? 'text-teal-600' : isPaid ? 'text-slate-900' : 'text-slate-600'}`}>
              {r.n.toLocaleString(i18n.language)}
            </span>{' '}
            {r.label}
          </li>
        ))}
        {isMax && <li className="text-xs text-slate-400">{t('plans.unlimitedNote')}</li>}
      </ul>

      {isCurrent ? (
        <button disabled className="h-10 rounded-xl bg-teal-50 text-teal-700 border border-teal-200 text-sm font-medium cursor-default">
          {t('plans.yourPlan')}
        </button>
      ) : isIncluded ? (
        <button disabled className="h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-sm font-medium cursor-default inline-flex items-center justify-center gap-1.5">
          <Check className="w-4 h-4" /> {t('plans.included')}
        </button>
      ) : isPaid ? (
        <button onClick={() => onUpgrade(plan.key)}
          className={`h-10 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
            highlight ? 'bg-teal-500 text-white hover:bg-teal-600' : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}>
          {t('plans.upgrade')}
        </button>
      ) : (
        <button disabled className="h-10 rounded-xl bg-slate-50 text-slate-400 text-sm font-medium cursor-default">
          {t('plans.freeCta')}
        </button>
      )}
    </div>
  )
}
