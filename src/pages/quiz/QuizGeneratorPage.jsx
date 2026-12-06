import { useState, Fragment } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from '../../utils/toast'
import { Sparkles } from 'lucide-react'
import { generateQuiz } from '../../api/ai.api'
import { saveQuiz } from '../../api/quizzes.api'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import { PageSpinner } from '../../components/ui/Spinner'
import PageContainer from '../../components/ui/PageContainer'
import PageHeader from '../../components/ui/PageHeader'
import useAuth from '../../hooks/useAuth'
import { LANG_NAMES } from '../../i18n/countryToLang'
import QuizRunner from './QuizRunner'

export default function QuizGeneratorPage({ embedded }) {
  const navigate = useNavigate()
  const { t } = useTranslation('app')
  const { user, isTeacher } = useAuth()
  const DIFFICULTY = [
    { v: 'easy', label: t('quiz.diffEasy') },
    { v: 'medium', label: t('quiz.diffMedium') },
    { v: 'hard', label: t('quiz.diffHard') },
  ]
  const TYPES = [
    { v: 'mixed', label: t('quiz.typeMixed') },
    { v: 'single', label: t('quiz.typeSingle') },
    { v: 'multiple', label: t('quiz.typeMultiple') },
    { v: 'truefalse', label: t('quiz.typeTrueFalse') },
    { v: 'open', label: t('quiz.typeOpen') },
  ]
  const [form, setForm] = useState({ topic: '', count: 5, difficulty: 'medium', type: 'mixed', language: LANG_NAMES[user?.contentLanguage] || t('quiz.defaultLanguage') })
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [quiz, setQuiz] = useState(null)
  const [checked, setChecked] = useState(false) // текущий тест проверен
  // Ученик не может сменить тест, не пройдя текущий. Учитель собирает тест для библиотеки,
  // а не проходит его — ему перегенерировать неудачный вариант можно всегда.
  const locked = !isTeacher && !!quiz && !checked

  // Вкладкой внутри «Тестов» страница не рисует свой контейнер — его даёт TestsPage
  const Wrap = embedded ? Fragment : PageContainer

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  // Из формы и из «Новый тест» в панели под тестом — с теми же параметрами
  const generate = async () => {
    if (form.topic.trim().length < 2) { toast.error(t('quiz.specifyTopic')); return }
    if (locked) { toast(t('quiz.finishFirst')); return }
    setLoading(true)
    setQuiz(null)
    setChecked(false)
    try {
      const data = await generateQuiz({ ...form, count: Number(form.count) })
      setQuiz(data)
    } catch (err) {
      toast.error(err.response?.data?.error || t('quiz.genFail'))
    } finally {
      setLoading(false)
    }
  }
  const submit = (e) => { e.preventDefault(); generate() }

  const meta = () => ({
    topic: quiz.topic, type: quiz.type, difficulty: quiz.difficulty, language: quiz.language, questions: quiz.questions,
  })

  // Учитель: сохраняем сам тест в библиотеку (без прохождения).
  const handleSaveTest = async () => {
    setSaving(true)
    try {
      const saved = await saveQuiz(meta())
      toast.success(t('quiz.testSaved'))
      navigate(`/quizzes/${saved.id}`)
    } catch (err) {
      toast.error(err.response?.data?.error || t('quiz.saveFail'))
    } finally {
      setSaving(false)
    }
  }

  // Прохождение (после «Проверить»): сохраняем ответы+результат в «Мои тесты», остаёмся на странице.
  const saveAttempt = async (answers, score, total) => {
    setChecked(true)
    try {
      await saveQuiz({ ...meta(), answers, score, total })
      toast.success(t('quiz.savedToMy'))
    } catch (err) {
      toast.error(err.response?.data?.error || t('quiz.saveResultFail'))
    }
  }

  return (
    <Wrap>
      {!embedded && <PageHeader title={t('quiz.genTitle')} subtitle={t('quiz.genSubtitle')} />}

      {/* Что произойдёт: раньше вся подсказка была одной строкой подзаголовка */}
      <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 space-y-1.5">
        <p>{t('quiz.explainWhat')}</p>
        <p>{t('quiz.explainInput')}</p>
        <p>{isTeacher ? t('quiz.explainWhereTeacher') : t('quiz.explainWhereStudent')}</p>
      </div>

      {/* Форма */}
      <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5 mb-6">
        <Input label={t('quiz.fTopic')} placeholder={t('quiz.topicPlaceholder')}
          value={form.topic} onChange={set('topic')} />

        <div className="grid sm:grid-cols-2 gap-3 mt-3">
          <Input label={t('quiz.fCount')} type="number" min={1} max={20} value={form.count} onChange={set('count')} />
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">{t('quiz.fLanguage')}</label>
            <input value={form.language} onChange={set('language')}
              className="w-full h-11 px-3.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg outline-none hover:border-slate-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15" />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 mt-3">
          <Select label={t('quiz.fDifficulty')} value={form.difficulty} onChange={set('difficulty')} options={DIFFICULTY} />
          <Select label={t('quiz.fType')} value={form.type} onChange={set('type')} options={TYPES} />
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-5">
          <Button type="submit" loading={loading} disabled={locked}>
            <Sparkles className="w-4 h-4" /> {t('quiz.generate')}
          </Button>
          {locked && <span className="text-sm text-slate-500">{t('quiz.finishFirst')}</span>}
        </div>
      </form>

      {loading && <PageSpinner />}

      {/* Результат. Учитель — сохраняет тест в библиотеку; ученик — проходит и сохраняет результат */}
      {quiz && !loading && (
        <div>
          <h2 className="text-lg font-semibold text-slate-900 min-w-0 truncate mb-2">{quiz.topic}</h2>
          <p className="text-sm text-slate-500 mb-3">
            {t('quiz.resultHint')}
            {isTeacher && t('quiz.resultHintTeacher')}
          </p>
          <QuizRunner quiz={quiz} onCheck={saveAttempt} actions={
            <>
              <Button size="sm" variant="secondary" onClick={generate} disabled={locked} title={locked ? t('quiz.finishFirst') : undefined}>
                <Sparkles className="w-4 h-4" /> {t('quiz.newTest')}
              </Button>
              {isTeacher && (
                <Button size="sm" onClick={handleSaveTest} loading={saving}>{t('quiz.saveTest')}</Button>
              )}
            </>
          } />
        </div>
      )}
    </Wrap>
  )
}

function Select({ label, value, onChange, options }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600 mb-1.5">{label}</label>
      <select value={value} onChange={onChange}
        className="w-full h-11 px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg outline-none hover:border-slate-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15">
        {options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
      </select>
    </div>
  )
}
