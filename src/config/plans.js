// Цены и лимиты тарифов — одно место для страницы «Тарифы» и обоих лендингов.
// Лимиты — СИНХРОННО с backend src/config/planLimits.js; цены — с каталогом Paddle (zł в месяц).
export const PLAN_CURRENCY = 'PLN'

export const PLAN_PRICE = { free: 0, basic: 29, pro: 49, school: 99 }

export const PLAN_LIMITS = {
  teacher: {
    free:   { groups: 1,   students: 3,    courses: 3,   aiPerDay: 5    },
    basic:  { groups: 5,   students: 10,   courses: 10,  aiPerDay: 40   },
    pro:    { groups: 15,  students: 30,   courses: 30,  aiPerDay: 100  },
    school: { groups: 200, students: 3000, courses: 500, aiPerDay: 1000 },
  },
  student: {
    free:   { tracks: 1,   vocab: 50,    notes: 10,   aiPerDay: 5   },
    basic:  { tracks: 20,  vocab: 1000,  notes: 500,  aiPerDay: 50  },
    pro:    { tracks: 60,  vocab: 5000,  notes: 2000, aiPerDay: 120 },
    school: { tracks: 200, vocab: 10000, notes: 5000, aiPerDay: 500 },
  },
}

// Ученику хватает двух платных тарифов: «Максимальный» — про сотни учеников, это для школ
export const plansFor = (role) => (role === 'student' ? ['free', 'basic', 'pro'] : ['free', 'basic', 'pro', 'school'])

// Какой тариф подсвечен как популярный
export const popularPlan = (role) => (role === 'student' ? 'basic' : 'pro')
