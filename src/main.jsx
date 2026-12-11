import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './store/authStore.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { initSentry } from './utils/sentry.js'
import { queryClient } from './queryClient.js'
import i18n, { i18nReady } from './i18n'
import { runGeoDetect } from './i18n/detectLocale.js'
import { captureSignupSource } from './utils/signupSource.js'

// Sentry грузится динамически только при наличии DSN (экономит ~50KB бандла в dev и без DSN).
initSentry(import.meta.env.VITE_SENTRY_DSN)

// Откуда пришёл посетитель (?ref=, utm_source, сайт-реферер) — уйдёт с регистрацией.
captureSignupSource()

// Гео-определение языка по IP (один раз, если пользователь не выбрал язык вручную).
runGeoDetect(i18n)

// PWA: регистрируем service worker только в проде (в dev он ломал бы Vite HMR).
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    })
  } else {
    // dev — снимаем возможный старый SW, чтобы не мешал разработке
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister()))
  }
}

// Словари грузятся отдельными чанками — рендерим, когда пришёл язык посетителя.
// catch: даже при сбое сети показываем приложение (с ключами), а не белый экран.
i18nReady.catch(() => {}).then(() => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <App />
          <Toaster
            theme="light"
            position="top-right"
            richColors
            closeButton
          />
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>
))
