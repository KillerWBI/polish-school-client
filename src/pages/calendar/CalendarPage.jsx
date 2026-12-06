import { useState, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import interactionPlugin from '@fullcalendar/interaction'
import ruLocale from '@fullcalendar/core/locales/ru'
import plLocale from '@fullcalendar/core/locales/pl'
import ukLocale from '@fullcalendar/core/locales/uk'
import { getLessons } from '../../api/lessons.api'
import { getIndividualLessons } from '../../api/individualLessons.api'
import { getMyLessons } from '../../api/myLessons.api'
import useAuth from '../../hooks/useAuth'
import { formatDate } from '../../utils/formatDate'
import { safeUrl } from '../../utils/safeUrl'
import { formatMoney } from '../../utils/money'
import Modal from '../../components/ui/Modal'
import PageContainer from '../../components/ui/PageContainer'
import PageHeader from '../../components/ui/PageHeader'
import { IconChat } from '../../components/ui/icons'

// Статические пропсы FullCalendar — на уровне модуля, чтобы их ссылки не менялись
// на каждый рендер. Иначе обёртка @fullcalendar/react видит «пропсы изменились» →
// resetOptions() → повторный datesSet → бесконечная петля запросов.
const CAL_PLUGINS = [dayGridPlugin, interactionPlugin]
const CAL_LOCALES = [ruLocale, plLocale, ukLocale] // en встроен в FullCalendar
const CAL_HEADER  = { left: 'prev,next today', center: 'title', right: 'dayGridMonth,dayGridWeek' }

// Своя отрисовка события: вторая строка — заметка к уроку (адрес, код домофона,
// что принести). Раньше её было видно только после клика по уроку, то есть
// «под рукой в календаре» она не была. Тоже на уровне модуля — см. комментарий выше.
const renderEvent = ({ event, timeText }) => {
  const { note } = event.extendedProps
  return (
    <div className="overflow-hidden leading-tight px-0.5">
      <div className="truncate">
        {timeText && <span className="opacity-75 mr-1">{timeText}</span>}
        {event.title}
      </div>
      {note && <div className="truncate opacity-80 text-[0.9em]" title={note}>{note}</div>}
    </div>
  )
}

export default function CalendarPage() {
  const { t, i18n } = useTranslation('app')
  const { isStudent } = useAuth()
  const calRef  = useRef(null)
  const lastRange = useRef('')                     // последний загруженный диапазон from|to
  const [events, setEvents]       = useState([])
  const [selected, setSelected]   = useState(null) // выбранное событие
  const [loading, setLoading]     = useState(false)

  // FullCalendar вызывает datesSet при смене месяца → загружаем уроки за период.
  // ГАРД: если диапазон тот же — выходим без запроса. Это разрывает петлю,
  // даже если datesSet пере-стреливает из-за внутренних ре-рендеров FullCalendar.
  const handleDatesSet = useCallback(async ({ startStr, endStr }) => {
    const from = startStr.slice(0, 10)
    const to   = endStr.slice(0, 10)
    const key  = `${from}|${to}`
    if (key === lastRange.current) return
    lastRange.current = key

    setLoading(true)
    try {
      // Ученик ведёт ещё и свои занятия (преподаватели вне платформы, самостоятельная
      // работа) — они такие же события календаря, как уроки с платформы.
      const [group, indiv, own] = await Promise.all([
        getLessons({ from, to }),
        getIndividualLessons({ from, to }),
        isStudent ? getMyLessons({ from, to }).catch(() => []) : Promise.resolve([]),
      ])

      // note — заметка к уроку прямо в ячейке (адрес, код домофона, «принести учебник»).
      // У уроков платформы это description, у своих занятий ученика — notes.
      const groupEvents = (group || []).map(l => ({
        id:    `g-${l.id}`,
        title: l.topic || l.Group?.name || t('calendar.lessonFallback'),
        start: `${l.date}T${l.time}:00`,
        backgroundColor: '#1E9391',
        borderColor: '#1E9391',
        extendedProps: { type: 'group', lesson: l, note: l.description },
      }))

      const indivEvents = (indiv || []).map(l => ({
        id:    `i-${l.id}`,
        title: l.topic || l.student?.name || t('calendar.indFallback'),
        start: `${l.date}T${l.time}:00`,
        backgroundColor: '#BE185D',
        borderColor: '#BE185D',
        extendedProps: { type: 'individual', lesson: l, note: l.description },
      }))

      // Время у своих занятий не обязательно — без него ставим событие на весь день
      const ownEvents = (own || []).map(l => ({
        id:    `o-${l.id}`,
        title: l.topic || l.subject,
        start: l.time ? `${l.date}T${l.time}:00` : l.date,
        allDay: !l.time,
        backgroundColor: '#0D9488',
        borderColor: '#0D9488',
        extendedProps: { type: 'own', lesson: l, note: l.notes },
      }))

      setEvents([...groupEvents, ...indivEvents, ...ownEvents])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [t, isStudent])

  const handleEventClick = ({ event }) => setSelected(event.extendedProps)

  return (
    <PageContainer>
      <PageHeader
        title={t('calendar.title')}
        subtitle={t('calendar.subtitle')}
        actions={loading && (
          <div className="w-5 h-5 rounded-full border-2 border-slate-200 border-t-teal-500 animate-spin" />
        )}
      />

      {/* Легенда */}
      <div className="flex items-center gap-5 mb-5 text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-teal-500 inline-block" />
          {t('calendar.legendGroup')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-pink-700 inline-block" />
          {t('calendar.legendIndiv')}
        </span>
        {isStudent && (
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-teal-600 inline-block" />
            {t('calendar.legendOwn')}
          </span>
        )}
      </div>

      {/* Календарь */}
      <div data-tour="calendar" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <FullCalendar
          ref={calRef}
          plugins={CAL_PLUGINS}
          initialView="dayGridMonth"
          locales={CAL_LOCALES}
          locale={i18n.language}
          firstDay={1}
          headerToolbar={CAL_HEADER}
          buttonText={{ today: t('calendar.today'), month: t('calendar.month'), week: t('calendar.week') }}
          events={events}
          datesSet={handleDatesSet}
          eventClick={handleEventClick}
          eventContent={renderEvent}
          height="auto"
          dayMaxEvents={3}
        />
      </div>

      {/* Модалка деталей урока */}
      <Modal open={!!selected} onClose={() => setSelected(null)} maxWidth="max-w-sm">
        {selected && <LessonDetail props={selected} onClose={() => setSelected(null)} />}
      </Modal>
    </PageContainer>
  )
}

function LessonDetail({ props: { type, lesson }, onClose }) {
  const { t, i18n } = useTranslation('app')
  const lang = i18n.language
  // Своё занятие ученик заводит сам и цену ставит сам — значит в своей валюте.
  // У уроков платформы цена принадлежит преподавателю, но здесь она не показывается.
  const { user } = useAuth()
  const currency = user?.currency
  // Ссылки вводит учитель вручную — пропускаем только http/https, иначе кнопка не рисуется
  const linkUrl = safeUrl(lesson.lessonLink || lesson.Group?.lessonLink)
  const chatUrl = safeUrl(lesson.Group?.chatLink)

  return (
    <div className="p-6">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <span className={`inline-flex text-xs px-2 py-0.5 rounded-full mb-2 ${
            type === 'group'
              ? 'bg-teal-100 text-teal-600'
              : type === 'own'
                ? 'bg-teal-100 text-teal-700'
                : 'bg-pink-100 text-pink-700'
          }`}>
            {type === 'group' ? lesson.Group?.name
              : type === 'own' ? lesson.subject
              : t('calendar.indFallback')}
          </span>
          <h3 className="text-lg font-semibold text-slate-900">
            {lesson.topic || t('calendar.noTopic')}
          </h3>
        </div>
        <button onClick={onClose} className="text-slate-500 hover:text-slate-900 cursor-pointer">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
        </button>
      </div>

      <div className="space-y-2 text-sm mb-5">
        <Row label={t('calendar.rowDate')}  value={formatDate(lesson.date)} />
        <Row label={t('calendar.rowTime')} value={lesson.time} />
        {type === 'individual' && lesson.student &&
          <Row label={t('calendar.rowStudent')} value={lesson.student.name} />
        }
        {/* Своё занятие: кто ведёт, сколько длится и оплачено ли — всё, что ученик о нём знает */}
        {type === 'own' && (
          <>
            {(lesson.studentTeacher?.name || lesson.teacherLabel) &&
              <Row label={t('calendar.rowTeacher')} value={lesson.studentTeacher?.name || lesson.teacherLabel} />
            }
            {lesson.durationMin && <Row label={t('calendar.rowDuration')} value={`${lesson.durationMin} ${t('calendar.minShort')}`} />}
            {Number(lesson.pricePerLesson) > 0 && (
              <Row label={t('calendar.rowPrice')}
                value={`${formatMoney(Number(lesson.pricePerLesson) || 0, currency, lang)} · ${lesson.isPaid ? t('calendar.paid') : t('calendar.notPaid')}`} />
            )}
            {lesson.notes && <Row label={t('calendar.rowNotes')} value={lesson.notes} />}
          </>
        )}
        {lesson.description &&
          <Row label={t('calendar.rowDesc')} value={lesson.description} />
        }
      </div>

      {/* Своё занятие правится в дневнике — там же оплата, удаление и повтор */}
      {type === 'own' && (
        <Link to="/diary?tab=lessons"
          className="flex items-center justify-center gap-2 w-full h-10 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-100 transition-colors">
          {t('calendar.openInDiary')}
        </Link>
      )}

      {linkUrl && (
        <a
          href={linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full h-10 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-sm font-medium transition-colors"
        >
          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" strokeLinecap="round"/>
          </svg>
          {t('calendar.goToLesson')}
        </a>
      )}

      {chatUrl && (
        <a
          href={chatUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full h-10 mt-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-100 transition-colors"
        >
          <IconChat size={15} />
          {t('calendar.chatGroup')}
        </a>
      )}
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex gap-2">
      <span className="text-slate-500 shrink-0 w-20">{label}</span>
      <span className="text-slate-700">{value}</span>
    </div>
  )
}
