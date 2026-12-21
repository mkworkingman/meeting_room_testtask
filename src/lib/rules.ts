import {
  formatDate,
  generateSlots,
  parseDate,
  parseTime,
  SLOT_MINUTES,
  WORK_DAY_END,
  WORK_DAY_START,
} from './time'
import type { Booking, BookingInput, Clock } from './types'

export const MIN_DURATION_MINUTES = 30
export const MAX_DURATION_MINUTES = 120

export type RuleViolation =
  | { rule: 'INVALID_FORMAT' }
  | { rule: 'INVALID_RANGE' }
  | { rule: 'OUTSIDE_WORKING_HOURS' }
  | { rule: 'TOO_SHORT' }
  | { rule: 'TOO_LONG' }
  | { rule: 'NOT_ON_STEP' }
  | { rule: 'IN_PAST' }
  | { rule: 'OVERLAP'; conflictId: string }
  | { rule: 'READ_ONLY' }

export type RuleName = RuleViolation['rule']

type Slot = { date: string; start: string }

/**
 * True when `start` on `date` is not strictly after the current minute.
 * A booking starting exactly now counts as started. Seconds are ignored.
 */
function hasStarted({ date, start }: Slot, clock: Clock): boolean {
  const now = clock.now()
  const today = formatDate(now)
  if (date !== today) return date < today // YYYY-MM-DD sorts chronologically
  const startMinutes = parseTime(start)
  if (startMinutes === null) return false
  return startMinutes <= now.getHours() * 60 + now.getMinutes()
}

/**
 * Swaps start and end when start > end. Callers should persist the normalized
 * input. Equal or malformed times are returned unchanged.
 */
export function normalizeBookingInput<T extends BookingInput>(input: T): T {
  const start = parseTime(input.start)
  const end = parseTime(input.end)
  if (start === null || end === null || start <= end) return input
  return { ...input, start: input.end, end: input.start }
}

/** Validates everything that depends only on the booking itself and the clock. */
export function validateBookingTime(rawInput: BookingInput, clock: Clock): RuleViolation | null {
  const input = normalizeBookingInput(rawInput)
  const start = parseTime(input.start)
  const end = parseTime(input.end)
  if (start === null || end === null || parseDate(input.date) === null) {
    return { rule: 'INVALID_FORMAT' }
  }
  if (start >= end) return { rule: 'INVALID_RANGE' }

  const dayStart = parseTime(WORK_DAY_START)!
  const dayEnd = parseTime(WORK_DAY_END)!
  if (start < dayStart || end > dayEnd) return { rule: 'OUTSIDE_WORKING_HOURS' }

  const duration = end - start
  if (duration < MIN_DURATION_MINUTES) return { rule: 'TOO_SHORT' }
  if (duration > MAX_DURATION_MINUTES) return { rule: 'TOO_LONG' }

  if (start % SLOT_MINUTES !== 0 || end % SLOT_MINUTES !== 0) return { rule: 'NOT_ON_STEP' }

  if (hasStarted(input, clock)) return { rule: 'IN_PAST' }
  return null
}

/**
 * First booking on the same date that overlaps the input. Touching bookings
 * (one ends exactly when the other starts) do not overlap. `excludeId` skips
 * the booking being edited.
 */
export function findConflict(
  rawInput: BookingInput,
  existing: readonly Booking[],
  excludeId?: string,
): Booking | undefined {
  const input = normalizeBookingInput(rawInput)
  const start = parseTime(input.start)
  const end = parseTime(input.end)
  if (start === null || end === null) return undefined
  return existing.find((b) => {
    if (b.id === excludeId || b.date !== input.date) return false
    const bStart = parseTime(b.start)
    const bEnd = parseTime(b.end)
    if (bStart === null || bEnd === null) return false
    return start < bEnd && bStart < end
  })
}

export type ValidateContext = {
  existing: readonly Booking[]
  clock: Clock
  /** Id of the booking being edited; it never conflicts with itself. */
  excludeId?: string
}

/** Full validation for create/update: time rules first, then overlap. */
export function validateBooking(input: BookingInput, ctx: ValidateContext): RuleViolation | null {
  const timeViolation = validateBookingTime(input, ctx.clock)
  if (timeViolation) return timeViolation
  const conflict = findConflict(input, ctx.existing, ctx.excludeId)
  return conflict ? { rule: 'OVERLAP', conflictId: conflict.id } : null
}

/** A booking that has started (or ended) is read-only. */
export function isStarted(booking: Booking, clock: Clock): boolean {
  return hasStarted(booking, clock)
}

export function canModify(booking: Booking, clock: Clock): boolean {
  return !isStarted(booking, clock)
}

export function checkModifiable(booking: Booking, clock: Clock): RuleViolation | null {
  return canModify(booking, clock) ? null : { rule: 'READ_ONLY' }
}

/** Whether a slot start is in the past, for disabling slots in the UI. */
export function isSlotInPast(date: string, start: string, clock: Clock): boolean {
  return hasStarted({ date, start }, clock)
}

/** Whether a new booking can still be created on `date`: false for past days and a finished today. */
export function canCreateOn(date: string, clock: Clock): boolean {
  return generateSlots().some((slot) => !hasStarted({ date, start: slot.start }, clock))
}

/** A strictly increasing range that passes every rule, including overlap. */
function isRangeAvailable(date: string, start: string, end: string, ctx: ValidateContext) {
  const startMinutes = parseTime(start)
  const endMinutes = parseTime(end)
  if (startMinutes === null || endMinutes === null || startMinutes >= endMinutes) return false
  return validateBooking({ date, start, end }, ctx) === null
}

/** End times that make a valid booking with `start`, for highlighting in the UI. */
export function availableEnds(date: string, start: string, ctx: ValidateContext): string[] {
  return generateSlots()
    .map((slot) => slot.end)
    .filter((end) => isRangeAvailable(date, start, end, ctx))
}

/** Start times that make a valid booking with `end`, for highlighting in the UI. */
export function availableStarts(date: string, end: string, ctx: ValidateContext): string[] {
  return generateSlots()
    .map((slot) => slot.start)
    .filter((start) => isRangeAvailable(date, start, end, ctx))
}
