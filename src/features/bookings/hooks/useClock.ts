import { useEffect, useState } from 'react'
import type { Clock } from '@/lib/types'

const MINUTE_MS = 60_000

function snapshot(): Clock {
  const now = new Date()
  return { now: () => new Date(now) }
}

/**
 * A `Clock` that stays in sync with real time: it is replaced at every minute boundary
 * and when the tab becomes visible again, so components re-render and re-evaluate "past" rules.
 */
export function useClock(): Clock {
  const [clock, setClock] = useState(snapshot)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>

    function tick() {
      setClock(snapshot())
      timer = setTimeout(tick, MINUTE_MS - (Date.now() % MINUTE_MS))
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'hidden') return
      clearTimeout(timer)
      tick()
    }

    timer = setTimeout(tick, MINUTE_MS - (Date.now() % MINUTE_MS))
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  return clock
}
