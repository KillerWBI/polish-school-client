import { useState } from 'react'
import { toast } from '../../utils/toast'
import { useTranslation } from 'react-i18next'
import { Check, Sparkles } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import { openCheckout, paddleConfigured } from '../../utils/paddle'
import { fetchMe } from '../../api/auth.api'
import { getBillingStatus, cancelSubscription, resumeSubscription } from '../../api/billing.api'
import useApiQuery from '../../hooks/useApiQuery'
import { useCurrency, formatMoney } from '../../utils/money'
import PageContainer from '../../components/ui/PageContainer'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import Button from '../../components/ui/Button'

// Внутренние ключи: free/basic/pro/school → Бесплатный/Базовый/Стандартный/Максимальный
const RANK = { free: 0, basic: 1, pro: 2, school: 3 }
const PRICE_BY_PLAN = {
  basic:  import.meta.env.VITE_PADDLE_PRICE_BASIC,  // Базовый ($1.99) — реальная валюта задаётся в Paddle
  pro:    import.meta.env.VITE_PADDLE_PRICE_PRO,    // Стандартный ($3.99)
  school: import.meta.env.VITE_PADDLE_PRICE_SCHOOL, // Максимальный ($7.99)
}

// Лимиты — СИНХРОННО с backend src/config/planLimits.js (по ролям)
const LIMITS = {
  teacher: {
    free:   { groups: 1,   students: 3,    courses: 3,   aiPerDay: 5    },
    basic:  { groups: 8,   students: 60,   courses: 20,  aiPerDay: 60   },
    pro:    { groups: 15,  students: 150,  courses: 40,  aiPerDay: 150  },
    school: { groups: 200, students: 3000, courses: 500, aiPerDay: 1000 },
  },
  student: {
    free:   { tracks: 1,   vocab: 50,    notes: 10,   aiPerDay: 5   },
    basic:  { tracks: 8,   vocab: 300,   notes: 100,  aiPerDay: 40  },
    pro:    { tracks: 20,  vocab: 1000,  notes: 500,  aiPerDay: 100 },
    school: { tracks: 200, vocab: 10000, notes: 5000, aiPerDay: 500 },
  },
}

const PLANS = [
  { key: 'free',   price: '0',    periodKey: 'periodForever', nameKey: 'plans.freeName',     taglineKey: 'plans.freeTagline' },
  { key: 'basic',  price: '1.99', periodKey: 'periodMonth', nameKey: 'plans.basicName',      taglineKey: 'plans.basicTagline' },
  { key: 'pro',    price: '3.99', periodKey: 'periodMonth', highlight: true, nameKey: 'plans.standardName', taglineKey: 'plans.standardTagline' },
  { key: 'school', price: '7.99', periodKey: 'periodMonth', nameKey: 'plans.maxName',        taglineKey: 'plans.maxTagline' },
]

export default function PlansPage() {
  const { t } = useTranslation('teacher')
  const { user, updateUser, isStudent } = useAuth()
  const current = user?.plan ?? 'free'
  const role = isStudent ? 'student' : 'teacher'
  const money = useCurrency() // { cur, rates } — валюта пользователя по IP + курсы к USD

  const refetchMe = async () => {
    try { const me = await fetchMe(); if (me) updateUser?.(me) } catch { /* тихо */ }
  }

  const handleUpgrade = async (planKey) => {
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
      <div className="max-w-5xl mx-auto grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-stretch">
        {PLANS.map((p) => (
          <PlanCard key={p.key} plan={p} current={current} role={role} onUpgrade={handleUpgrade} money={money} />
        ))}
      </div>

      <p className="text-center text-xs text-slate-400 mt-6">{t('plans.footNote')}</p>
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
  const isMax = plan.key === 'school'
  const isPaid = plan.key !== 'free'
  const isCurrent = plan.key === current
  const isIncluded = (RANK[plan.key] ?? 0) < (RANK[current] ?? 0) // ниже текущего — уже входит
  const lim = LIMITS[role][plan.key]

  // Цена: у бесплатного — '0'; иначе показываем в валюте пользователя (по IP) с «≈», база — USD.
  const usd = Number(plan.price)
  const rate = money?.rates?.[money?.cur?.code]
  const localised = isPaid && money?.cur?.code && money.cur.code !== 'USD' && rate
  const priceText = plan.key === 'free'
    ? plan.price
    : localised
      ? `≈ ${formatMoney(usd * rate, money.cur.code, i18n.language)}`
      : `$${plan.price}`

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
      ]

  return (
    <div className={`relative rounded-2xl border bg-white p-5 flex flex-col ${
      plan.highlight ? 'border-teal-500 shadow-sm ring-1 ring-teal-500/10' : 'border-slate-200'
    }`}>
      {plan.highlight && (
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
        {localised && <div className="text-[11px] text-slate-400 mt-0.5">{t('plans.approxFrom', { price: plan.price })}</div>}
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
            plan.highlight ? 'bg-teal-500 text-white hover:bg-teal-600' : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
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
