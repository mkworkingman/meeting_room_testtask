import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Booking, BookingInput } from '@/lib/types'
import { createBooking, deleteBooking, listBookings, updateBooking } from './bookings'
import { ApiError } from './errors'

const booking: Booking = {
  id: 'b1',
  date: '2026-12-22',
  start: '10:00',
  end: '11:00',
  title: 'Sync',
}
const input: BookingInput = { date: '2026-12-22', start: '10:00', end: '11:00', title: 'Sync' }

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function lastCall() {
  const [url, init] = fetchMock.mock.calls[0]
  return { url: String(url), init: init ?? {} }
}

describe('listBookings', () => {
  it('GETs /api/bookings with the date and returns bookings', async () => {
    fetchMock.mockResolvedValue(json(200, [booking]))
    await expect(listBookings('2026-12-22')).resolves.toEqual([booking])
    const { url, init } = lastCall()
    expect(url).toBe('/api/bookings?date=2026-12-22')
    expect(init.method ?? 'GET').toBe('GET')
  })
})

describe('createBooking', () => {
  it('POSTs the input as JSON and returns the created booking', async () => {
    fetchMock.mockResolvedValue(json(201, booking))
    await expect(createBooking(input)).resolves.toEqual(booking)
    const { url, init } = lastCall()
    expect(url).toBe('/api/bookings')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
    expect(JSON.parse(init.body as string)).toEqual(input)
  })
})

describe('updateBooking', () => {
  it('PATCHes /api/bookings/:id and returns the updated booking', async () => {
    fetchMock.mockResolvedValue(json(200, booking))
    await expect(updateBooking('b1', { end: '11:30' })).resolves.toEqual(booking)
    const { url, init } = lastCall()
    expect(url).toBe('/api/bookings/b1')
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(init.body as string)).toEqual({ end: '11:30' })
  })

  it('encodes the id in the path', async () => {
    fetchMock.mockResolvedValue(json(200, booking))
    await updateBooking('a/b', {})
    expect(lastCall().url).toBe('/api/bookings/a%2Fb')
  })
})

describe('deleteBooking', () => {
  it('DELETEs /api/bookings/:id and resolves with no value on 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    await expect(deleteBooking('b1')).resolves.toBeUndefined()
    const { url, init } = lastCall()
    expect(url).toBe('/api/bookings/b1')
    expect(init.method).toBe('DELETE')
  })
})

describe('errors', () => {
  it.each([
    [422, 'VALIDATION'],
    [409, 'CONFLICT'],
    [404, 'NOT_FOUND'],
    [500, 'SERVER'],
  ] as const)('rejects with ApiError %s -> %s', async (status, code) => {
    fetchMock.mockResolvedValue(json(status, { code, message: 'nope' }))
    const error = await createBooking(input).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe(code)
    expect((error as ApiError).message).toBe('nope')
  })

  it('applies to every endpoint', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(json(404, { code: 'NOT_FOUND', message: 'x' })),
    )
    await expect(listBookings('2026-12-22')).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(updateBooking('b1', {})).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(deleteBooking('b1')).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('maps a network failure to SERVER', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(listBookings('2026-12-22')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'SERVER',
    })
  })
})

describe('VITE_API_URL', () => {
  beforeEach(() => {
    fetchMock.mockImplementation(() => Promise.resolve(json(200, [])))
  })

  it.each([[''], [undefined]])('uses the relative /api/bookings when it is %j', async (value) => {
    vi.stubEnv('VITE_API_URL', value as string)
    await listBookings('2026-12-22')
    expect(lastCall().url).toBe('/api/bookings?date=2026-12-22')
  })

  it('prefixes requests with the configured backend', async () => {
    vi.stubEnv('VITE_API_URL', 'https://example.com')
    await listBookings('2026-12-22')
    expect(lastCall().url).toBe('https://example.com/api/bookings?date=2026-12-22')
  })

  it('does not produce a double slash for a trailing slash', async () => {
    vi.stubEnv('VITE_API_URL', 'https://example.com/')
    await deleteBooking('b1')
    expect(lastCall().url).toBe('https://example.com/api/bookings/b1')
  })
})
