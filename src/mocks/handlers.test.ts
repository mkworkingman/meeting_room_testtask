// @vitest-environment jsdom
import { setupServer } from 'msw/node'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ApiError } from '@/api/errors'
import type { Booking, BookingInput, Clock } from '@/lib/types'
import { createHandlers, FORCE_CONFLICT_TITLE, FORCE_SERVER_ERROR_TITLE } from './handlers'
import { createBookingStorage, type KeyValueStore } from './storage'

// "Now" is 2026-12-21 12:00 local.
const clock: Clock = { now: () => new Date(2026, 11, 21, 12, 0, 0) }
const TODAY = '2026-12-21'
const FUTURE = '2026-12-22'
const PAST = '2026-12-20'
const ORIGIN = location.origin

function memoryStore(): KeyValueStore {
  const data: Record<string, string> = {}
  return {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value
    },
  }
}

const storage = createBookingStorage(memoryStore(), 'handlers-test')
const server = setupServer(...createHandlers({ storage, clock }))

function reset() {
  for (const booking of storage.list()) storage.remove(booking.id)
}

beforeEach(() => {
  reset()
  server.listen({ onUnhandledFrame: 'error' })
})

afterEach(() => {
  server.close()
})

const post = (body: unknown) =>
  fetch(`${ORIGIN}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

const patch = (id: string, body: unknown) =>
  fetch(`${ORIGIN}/api/bookings/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

const remove = (id: string) => fetch(`${ORIGIN}/api/bookings/${id}`, { method: 'DELETE' })

const list = (date: string) => fetch(`${ORIGIN}/api/bookings?date=${date}`)

const slot = (start: string, end: string, date = FUTURE): BookingInput => ({ date, start, end })

async function expectError(response: Response, status: number, code: ApiError['code']) {
  expect(response.status).toBe(status)
  const error = await ApiError.fromResponse(response)
  expect(error.code).toBe(code)
  expect(error.message).toBeTruthy()
}

describe('GET /api/bookings', () => {
  it('returns an empty list for a date without bookings', async () => {
    const response = await list(FUTURE)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([])
  })

  it('returns only the bookings of the requested date, sorted by start', async () => {
    const late = storage.create(slot('15:00', '16:00'))
    const early = storage.create(slot('09:00', '10:00'))
    storage.create(slot('09:00', '10:00', '2026-12-23'))
    expect(await (await list(FUTURE)).json()).toEqual([early, late])
  })

  it('returns 422 for a missing or malformed date', async () => {
    await expectError(await fetch(`${ORIGIN}/api/bookings`), 422, 'VALIDATION')
    await expectError(await list('22-12-2026'), 422, 'VALIDATION')
  })
})

describe('POST /api/bookings', () => {
  it('creates a booking, returns it with an id and persists it', async () => {
    const response = await post({ ...slot('10:00', '11:00'), title: 'Sync' })
    expect(response.status).toBe(201)
    const created: Booking = await response.json()
    expect(created).toMatchObject({ ...slot('10:00', '11:00'), title: 'Sync' })
    expect(created.id).toBeTruthy()
    expect(storage.get(created.id)).toEqual(created)
  })

  it('allows touching bookings', async () => {
    storage.create(slot('10:00', '11:00'))
    expect((await post(slot('11:00', '12:00'))).status).toBe(201)
    expect((await post(slot('09:00', '10:00'))).status).toBe(201)
  })

  it('returns 409 CONFLICT on overlap and does not save', async () => {
    storage.create(slot('10:00', '11:00'))
    await expectError(await post(slot('10:30', '11:30')), 409, 'CONFLICT')
    expect(storage.list(FUTURE)).toHaveLength(1)
  })

  it('sends the id of the clashing booking with the 409', async () => {
    const taken = storage.create(slot('10:00', '11:00'))
    const error = await ApiError.fromResponse(await post(slot('10:30', '11:30')))
    expect(error.conflictId).toBe(taken.id)
  })

  it('stores the normalized time when start and end are swapped', async () => {
    const response = await post(slot('11:00', '10:00'))
    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({ start: '10:00', end: '11:00' })
  })

  it.each([
    ['too long', slot('10:00', '12:30')],
    ['outside working hours', slot('08:00', '09:00')],
    ['too short', slot('10:00', '10:15')],
    ['off the 30-minute step', slot('10:10', '11:00')],
    ['equal start and end', slot('10:00', '10:00')],
    ['invalid date', slot('10:00', '11:00', '2026-13-40')],
    ['a slot in the past today', slot('10:00', '11:00', TODAY)],
    ['a past date', slot('10:00', '11:00', PAST)],
  ])('returns 422 VALIDATION for %s', async (_name, input) => {
    await expectError(await post(input), 422, 'VALIDATION')
    expect(storage.list()).toEqual([])
  })

  it('allows a later slot today', async () => {
    expect((await post(slot('13:00', '14:00', TODAY))).status).toBe(201)
  })

  it.each([
    ['a non-object body', 'text'],
    ['missing fields', { date: FUTURE }],
    ['non-string fields', { date: FUTURE, start: 10, end: 11 }],
    ['a non-string title', { ...slot('10:00', '11:00'), title: 5 }],
  ])('returns 422 VALIDATION for %s', async (_name, body) => {
    await expectError(await post(body), 422, 'VALIDATION')
  })

  it('returns 422 VALIDATION for malformed JSON', async () => {
    const response = await fetch(`${ORIGIN}/api/bookings`, { method: 'POST', body: '{oops' })
    await expectError(response, 422, 'VALIDATION')
  })

  it('simulates a server error with the special title', async () => {
    await expectError(
      await post({ ...slot('10:00', '11:00'), title: FORCE_SERVER_ERROR_TITLE }),
      500,
      'SERVER',
    )
    expect(storage.list()).toEqual([])
  })

  it('simulates a conflict on a free slot with the special title', async () => {
    await expectError(
      await post({ ...slot('10:00', '11:00'), title: FORCE_CONFLICT_TITLE }),
      409,
      'CONFLICT',
    )
    expect(storage.list()).toEqual([])
  })
})

describe('PATCH /api/bookings/:id', () => {
  it('updates a booking and persists it', async () => {
    const created = storage.create({ ...slot('10:00', '11:00'), title: 'Old' })
    const response = await patch(created.id, { start: '13:00', end: '14:00', title: 'New' })
    expect(response.status).toBe(200)
    const updated: Booking = await response.json()
    expect(updated).toEqual({ ...created, start: '13:00', end: '14:00', title: 'New' })
    expect(storage.get(created.id)).toEqual(updated)
  })

  it('does not conflict with itself', async () => {
    const created = storage.create(slot('10:00', '11:00'))
    expect((await patch(created.id, { end: '11:30' })).status).toBe(200)
    expect((await patch(created.id, { start: '10:00', end: '11:30' })).status).toBe(200)
  })

  it('returns 409 CONFLICT when moving onto another booking and keeps the old data', async () => {
    const a = storage.create(slot('10:00', '11:00'))
    storage.create(slot('12:00', '13:00'))
    await expectError(await patch(a.id, { start: '12:30', end: '13:30' }), 409, 'CONFLICT')
    expect(storage.get(a.id)).toEqual(a)
  })

  it('allows moving next to another booking (touching)', async () => {
    const a = storage.create(slot('10:00', '11:00'))
    storage.create(slot('12:00', '13:00'))
    expect((await patch(a.id, { start: '11:00', end: '12:00' })).status).toBe(200)
  })

  it('returns 422 VALIDATION when the merged booking breaks a rule', async () => {
    const created = storage.create(slot('10:00', '11:00'))
    await expectError(await patch(created.id, { end: '13:00' }), 422, 'VALIDATION')
    await expectError(await patch(created.id, { date: PAST }), 422, 'VALIDATION')
    expect(storage.get(created.id)).toEqual(created)
  })

  it('returns 422 VALIDATION for non-string fields', async () => {
    const created = storage.create(slot('10:00', '11:00'))
    await expectError(await patch(created.id, { start: 9 }), 422, 'VALIDATION')
  })

  it('returns 404 NOT_FOUND for an unknown id', async () => {
    await expectError(await patch('missing', { title: 'x' }), 404, 'NOT_FOUND')
  })

  it('rejects editing a booking that has started', async () => {
    const started = storage.create(slot('11:30', '12:30', TODAY))
    await expectError(await patch(started.id, { title: 'x' }), 422, 'VALIDATION')
    expect(storage.get(started.id)).toEqual(started)
  })

  it('rejects editing a past booking', async () => {
    const past = storage.create(slot('10:00', '11:00', PAST))
    await expectError(await patch(past.id, { title: 'x' }), 422, 'VALIDATION')
  })

  it('simulates a server error and a forced conflict with the special titles', async () => {
    const created = storage.create(slot('10:00', '11:00'))
    await expectError(await patch(created.id, { title: FORCE_SERVER_ERROR_TITLE }), 500, 'SERVER')
    await expectError(await patch(created.id, { title: FORCE_CONFLICT_TITLE }), 409, 'CONFLICT')
    expect(storage.get(created.id)).toEqual(created)
  })
})

describe('DELETE /api/bookings/:id', () => {
  it('deletes a booking', async () => {
    const created = storage.create(slot('10:00', '11:00'))
    const response = await remove(created.id)
    expect(response.status).toBe(204)
    expect(storage.get(created.id)).toBeUndefined()
  })

  it('returns 404 NOT_FOUND for an unknown id', async () => {
    await expectError(await remove('missing'), 404, 'NOT_FOUND')
  })

  it('rejects deleting a booking that has started', async () => {
    const started = storage.create(slot('11:30', '12:30', TODAY))
    await expectError(await remove(started.id), 422, 'VALIDATION')
    expect(storage.get(started.id)).toEqual(started)
  })

  it('rejects deleting a past booking', async () => {
    const past = storage.create(slot('10:00', '11:00', PAST))
    await expectError(await remove(past.id), 422, 'VALIDATION')
  })
})
