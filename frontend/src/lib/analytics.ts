declare global {
  interface Window {
    ym?: (id: number, method: string, goalOrOptions: string | Record<string, unknown>, params?: Record<string, unknown>) => void
  }
}

const YM_ID = Number(import.meta.env.VITE_YM_ID ?? 0)

if (YM_ID && typeof window !== 'undefined') {
  window.ym = window.ym ?? function (...args: unknown[]) {
    ((window.ym as any).a = (window.ym as any).a || []).push(args)
  }
  ;(window.ym as any).l = Date.now()

  const script = document.createElement('script')
  script.async = true
  script.src = 'https://mc.yandex.ru/metrika/tag.js'
  document.head.appendChild(script)

  window.ym(YM_ID, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false })
}

export function reachGoal(goal: string, params?: Record<string, unknown>) {
  if (YM_ID && typeof window.ym === 'function') {
    window.ym(YM_ID, 'reachGoal', goal, params)
  }
}
