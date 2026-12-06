// Туры по страницам кабинета: на каждой вкладке — от главного к продвинутому.
// Шаг: { id, sel?, optional? }. Текст шага — словарь tour.json: <роль>.<страница>.<id>.title / .text.
//   sel      — что подсветить (атрибут data-tour в разметке). Нет sel или элемент не виден —
//              шаг показывается карточкой по центру экрана: так рассказываем и о том, что спрятано
//              в окнах и вкладках, которых сейчас нет на экране.
//   optional — элемента нет (например, чеклист уже закрыт) → шаг пропускается целиком.
// Опоры: page-title / page-actions — шапка страницы (PageHeader), tabs — первый набор вкладок (Tabs),
// nav — меню слева (компьютер), menu — кнопка меню (телефон), plan, bell, profile — шапка и меню.

const NAV = [
  { id: 'nav', sel: 'nav', optional: true },
  { id: 'menu', sel: 'menu', optional: true },
]

export const TOURS = {
  teacher: {
    dashboard: [
      { id: 'welcome' },
      { id: 'quickstart', sel: 'quickstart', optional: true },
      { id: 'kpi', sel: 'kpi' },
      { id: 'create', sel: 'create' },
      ...NAV,
      { id: 'plan', sel: 'plan', optional: true },
      { id: 'profile', sel: 'profile' },
    ],
    calendar: [
      { id: 'intro', sel: 'page-title' },
      { id: 'calendar', sel: 'calendar' },
      { id: 'feed' },
    ],
    lessons: [
      { id: 'tabs', sel: 'tabs' },
      { id: 'create', sel: 'page-actions' },
      { id: 'groups' },
      { id: 'individual' },
    ],
    groupDetail: [
      { id: 'intro', sel: 'page-title' },
      { id: 'tabs', sel: 'tabs' },
      { id: 'students' },
      { id: 'lessons' },
      { id: 'settings' },
    ],
    courseDetail: [
      { id: 'intro', sel: 'page-title' },
      { id: 'lessons' },
      { id: 'money' },
    ],
    individualLessons: [
      { id: 'intro', sel: 'page-title' },
      { id: 'create', sel: 'page-actions', optional: true },
    ],
    students: [
      { id: 'add', sel: 'page-actions' },
      { id: 'invites' },
      { id: 'card' },
      { id: 'merge' },
      { id: 'weak' },
    ],
    homework: [
      { id: 'create', sel: 'page-actions' },
      { id: 'check' },
      { id: 'quiz' },
    ],
    attendance: [
      { id: 'tabs', sel: 'tabs' },
      { id: 'journal' },
      { id: 'confirm' },
      { id: 'disputes' },
      { id: 'money' },
    ],
    materials: [
      { id: 'intro', sel: 'page-title' },
      { id: 'add' },
    ],
    tests: [
      { id: 'tabs', sel: 'tabs' },
      { id: 'create' },
      { id: 'assign' },
      { id: 'targeted' },
    ],
    payments: [
      { id: 'tabs', sel: 'tabs' },
      { id: 'debts' },
      { id: 'review' },
      { id: 'invoices' },
      { id: 'details' },
    ],
    settings: [
      { id: 'tabs', sel: 'tabs' },
      { id: 'profile' },
      { id: 'payment' },
      { id: 'extra' },
    ],
    plans: [
      { id: 'intro', sel: 'page-title' },
      { id: 'manage' },
    ],
    notifications: [
      { id: 'intro', sel: 'page-title' },
      { id: 'push' },
    ],
  },

  student: {
    dashboard: [
      { id: 'welcome' },
      { id: 'kpi', sel: 'kpi' },
      ...NAV,
      { id: 'self' },
      { id: 'profile', sel: 'profile' },
    ],
    calendar: [
      { id: 'intro', sel: 'page-title' },
      { id: 'calendar', sel: 'calendar' },
      { id: 'feed' },
    ],
    study: [
      { id: 'intro', sel: 'page-title' },
      { id: 'how' },
    ],
    groups: [
      { id: 'intro', sel: 'page-title' },
      { id: 'invites' },
    ],
    homework: [
      { id: 'intro', sel: 'page-title' },
      { id: 'submit' },
      { id: 'grade' },
    ],
    attendance: [
      { id: 'tabs', sel: 'tabs' },
      { id: 'confirm' },
    ],
    materials: [
      { id: 'intro', sel: 'page-title' },
    ],
    payments: [
      { id: 'tabs', sel: 'tabs' },
      { id: 'pay' },
      { id: 'own' },
    ],
    topics: [
      { id: 'create', sel: 'page-actions' },
      { id: 'ideas', sel: 'ideas' },
      { id: 'track' },
      { id: 'goal' },
    ],
    topicDetail: [
      { id: 'intro', sel: 'page-title' },
      { id: 'tabs', sel: 'tabs' },
      { id: 'plan' },
      { id: 'cards' },
      { id: 'share' },
    ],
    tests: [
      { id: 'tabs', sel: 'tabs' },
      { id: 'create' },
      { id: 'history' },
    ],
    vocab: [
      { id: 'tabs', sel: 'tabs' },
      { id: 'add' },
      { id: 'review' },
    ],
    diary: [
      { id: 'tabs', sel: 'tabs' },
      { id: 'notes' },
      { id: 'lessons' },
      { id: 'invite' },
      { id: 'progress' },
    ],
    settings: [
      { id: 'tabs', sel: 'tabs' },
      { id: 'profile' },
      { id: 'extra' },
    ],
    plans: [
      { id: 'intro', sel: 'page-title' },
    ],
    notifications: [
      { id: 'intro', sel: 'page-title' },
      { id: 'push' },
    ],
  },
}

// Адрес → страница тура. Порядок важен: точные адреса раньше общих.
const ROUTES = [
  [/^\/dashboard\/?$/, 'dashboard'],
  [/^\/calendar\/?$/, 'calendar'],
  [/^\/lessons\/?$/, 'lessons'],
  [/^\/groups\/[^/]+$/, 'groupDetail'],
  [/^\/groups\/?$/, 'groups'],
  [/^\/individual-courses\/[^/]+$/, 'courseDetail'],
  [/^\/individual-lessons\/?$/, 'individualLessons'],
  [/^\/students\/?$/, 'students'],
  [/^\/homework\/?$/, 'homework'],
  [/^\/attendance\/?$/, 'attendance'],
  [/^\/materials\/?$/, 'materials'],
  [/^\/tests\/?$/, 'tests'],
  [/^\/payments\/?$/, 'payments'],
  [/^\/settings\/?$/, 'settings'],
  [/^\/plans\/?$/, 'plans'],
  [/^\/notifications\/?$/, 'notifications'],
  [/^\/study\/?$/, 'study'],
  [/^\/topics\/[^/]+$/, 'topicDetail'],
  [/^\/topics\/?$/, 'topics'],
  [/^\/vocab\/?$/, 'vocab'],
  [/^\/diary\/?$/, 'diary'],
]

// Тур для адреса и роли; null — у страницы тура нет.
export function tourFor(pathname, role) {
  const hit = ROUTES.find(([re]) => re.test(pathname))
  const page = hit?.[1]
  const steps = page && TOURS[role]?.[page]
  return steps ? { page, steps } : null
}
