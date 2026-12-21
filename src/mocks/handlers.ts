import { HttpResponse, delay, http } from 'msw'
import { ERROR_STATUS, mapViolation } from '@/lib/errors'
import { checkModifiable, normalizeBookingInput, validateBooking } from '@/lib/rules'
import { parseDate } from '@/lib/time'
import type { ApiErrorCode, BookingInput, Clock } from '@/lib/types'
import type { BookingStorage } from './storage'

/** Dev-only triggers: a booking with this title makes the server fail on purpose. */
export const FORCE_SERVER_ERROR_TITLE = '!500'
export const FORCE_CONFLICT_TITLE = '!409'

const BASE = '/api/bookings'

type Dependencies = {
  storage: BookingStorage
  clock: Clock
  /** Simulated response time in ms. Defaults to none. */
  latency?: { read?: number; write?: number }
}

function errorResponse(code: ApiErrorCode, message: string, conflictId?: string) {
  return HttpResponse.json({ code, message, conflictId }, { status: ERROR_STATUS[code] })
}

const validationError = (message: string) => errorResponse('VALIDATION', message)
const notFound = () => errorResponse('NOT_FOUND', 'Booking not found.')

type Fields = Partial<Record<keyof BookingInput, unknown>>

async function readFields(request: Request): Promise<Fields | null> {
  try {
    const body: unknown = await request.json()
    return typeof body === 'object' && body !== null && !Array.isArray(body) ? body : null
  } catch {
    return null
  }
}

/** Checks the types of the fields that are present. Missing fields are left to the caller. */
function hasValidTypes(fields: Fields): boolean {
  return (
    (fields.date === undefined || typeof fields.date === 'string') &&
    (fields.start === undefined || typeof fields.start === 'string') &&
    (fields.end === undefined || typeof fields.end === 'string') &&
    (fields.title === undefined || typeof fields.title === 'string')
  )
}

/** Trims the title and drops it when empty. */
function withCleanTitle(input: BookingInput): BookingInput {
  const { title, ...rest } = input
  const trimmed = title?.trim()
  return trimmed ? { ...rest, title: trimmed } : rest
}

function simulatedFailure(title: string | undefined) {
  if (title === FORCE_SERVER_ERROR_TITLE) {
    return errorResponse('SERVER', 'Simulated server error.')
  }
  if (title === FORCE_CONFLICT_TITLE) {
    return errorResponse('CONFLICT', 'Simulated conflict: this time was just taken.')
  }
  return null
}

function violationResponse(violation: Parameters<typeof mapViolation>[0]) {
  const { code, message, conflictId } = mapViolation(violation)
  return errorResponse(code, message, conflictId)
}

export function createHandlers({ storage, clock, latency = {} }: Dependencies) {
  const { read = 0, write = 0 } = latency
  const wait = (ms: number) => (ms > 0 ? delay(ms) : undefined)

  return [
    http.get(BASE, async ({ request }) => {
      await wait(read)
      const date = new URL(request.url).searchParams.get('date')
      if (date === null || parseDate(date) === null) {
        return validationError('Query parameter "date" must be in YYYY-MM-DD format.')
      }
      return HttpResponse.json(storage.list(date))
    }),

    http.post(BASE, async ({ request }) => {
      await wait(write)
      const fields = await readFields(request)
      if (
        !fields ||
        !hasValidTypes(fields) ||
        typeof fields.date !== 'string' ||
        typeof fields.start !== 'string' ||
        typeof fields.end !== 'string'
      ) {
        return validationError('Fields "date", "start" and "end" are required strings.')
      }
      const input = normalizeBookingInput(
        withCleanTitle({
          date: fields.date,
          start: fields.start,
          end: fields.end,
          title: fields.title as string | undefined,
        }),
      )

      const failure = simulatedFailure(input.title)
      if (failure) return failure

      const violation = validateBooking(input, { existing: storage.list(input.date), clock })
      if (violation) return violationResponse(violation)

      return HttpResponse.json(storage.create(input), { status: 201 })
    }),

    http.patch(`${BASE}/:id`, async ({ request, params }) => {
      await wait(write)
      const id = String(params.id)
      const existing = storage.get(id)
      if (!existing) return notFound()

      const fields = await readFields(request)
      if (!fields || !hasValidTypes(fields)) {
        return validationError('Fields "date", "start", "end" and "title" must be strings.')
      }

      const modifiable = checkModifiable(existing, clock)
      if (modifiable) return violationResponse(modifiable)

      const { id: _id, ...current } = existing
      const merged = normalizeBookingInput(
        withCleanTitle({
          ...current,
          ...(fields.date !== undefined && { date: fields.date as string }),
          ...(fields.start !== undefined && { start: fields.start as string }),
          ...(fields.end !== undefined && { end: fields.end as string }),
          ...(fields.title !== undefined && { title: fields.title as string }),
        }),
      )

      const failure = simulatedFailure(merged.title)
      if (failure) return failure

      const violation = validateBooking(merged, {
        existing: storage.list(merged.date),
        clock,
        excludeId: id,
      })
      if (violation) return violationResponse(violation)

      return HttpResponse.json(storage.update(id, merged))
    }),

    http.delete(`${BASE}/:id`, async ({ params }) => {
      await wait(write)
      const id = String(params.id)
      const existing = storage.get(id)
      if (!existing) return notFound()

      const modifiable = checkModifiable(existing, clock)
      if (modifiable) return violationResponse(modifiable)

      storage.remove(id)
      return new HttpResponse(null, { status: 204 })
    }),
  ]
}
