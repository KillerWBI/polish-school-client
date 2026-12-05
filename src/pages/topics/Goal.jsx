import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Compass, Check, ChevronDown, ChevronRight, Loader2, Sparkles, GraduationCap, Wrench, Hammer, AlertTriangle, Flag, Trash2 } from 'lucide-react'
import { toast } from '../../utils/toast'
import { goalOutline, createGoal, expandTopic, deleteTopic } from '../../api/topics.api'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import PageContainer from '../../components/ui/PageContainer'

// Глобальная цель («Механика»): цель → темы (отдельные треки) → модули → подтемы.
// Мастер: цель + уровень → набросок от ИИ → ученик отмечает темы → цель создаётся без ИИ,
// подробные планы тем ИИ составляет по одной (страница цели или первое открытие темы).

const LEVELS = ['school', 'university', 'practitioner']

const masteryColor = (m) => m >= 70 ? 'bg-emerald-500' : m >= 40 ? 'bg-teal-500' : 'bg-amber-500'
const masteryText  = (m) => m >= 70 ? 'text-emerald-600' : m >= 40 ? 'text-teal-600' : 'text-amber-600'

/* ── Мастер создания цели ── */
export function GoalWizard({ onClose }) {
  const { t } = useTranslation('student')
  const navigate = useNavigate()
  const [title, setTitle]     = useState('')
  const [subject, setSubject] = useState('')
  const [level, setLevel]     = useState('university')
  const [busy, setBusy]       = useState(false)
  const [outline, setOutline] = useState(null) // { goal, themes, assessment, maxThemes }
  const [picked, setPicked]   = useState([])   // индексы выбранных тем
  const [open, setOpen]       = useState(null) // раскрытая тема (подтемы)

  const runOutline = async () => {
    if (title.trim().length < 2) { toast.error(t('goals.enterGoal')); return }
    setBusy(true)
    try {
      const o = await goalOutline({ title: title.trim(), subject: subject.trim() || null, level })
      setOutline(o)
      setPicked(o.themes.map((_, i) => i).slice(0, o.maxThemes))
    } catch (e) {
      toast.error(e.response?.data?.error || t('common:error'))
    } finally { setBusy(false) }
  }

  const toggle = (i) => setPicked((p) => {
    if (p.includes(i)) return p.filter((x) => x !== i)
    if (p.length >= outline.maxThemes) { toast(t('goals.maxThemes', { count: outline.maxThemes })); return p }
    return [...p, i].sort((a, b) => a - b)
  })

  const submit = async () => {
    if (!picked.length) { toast.error(t('goals.pickOne')); return }
    setBusy(true)
    try {
      const goal = await createGoal({
        title: title.trim(), subject: subject.trim() || null, level,
        goal: outline.goal, assessment: outline.assessment,
        themes: picked.map((i) => outline.themes[i]),
      })
      toast.success(t('goals.created'))
      navigate(`/topics/${goal.id}`)
    } catch (e) {
      toast.error(e.response?.data?.error || t('common:error'))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={busy ? () => {} : onClose} maxWidth={outline ? 'max-w-2xl' : 'max-w-md'}>
      <div className="p-6">
        <h3 className="text-base font-semibold text-slate-900 mb-1 flex items-center gap-2">
          <Compass className="w-5 h-5 text-teal-600" /> {t('goals.newGoal')}
        </h3>

        {!outline ? (
          <>
            <p className="text-xs text-slate-500 mb-4">{t('goals.newGoalSub')}</p>
            <div className="space-y-3">
              <Input label={t('goals.goalLabel')} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('goals.goalPh')} />
              <Input label={t('topics.subjectLabel')} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t('topics.subjectPh')} />
              <div>
                <div className="text-sm font-medium text-slate-700 mb-1.5">{t('goals.levelLabel')}</div>
                <div className="grid grid-cols-3 gap-2">
                  {LEVELS.map((l) => (
                    <button key={l} type="button" onClick={() => setLevel(l)}
                      className={`rounded-xl border px-2 py-2 text-xs text-left transition-colors ${level === l ? 'border-teal-500 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
                      <div className="font-medium">{t(`goals.level.${l}`)}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{t(`goals.levelHint.${l}`)}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <Button variant="secondary" className="flex-1" onClick={onClose} disabled={busy}>{t('common:cancel')}</Button>
              <Button className="flex-1" onClick={runOutline} disabled={busy}>
                {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('goals.thinking')}</> : <><Sparkles className="w-4 h-4" /> {t('goals.breakDown')}</>}
              </Button>
            </div>
          </>
        ) : (
          <>
            {outline.goal && <p className="text-sm text-slate-600 mb-3">{outline.goal}</p>}
            <div className="text-xs text-slate-500 mb-2">
              {t('goals.pickThemes', { picked: picked.length, max: outline.maxThemes })}
            </div>
            <div className="space-y-1.5 max-h-[45vh] overflow-y-auto pr-1">
              {outline.themes.map((th, i) => (
                <div key={i} className={`rounded-xl border ${picked.includes(i) ? 'border-teal-300 bg-teal-50/40' : 'border-slate-200'}`}>
                  <div className="flex items-start gap-2 p-2.5">
                    <button onClick={() => toggle(i)}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${picked.includes(i) ? 'bg-teal-500 border-teal-500 text-white' : 'border-slate-300'}`}>
                      {picked.includes(i) && <Check className="w-3.5 h-3.5" />}
                    </button>
                    <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(open === i ? null : i)}>
                      <div className="text-sm font-medium text-slate-900 flex items-center gap-1">
                        {i + 1}. {th.title}
                        {open === i ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                      </div>
                      {th.summary && <div className="text-xs text-slate-500">{th.summary}</div>}
                    </button>
                    <span className="text-[11px] text-slate-400 shrink-0">{th.subtopics.length} {t('goals.subtopics', { count: th.subtopics.length })}</span>
                  </div>
                  {open === i && (
                    <ul className="px-10 pb-2.5 text-xs text-slate-600 list-disc space-y-0.5">
                      {th.subtopics.map((s, k) => <li key={k}>{s}</li>)}
                    </ul>
                  )}
                </div>
              ))}
            </div>
            {outline.assessment?.summary && (
              <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
                <span className="font-medium text-slate-800">{t('goals.outcome')}:</span> {outline.assessment.summary}
              </div>
            )}
            <p className="text-[11px] text-slate-400 mt-2">{t('goals.costHint')}</p>
            <div className="flex gap-3 mt-4">
              <Button variant="secondary" className="flex-1" onClick={() => setOutline(null)} disabled={busy}>{t('goals.back')}</Button>
              <Button className="flex-1" onClick={submit} disabled={busy || !picked.length}>
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} {t('goals.createGoal')}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}

/* ── Страница цели: прогресс, текущий уровень, темы, итоговая оценка ── */
export function GoalView({ data, reload }) {
  const { t } = useTranslation('student')
  const navigate = useNavigate()
  const { topic, themes = [], progress = {} } = data
  const a = topic.assessment || {}
  const m = Math.round(progress.mastery || 0)
  const pending = themes.filter((th) => th.pendingExpand)
  const [building, setBuilding] = useState(null) // { done, total } — пока ИИ составляет планы тем
  const [confirmDel, setConfirmDel] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const stopRef = useRef(false)
  useEffect(() => () => { stopRef.current = true }, [])

  // Планы тем — по одной: прогресс виден, а исчерпанный лимит ИИ не теряет готовые
  const buildAll = async () => {
    stopRef.current = false
    setBuilding({ done: 0, total: pending.length })
    for (let i = 0; i < pending.length; i++) {
      if (stopRef.current) break
      try {
        await expandTopic(pending[i].id)
        setBuilding({ done: i + 1, total: pending.length })
      } catch (e) {
        toast.error(e.response?.data?.error || t('goals.buildFailed'))
        break // лимит ИИ или сбой — остальные дособерутся позже (кнопкой или при открытии темы)
      }
    }
    setBuilding(null)
    reload()
  }

  const doDelete = async () => {
    setDeleting(true)
    try { await deleteTopic(topic.id); navigate('/topics') }
    catch (e) { toast.error(e.response?.data?.error || t('common:error')); setDeleting(false) }
  }

  const milestones = Array.isArray(a.milestones) ? a.milestones : []

  return (
    <PageContainer>
      <button onClick={() => navigate('/topics')} className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 transition-colors">
        <ArrowLeft className="w-4 h-4" /> {t('detail.backToTracks')}
      </button>

      <div className="flex items-start gap-3 mt-4 mb-1">
        <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shrink-0">
          <Compass className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] uppercase tracking-wide text-indigo-500 font-semibold">{t('goals.badge')} · {t(`goals.level.${topic.level || 'university'}`)}</div>
          <h1 className="text-2xl font-semibold text-slate-900">{topic.title}</h1>
          {topic.goal && <p className="text-sm text-slate-500">{topic.goal}</p>}
        </div>
        <div className={`text-2xl font-bold shrink-0 tabular-nums ${masteryText(m)}`}>{m}%</div>
        <button onClick={() => setConfirmDel(true)} className="text-slate-300 hover:text-red-500 transition-colors p-2" title={t('common:delete')}>
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-2">
        <div className={`h-full rounded-full transition-all ${masteryColor(m)}`} style={{ width: `${m}%` }} />
      </div>
      <p className="text-xs text-slate-500 mb-5">
        {t('goals.progressLine', { done: progress.themesDone || 0, total: themes.length, steps: progress.totalSteps || 0 })}
      </p>

      {/* Где ученик сейчас — по отметкам оценки */}
      {milestones.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-5">
          <div className="text-sm font-semibold text-slate-900 mb-1 flex items-center gap-1.5"><Flag className="w-4 h-4 text-indigo-500" /> {t('goals.yourLevel')}</div>
          <p className="text-sm text-slate-600 mb-3">{progress.current?.label || t('goals.levelStart')}</p>
          <ol className="space-y-1.5">
            {milestones.map((ms) => {
              const reached = m >= ms.at
              return (
                <li key={ms.at} className="flex items-start gap-2 text-xs">
                  <span className={`mt-0.5 w-9 shrink-0 text-right tabular-nums font-semibold ${reached ? 'text-emerald-600' : 'text-slate-400'}`}>{ms.at}%</span>
                  <span className={`mt-1 w-2 h-2 rounded-full shrink-0 ${reached ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                  <span className={reached ? 'text-slate-800' : 'text-slate-500'}>{ms.label}</span>
                </li>
              )
            })}
          </ol>
        </div>
      )}

      <div className="grid lg:grid-cols-[1fr_380px] gap-6 items-start">
        {/* Темы цели */}
        <div>
          <div className="flex items-center justify-between mb-3 gap-3">
            <h2 className="text-sm font-semibold text-slate-900">{t('goals.themes')} · {themes.length}</h2>
            {pending.length > 0 && (
              <Button size="sm" onClick={buildAll} disabled={!!building}>
                {building
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> {building.done}/{building.total}</>
                  : <><Sparkles className="w-4 h-4" /> {t('goals.buildPlans', { count: pending.length })}</>}
              </Button>
            )}
          </div>
          {pending.length > 0 && !building && <p className="text-xs text-slate-400 -mt-1 mb-3">{t('goals.buildHint')}</p>}
          <div className="space-y-2.5">
            {themes.map((th, i) => {
              const tm = Math.round(th.masteryPercent || 0)
              return (
                <button key={th.id} onClick={() => navigate(`/topics/${th.id}`)}
                  className="w-full text-left rounded-2xl border border-slate-200 bg-white p-3.5 hover:border-slate-300 transition-colors group">
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-lg bg-slate-100 text-xs font-semibold text-slate-500 flex items-center justify-center shrink-0">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-slate-900 group-hover:text-teal-600 transition-colors">{th.title}</div>
                      {th.summary && <div className="text-xs text-slate-500 mt-0.5">{th.summary}</div>}
                      <div className="text-[11px] text-slate-400 mt-1">
                        {th.pendingExpand ? t('goals.draftPlan') : `${th.steps} ${t('topics.steps', { count: th.steps })}`}
                        {th.attempts ? ` · ${th.attempts} ${t('topics.practices', { count: th.attempts })}` : ''}
                      </div>
                    </div>
                    <div className={`text-sm font-bold tabular-nums ${masteryText(tm)}`}>{tm}%</div>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${masteryColor(tm)}`} style={{ width: `${tm}%` }} />
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Что даст цель */}
        <Assessment a={a} />
      </div>

      <ConfirmDialog open={confirmDel} onClose={() => setConfirmDel(false)} onConfirm={doDelete}
        title={t('goals.deleteTitle')} message={t('goals.deleteMsg', { title: topic.title, count: themes.length })}
        confirmLabel={t('common:delete')} busy={deleting} />
    </PageContainer>
  )
}

function Assessment({ a }) {
  const { t } = useTranslation('student')
  const has = a.summary || a.knowledge || a.skill || a.canDo?.length || a.practice?.length
  if (!has) return null
  return (
    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-4 lg:sticky lg:top-4">
      <div>
        <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5"><GraduationCap className="w-4 h-4 text-indigo-500" /> {t('goals.outcome')}</div>
        {a.summary && <p className="text-sm text-slate-700 mt-1">{a.summary}</p>}
      </div>
      {(a.knowledge || a.skill) && (
        <div className="grid gap-2">
          {a.knowledge && <Row label={t('goals.knowledge')} text={a.knowledge} />}
          {a.skill && <Row label={t('goals.skill')} text={a.skill} />}
        </div>
      )}
      <List title={t('goals.canDo')} items={a.canDo} icon={<Check className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" />} />
      {a.practice?.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-slate-800 mb-1.5 flex items-center gap-1.5"><Hammer className="w-3.5 h-3.5 text-amber-500" /> {t('goals.practice')}</div>
          <ul className="space-y-2">
            {a.practice.map((p, i) => (
              <li key={i} className="text-xs bg-white rounded-lg border border-slate-200 p-2">
                <div className="font-medium text-slate-800">{p.title}</div>
                {p.description && <div className="text-slate-500 mt-0.5">{p.description}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <List title={t('goals.notCovered')} items={a.notCovered} icon={<AlertTriangle className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />} />
    </div>
  )
}

const Row = ({ label, text }) => (
  <div className="text-xs bg-white rounded-lg border border-slate-200 p-2">
    <div className="font-semibold text-slate-800 flex items-center gap-1"><Wrench className="w-3 h-3 text-slate-400" /> {label}</div>
    <div className="text-slate-600 mt-0.5">{text}</div>
  </div>
)

function List({ title, items, icon }) {
  if (!items?.length) return null
  return (
    <div>
      <div className="text-xs font-semibold text-slate-800 mb-1.5">{title}</div>
      <ul className="space-y-1">
        {items.map((x, i) => <li key={i} className="text-xs text-slate-600 flex items-start gap-1.5">{icon}<span>{x}</span></li>)}
      </ul>
    </div>
  )
}

/* ── Тема цели открыта впервые: ИИ составляет подробный план, потом страница трека ── */
export function ExpandingTopic({ topic, onDone, onDraft }) {
  const { t } = useTranslation('student')
  const navigate = useNavigate()
  const [error, setError] = useState(null)
  const started = useRef(false)

  const run = async () => {
    setError(null)
    try { await expandTopic(topic.id); onDone() }
    catch (e) { setError(e.response?.data?.error || t('goals.buildFailed')) }
  }
  useEffect(() => {
    if (started.current) return // StrictMode вызывает эффект дважды — второй запрос ИИ ни к чему
    started.current = true
    run()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <PageContainer>
      <button onClick={() => navigate(topic.parentId ? `/topics/${topic.parentId}` : '/topics')}
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 transition-colors">
        <ArrowLeft className="w-4 h-4" /> {t('goals.backToGoal')}
      </button>
      <div className="mt-10 max-w-md mx-auto text-center">
        {error ? (
          <>
            <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-3" />
            <p className="text-sm text-slate-600 mb-4">{error}</p>
            <div className="flex gap-3 justify-center">
              <Button variant="secondary" onClick={onDraft}>{t('goals.useDraft')}</Button>
              <Button onClick={run}>{t('goals.retry')}</Button>
            </div>
          </>
        ) : (
          <>
            <Loader2 className="w-8 h-8 text-teal-500 animate-spin mx-auto mb-3" />
            <div className="font-medium text-slate-900">{topic.title}</div>
            <p className="text-sm text-slate-500 mt-1">{t('goals.building')}</p>
          </>
        )}
      </div>
    </PageContainer>
  )
}
