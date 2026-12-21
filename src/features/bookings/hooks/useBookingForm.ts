import { useState, type SyntheticEvent } from 'react'
import { mapViolation } from '@/lib/errors'
import {
  availableEnds,
  availableStarts,
  canModify,
  isSlotInPast,
  normalizeBookingInput,
  validateBooking,
  type RuleViolation,
  type ValidateContext,
} from '@/lib/rules'
import { generateSlots } from '@/lib/time'
import type { Booking, BookingInput, Clock } from '@/lib/types'

const SLOTS = generateSlots()
const READ_ONLY_MESSAGE = mapViolation({ rule: 'READ_ONLY' }).message

export type UseBookingFormParams = {
  mode: 'create' | 'edit'
  /** Selected day, `YYYY-MM-DD`. */
  date: string
  /** The booking being edited. */
  booking?: Booking
  /** Bookings of the selected day, used for the overlap check. */
  existing: readonly Booking[]
  clock: Clock
  /** Message from the last failed request (e.g. 409). */
  error?: string | null
  onSubmit: (input: BookingInput) => void
}

/** First start that can be booked; else the first one not in the past, so the error shows. */
function defaultStart(date: string, context: ValidateContext): string {
  const bookable = SLOTS.find((slot) => availableEnds(date, slot.start, context).length > 0)
  const notPast = SLOTS.find((slot) => !isSlotInPast(date, slot.start, context.clock))
  return (bookable ?? notPast ?? SLOTS[0]).start
}

function nextEnd(start: string): string {
  return SLOTS.find((slot) => slot.start === start)?.end ?? SLOTS[0].end
}

/** The longest valid booking from `start`; 30 minutes when none is valid, so the error shows. */
function lastAvailableEnd(date: string, start: string, context: ValidateContext): string {
  return availableEnds(date, start, context).at(-1) ?? nextEnd(start)
}

function isSameInput(a: BookingInput, b: BookingInput | null): boolean {
  return (
    b !== null && a.date === b.date && a.start === b.start && a.end === b.end && a.title === b.title
  )
}

export function useBookingForm({
  mode,
  date,
  booking,
  existing,
  clock,
  error,
  onSubmit,
}: UseBookingFormParams) {
  const context = { existing, clock, excludeId: mode === 'edit' ? booking?.id : undefined }
  const [start, setStart] = useState(() => booking?.start ?? defaultStart(date, context))
  const [end, setEnd] = useState(() => booking?.end ?? lastAvailableEnd(date, start, context))
  const [title, setTitle] = useState(booking?.title ?? '')
  // The input that was just sent. The list refresh that follows a save contains it, so it would
  // otherwise be reported as an overlap with itself while the dialog is still closing.
  const [submitted, setSubmitted] = useState<BookingInput | null>(null)

  const readOnly = mode === 'edit' && booking !== undefined && !canModify(booking, clock)
  const input: BookingInput = normalizeBookingInput({
    date,
    start,
    end,
    ...(title.trim() ? { title: title.trim() } : {}),
  })
  // A reversed range is an error here, not something to swap silently.
  const violation: RuleViolation | null =
    end <= start ? { rule: 'INVALID_RANGE' } : validateBooking(input, context)
  const localError = readOnly
    ? READ_ONLY_MESSAGE
    : violation && !isSameInput(input, submitted)
      ? mapViolation(violation).message
      : null
  const message = localError ?? error
  const canSubmit = !violation && !readOnly

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return
    setSubmitted(input)
    onSubmit(input)
  }

  function handleStartChange(value: string) {
    setStart(value)
    setEnd(lastAvailableEnd(date, value, context))
  }

  return {
    start,
    end,
    title,
    setEnd,
    setTitle,
    handleStartChange,
    handleSubmit,
    readOnly,
    canSubmit,
    availableStarts: availableStarts(date, end, context),
    availableEnds: availableEnds(date, start, context),
    localError,
    message,
  }
}
