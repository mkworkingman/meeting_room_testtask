import { useCallback, useState, useSyncExternalStore } from 'react'
import { formatDate, parseDate } from '@/lib/time'

const PARAM = 'date'

// pushState and replaceState fire no event, so own writes notify subscribers themselves.
const listeners = new Set<() => void>()

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  window.addEventListener('popstate', onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('popstate', onChange)
  }
}

const getSearch = () => window.location.search
const getServerSearch = () => ''

/** The valid `date` param, or null when it is missing or not a real `YYYY-MM-DD` date. */
function readDate(search: string): string | null {
  const value = new URLSearchParams(search).get(PARAM)
  return value !== null && parseDate(value) !== null ? value : null
}

/**
 * The selected day, kept in the URL as `?date=YYYY-MM-DD`.
 * Missing or invalid values mean today. Changing the date adds a history entry,
 * so browser back and forward move between days.
 */
export function useUrlDate(): [string, (date: string) => void] {
  const search = useSyncExternalStore(subscribe, getSearch, getServerSearch)
  // Today is fixed at mount, like the rest of the page, so render stays pure.
  const [today] = useState(() => formatDate(new Date()))
  const date = readDate(search) ?? today

  const setDate = useCallback((next: string) => {
    if (parseDate(next) === null) return
    if (readDate(window.location.search) === next) return
    const url = new URL(window.location.href)
    url.searchParams.set(PARAM, next)
    window.history.pushState(null, '', url)
    listeners.forEach((listener) => listener())
  }, [])

  return [date, setDate]
}
