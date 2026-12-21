import { useState, type SyntheticEvent } from 'react'
import { mapViolation } from '@/lib/errors'
import { canModify, isSlotInPast, normalizeBookingInput, validateBooking } from '@/lib/rules'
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

function defaultStart(date: string, clock: Clock): string {
  const free = SLOTS.find((slot) => !isSlotInPast(date, slot.start, clock))
  return (free ?? SLOTS[0]).start
}

function nextEnd(start: string): string {
  return SLOTS.find((slot) => slot.start === start)?.end ?? SLOTS[0].end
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
  const [start, setStart] = useState(() => booking?.start ?? defaultStart(date, clock))
  const [end, setEnd] = useState(() => booking?.end ?? nextEnd(start))
  const [title, setTitle] = useState(booking?.title ?? '')
  const [attempted, setAttempted] = useState(false)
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
  const violation = validateBooking(input, {
    existing,
    clock,
    excludeId: mode === 'edit' ? booking?.id : undefined,
  })
  const localError = readOnly
    ? READ_ONLY_MESSAGE
    : attempted && violation && !isSameInput(input, submitted)
      ? mapViolation(violation).message
      : null
  const message = localError ?? error

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    setAttempted(true)
    if (violation || readOnly) return
    setSubmitted(input)
    onSubmit(input)
  }

  function handleStartChange(value: string) {
    setStart(value)
    if (end <= value) setEnd(nextEnd(value))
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
    localError,
    message,
  }
}
