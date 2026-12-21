export type Booking = {
  id: string
  date: string // YYYY-MM-DD
  start: string // HH:mm
  end: string // HH:mm
  title?: string
}

/** Booking data sent by the client (no id yet). */
export type BookingInput = Omit<Booking, 'id'>

/** Source of the current local time. Injected so rules never read the system clock. */
export interface Clock {
  now(): Date
}

export const API_ERROR_CODES = ['VALIDATION', 'CONFLICT', 'NOT_FOUND', 'SERVER'] as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[number]
