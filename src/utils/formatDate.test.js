import { describe, test, expect, beforeAll, afterAll } from 'vitest'
import i18n from '../i18n'
import { formatDate, formatDayName, dayLabel, formatMonth } from './formatDate'

// Даты на языке интерфейса (раньше месяцы были зашиты по-русски)
describe('formatDate — язык интерфейса', () => {
  let prev
  beforeAll(() => { prev = i18n.language })
  afterAll(() => i18n.changeLanguage(prev))

  test('польский: месяц по-польски', async () => {
    await i18n.changeLanguage('pl')
    expect(formatDate('2026-12-01')).toBe('1 grudnia 2026')
  })

  test('английский', async () => {
    await i18n.changeLanguage('en')
    expect(formatDate('2026-12-01')).toBe('December 1, 2026')
  })

  test('полная ISO-строка даёт ту же дату, а не NaN', async () => {
    await i18n.changeLanguage('en')
    expect(formatDate('2026-12-01T00:00:00.000Z')).toBe('December 1, 2026')
  })

  test('день недели и индекс дня (0 = воскресенье)', async () => {
    await i18n.changeLanguage('ru')
    expect(formatDayName('2026-11-24')).toBe('Вт')
    expect(dayLabel(1)).toBe('Пн')
    expect(dayLabel(0)).toBe('Вс')
  })

  test('месяц с заглавной и пустое значение', async () => {
    await i18n.changeLanguage('pl')
    expect(formatMonth('2026-05')).toMatch(/^Maj 2026$/)
    expect(formatDate('')).toBe('')
  })
})
