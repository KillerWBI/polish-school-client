import client, { AI_TIMEOUT } from './client'

// Самостоятельные темы ученика с адаптивными AI-тестами.
export const getTopics = async (signal) => {
  const { data } = await client.get('/topics', { signal })
  return data.data
}

// Тема с роадмапом + история попыток
export const getTopic = async (id, signal) => {
  const { data } = await client.get(`/topics/${id}`, { signal })
  return data.data // { topic, attempts }
}

// Создание трека — план от ИИ + подбор и проверка источников: 13–20 с, а на уснувшем сервере дольше.
// Общий таймаут клиента 15 с обрывал запрос, хотя сервер трек дорабатывал и сохранял («нет связи»,
// а при перезаходе трек есть). quiet — без тоста «нет связи»: обрыв страница обрабатывает сама.
export const createTopic = async (payload) => {
  const { data } = await client.post('/topics', payload, { timeout: 120000, quiet: true })
  return data.data
}

export const deleteTopic = async (id) => {
  const { data } = await client.delete(`/topics/${id}`)
  return data.data
}

// Поделиться треком с учителем (или отозвать доступ) → { id, sharedWithTeacher }
export const shareTopic = async (id, shared) => {
  const { data } = await client.patch(`/topics/${id}/share`, { shared })
  return data.data
}

// Сгенерировать следующую практику по шагу (type: 'single' тест | 'open' открытый ответ)
export const nextTopicQuiz = async (id, stepId, type = 'single') => {
  const { data } = await client.post(`/topics/${id}/next`, { stepId, type }, { timeout: AI_TIMEOUT })
  return data.data // { topic, stepId, type, difficulty, questions }
}

// Оценить открытые ответы (ИИ) → { results:[{score,feedback}], avg, score, total, topic }
export const gradeOpenAnswers = async (id, payload) => {
  const { data } = await client.post(`/topics/${id}/grade-open`, payload, { timeout: AI_TIMEOUT })
  return data.data
}

// Сохранённые источники трека (опц. по шагу)
export const getSources = async (id, stepId, signal) => {
  const { data } = await client.get(`/topics/${id}/sources`, { params: stepId ? { stepId } : {}, signal })
  return data.data
}

// Подобрать источники к шагу (ИИ + проверка) → сохранить и вернуть НОВЫЕ.
// loose=true — добавить «менее проверенные» по запросу.
export const suggestSources = async (id, stepId, loose = false) => {
  const { data } = await client.post(`/topics/${id}/sources`, { stepId, ...(loose ? { loose: true } : {}) }, { timeout: AI_TIMEOUT })
  return data.data // [{ id, type, title, author?, url, verified }]
}

// Теория подтемы: сохранённая (или null — ещё не писалась) / написать ИИ один раз и сохранить
export const getTheory = async (id, stepId, signal) => {
  const { data } = await client.get(`/topics/${id}/theory/${stepId}`, { signal })
  return data.data // { summary, sections: [{ title, text, points }], examples: [{ task, solution }], mistakes } | null
}

export const createTheory = async (id, stepId) => {
  const { data } = await client.post(`/topics/${id}/theory`, { stepId }, { timeout: AI_TIMEOUT })
  return data.data
}

// Источники сразу ко всем подтемам модуля (один вызов ИИ) — каждый сохранён под своим stepId
export const suggestModuleSources = async (id, moduleId) => {
  const { data } = await client.post(`/topics/${id}/sources/module`, { moduleId }, { timeout: AI_TIMEOUT })
  return data.data // [{ id, stepId, type, title, author?, url, verified }]
}

export const deleteSource = async (id, sourceId) => {
  const { data } = await client.delete(`/topics/${id}/sources/${sourceId}`)
  return data.data
}

// Импорт карточек из вставленного текста
export const importCardsFromText = async (id, payload) => {
  const { data } = await client.post(`/topics/${id}/cards/from-text`, payload, { timeout: AI_TIMEOUT })
  return data.data
}

// Записать результат практики → сервер пересчитывает % обладания
export const submitTopicAttempt = async (id, payload) => {
  const { data } = await client.post(`/topics/${id}/attempt`, payload)
  return data.data // обновлённая тема
}

// ── Глобальная цель: цель → темы (треки) → модули → подтемы ──

// Набросок цели от ИИ (ничего не сохраняет) → { goal, themes:[{title,summary,subtopics}], assessment, maxThemes }
export const goalOutline = async (payload) => {
  const { data } = await client.post('/topics/goals/outline', payload, { timeout: AI_TIMEOUT })
  return data.data
}

// Создать цель из выбранных тем — без ИИ, мгновенно
export const createGoal = async (payload) => {
  const { data } = await client.post('/topics/goals', payload)
  return data.data
}

// Подробный план одной темы цели (1 запрос ИИ). Уже развёрнутая тема возвращается как есть.
export const expandTopic = async (id) => {
  const { data } = await client.post(`/topics/${id}/expand`, {}, { timeout: AI_TIMEOUT, quiet: true })
  return data.data
}
