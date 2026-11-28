import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import useApiQuery from '../../hooks/useApiQuery'
import { getSession, reviewItem, getWeakSpots } from '../../api/study.api'
import CardReview from '../topics/CardReview'
import Button from '../../components/ui/Button'
import { SkeletonList } from '../../components/ui/Skeleton'
import EmptyState from '../../components/ui/EmptyState'
import { IconSuccess, IconLayers } from '../../components/ui/icons'
import PageContainer from '../../components/ui/PageContainer'
import PageHeader from '../../components/ui/PageHeader'
import Tooltip from '../../components/ui/Tooltip'
import { Layers, BookMarked, AlertTriangle, ChevronRight } from 'lucide-react'
import { langName } from '../../constants/isoLanguages'

const weakColor = (m) => m >= 40 ? 'text-teal-600' : 'text-amber-600'

// Ежедневная 5-мин сессия: карточки со всех треков + словарь, которым пора на повторение.
export default function DailySessionPage() {
  const { t } = useTranslation('student')
  const navigate = useNavigate()
  const { data, loading, reload } = useApiQuery(['study-session'], getSession)
  const { data: weak } = useApiQuery(['weak-spots'], getWeakSpots)
  const [started, setStarted] = useState(false)

  // Подпись карточки: трек — его название; слово — «Словарь · язык · пример», чтобы было видно, что повторяется
  const items = (data?.data || []).map((i) => ({
    ...i,
    context: i.kind === 'vocab'
      ? [t('study.vocabLabel'), i.language && langName(i.language), i.context].filter(Boolean).join(' · ')
      : i.context || t('study.trackLabel'),
  }))
  const meta  = data?.meta || { cards: 0, vocab: 0, total: 0 }

  if (loading) return <PageContainer width="form"><SkeletonList /></PageContainer>

  return (
    <PageContainer width="form">
      <PageHeader title={t('study.title')} subtitle={t('study.subtitle')} />

      {!items.length ? (
        <EmptyState icon={IconSuccess} title={t('study.emptyTitle')}
          text={t('study.emptyText')} />
      ) : !started ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center max-w-xl mx-auto">
          <IconLayers size={36} className="mx-auto mb-3 text-teal-600" />
          <div className="text-lg font-semibold text-slate-900 mb-1">{t('study.toReview', { count: meta.total })}</div>
          <div className="flex items-center justify-center gap-4 text-sm text-slate-500 mb-5">
            <span className="inline-flex items-center gap-1.5"><Layers className="w-4 h-4" /> {t('study.tracksCount', { count: meta.cards })}</span>
            <span className="inline-flex items-center gap-1.5"><BookMarked className="w-4 h-4" /> {t('study.vocabCount', { count: meta.vocab })}</span>
          </div>
          <Tooltip text={t('study.tipStart')} side="top">
            <Button onClick={() => setStarted(true)}>{t('study.start')}</Button>
          </Tooltip>
        </div>
      ) : (
        <CardReview
          cards={items}
          onReview={(card, correct) => reviewItem(card.kind, card.id, correct)}
          onDone={() => { setStarted(false); reload() }}
          hint={t('study.cardHint')}
        />
      )}

      {/* Слабые места — практикованные шаги с низким обладанием */}
      {!started && weak?.length > 0 && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-500" /> {t('study.weakTitle')}
          </h2>
          <p className="text-xs text-slate-500 mb-3">{t('study.weakSub')}</p>
          <div className="space-y-2">
            {weak.map((w) => (
              <button key={`${w.topicId}-${w.stepId}`} onClick={() => navigate(`/topics/${w.topicId}`)}
                className="w-full text-left rounded-xl border border-slate-200 bg-white p-3 hover:border-amber-300 transition-colors flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-slate-900 truncate">{w.stepTitle}</div>
                  <div className="text-xs text-slate-400 mt-0.5 truncate">{w.topicTitle} · {w.attempts} {t('topics.practices', { count: w.attempts })}</div>
                </div>
                <span className={`text-sm font-semibold shrink-0 tabular-nums ${weakColor(w.mastery)}`}>{w.mastery}%</span>
                <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}
    </PageContainer>
  )
}
