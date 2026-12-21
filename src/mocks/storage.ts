import { hasValidSlot } from '@/lib/rules'
import { parseTime } from '@/lib/time'
import type { Booking, BookingInput } from '@/lib/types'

/** The part of `Storage` we need. `localStorage` fits; tests pass an in-memory fake. */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export const STORAGE_KEY = 'meeting-room:bookings'

export interface BookingStorage {
  /** Bookings of one date (or all when omitted), sorted by date and start time. */
  list(date?: string): Booking[]
  get(id: string): Booking | undefined
  create(input: BookingInput): Booking
  /** Replaces the booking's data, keeping its id. Undefined when the id is unknown. */
  update(id: string, input: BookingInput): Booking | undefined
  /** True when a booking was removed. */
  remove(id: string): boolean
}

/** A stored entry is trusted only when it has the right shape and obeys the booking rules. */
function isBooking(value: unknown): value is Booking {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    typeof v.date === 'string' &&
    typeof v.start === 'string' &&
    typeof v.end === 'string' &&
    (v.title === undefined || typeof v.title === 'string') &&
    hasValidSlot({ date: v.date, start: v.start, end: v.end })
  )
}

function compare(a: Booking, b: Booking): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1
  return (parseTime(a.start) ?? 0) - (parseTime(b.start) ?? 0)
}

export function createBookingStorage(store: KeyValueStore, key = STORAGE_KEY): BookingStorage {
  function read(): Booking[] {
    const raw = store.getItem(key)
    if (raw === null) return []
    try {
      const parsed: unknown = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.filter(isBooking) : []
    } catch {
      return []
    }
  }

  function write(bookings: Booking[]): void {
    store.setItem(key, JSON.stringify(bookings))
  }

  return {
    list(date) {
      const all = read()
      return (date === undefined ? all : all.filter((b) => b.date === date)).sort(compare)
    },
    get(id) {
      return read().find((b) => b.id === id)
    },
    create(input) {
      const booking: Booking = { ...input, id: crypto.randomUUID() }
      write([...read(), booking])
      return booking
    },
    update(id, input) {
      const all = read()
      const index = all.findIndex((b) => b.id === id)
      if (index === -1) return undefined
      const updated: Booking = { ...input, id }
      all[index] = updated
      write(all)
      return updated
    },
    remove(id) {
      const all = read()
      const rest = all.filter((b) => b.id !== id)
      if (rest.length === all.length) return false
      write(rest)
      return true
    },
  }
}
