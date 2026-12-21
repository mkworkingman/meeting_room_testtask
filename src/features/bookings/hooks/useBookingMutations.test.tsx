// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw/http'
import type { ReactNode } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import type { Booking, BookingInput, Clock } from '@/lib/types'
import { createTestApi } from '../testApi'
import { useBookings } from './useBookings'
import { useCreateBooking, useDeleteBooking, useUpdateBooking } from './useBookingMutations'

// "Now" is 2026-12-21 12:00 local, so both test days are in the future.
const clock: Clock = { now: () => new Date(2026, 11, 21, 12, 0, 0) }
const DAY = '2026-12-22'
const OTHER_DAY = '2026-12-23'

const api = createTestApi(clock)

let client: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
)

const input = (overrides: Partial<BookingInput> = {}): BookingInput => ({
  date: DAY,
  start: '10:00',
  end: '11:00',
  ...overrides,
})

beforeAll(() => api.start())
afterAll(() => api.stop())

beforeEach(() => {
  api.reset()
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

afterEach(() => cleanup())

function spyOnInvalidate() {
  const spy = vi.spyOn(client, 'invalidateQueries')
  return () => spy.mock.calls.map(([filters]) => filters?.queryKey)
}

/** Counts GET /api/bookings requests per date. */
function countListRequests() {
  const counts: Record<string, number> = {}
  api.use(
    http.get('/api/bookings', ({ request }) => {
      const date = new URL(request.url).searchParams.get('date') ?? ''
      counts[date] = (counts[date] ?? 0) + 1
      return HttpResponse.json(api.storage.list(date))
    }),
  )
  return counts
}

describe('useCreateBooking', () => {
  it('creates the booking and invalidates ["bookings", date]', async () => {
    const invalidated = spyOnInvalidate()
    const { result } = renderHook(() => useCreateBooking(), { wrapper })
    let created: Booking | undefined
    await act(async () => {
      created = await result.current.mutateAsync(input({ title: 'Sync' }))
    })
    expect(created).toMatchObject({ date: DAY, start: '10:00', end: '11:00', title: 'Sync' })
    expect(api.storage.list(DAY)).toHaveLength(1)
    expect(invalidated()).toEqual([['bookings', DAY]])
  })

  it('shows the new booking in the loaded list', async () => {
    const { result } = renderHook(() => ({ list: useBookings(DAY), create: useCreateBooking() }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    await act(async () => {
      await result.current.create.mutateAsync(input())
    })
    await waitFor(() => expect(result.current.list.data).toHaveLength(1))
  })

  it('on CONFLICT keeps the error, refetches the list of that date and does not invalidate on success', async () => {
    const { result } = renderHook(() => ({ list: useBookings(DAY), create: useCreateBooking() }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    // Someone else books the slot after the list was loaded: the UI still thinks it is free.
    api.storage.create(input({ title: 'Taken' }))

    await act(async () => {
      await result.current.create
        .mutateAsync(input({ start: '10:30', end: '11:30' }))
        .catch(() => {})
    })

    await waitFor(() => expect(result.current.create.error).toBeInstanceOf(ApiError))
    expect(result.current.create.error).toMatchObject({ code: 'CONFLICT' })
    expect(result.current.create.error?.message).toBeTruthy()
    await waitFor(() =>
      expect(result.current.list.data).toEqual([expect.objectContaining({ title: 'Taken' })]),
    )
    expect(api.storage.list(DAY)).toHaveLength(1)
  })

  it('on CONFLICT refetches the date list exactly once more', async () => {
    const counts = countListRequests()
    const { result } = renderHook(() => ({ list: useBookings(DAY), create: useCreateBooking() }), {
      wrapper,
    })
    await waitFor(() => expect(counts[DAY]).toBe(1))
    api.storage.create(input())
    await act(async () => {
      await result.current.create.mutateAsync(input()).catch(() => {})
    })
    await waitFor(() => expect(counts[DAY]).toBe(2))
  })

  it.each(['VALIDATION', 'SERVER'] as const)('does not refetch on %s', async (code) => {
    const counts = countListRequests()
    const { result } = renderHook(() => ({ list: useBookings(DAY), create: useCreateBooking() }), {
      wrapper,
    })
    await waitFor(() => expect(counts[DAY]).toBe(1))
    // A 3-hour range is too long -> 422; the forced title -> 500.
    const bad =
      code === 'VALIDATION' ? input({ start: '09:00', end: '12:00' }) : input({ title: '!500' })
    await act(async () => {
      await result.current.create.mutateAsync(bad).catch(() => {})
    })
    await waitFor(() => expect(result.current.create.error).toMatchObject({ code }))
    expect(counts[DAY]).toBe(1)
  })
})

describe('useUpdateBooking', () => {
  it('updates the booking and invalidates ["bookings", date] once when the date is unchanged', async () => {
    const booking = api.storage.create(input())
    const invalidated = spyOnInvalidate()
    const { result } = renderHook(() => useUpdateBooking(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ booking, input: input({ end: '11:30' }) })
    })
    expect(api.storage.get(booking.id)).toMatchObject({ end: '11:30' })
    expect(invalidated()).toEqual([['bookings', DAY]])
  })

  it('invalidates both the old and the new date when the date changes', async () => {
    const booking = api.storage.create(input())
    const invalidated = spyOnInvalidate()
    const { result } = renderHook(() => useUpdateBooking(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ booking, input: input({ date: OTHER_DAY }) })
    })
    expect(api.storage.get(booking.id)?.date).toBe(OTHER_DAY)
    expect(invalidated()).toHaveLength(2)
    expect(invalidated()).toContainEqual(['bookings', DAY])
    expect(invalidated()).toContainEqual(['bookings', OTHER_DAY])
  })

  it('refreshes both lists after moving a booking to another date', async () => {
    const booking = api.storage.create(input())
    const { result } = renderHook(
      () => ({ from: useBookings(DAY), to: useBookings(OTHER_DAY), update: useUpdateBooking() }),
      { wrapper },
    )
    await waitFor(() => expect(result.current.from.data).toHaveLength(1))
    await waitFor(() => expect(result.current.to.data).toEqual([]))
    await act(async () => {
      await result.current.update.mutateAsync({ booking, input: input({ date: OTHER_DAY }) })
    })
    await waitFor(() => expect(result.current.from.data).toEqual([]))
    await waitFor(() => expect(result.current.to.data).toHaveLength(1))
  })

  it('does not conflict with itself', async () => {
    const booking = api.storage.create(input())
    const { result } = renderHook(() => useUpdateBooking(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ booking, input: input({ start: '10:30', end: '11:30' }) })
    })
    expect(result.current.error).toBeNull()
  })

  it('on CONFLICT keeps the error and refetches the old and the new date', async () => {
    const booking = api.storage.create(input())
    api.storage.create(input({ date: OTHER_DAY, title: 'Taken' }))
    const counts = countListRequests()
    const { result } = renderHook(
      () => ({ from: useBookings(DAY), to: useBookings(OTHER_DAY), update: useUpdateBooking() }),
      { wrapper },
    )
    await waitFor(() => expect(counts[DAY]).toBe(1))
    await waitFor(() => expect(counts[OTHER_DAY]).toBe(1))
    await act(async () => {
      await result.current.update
        .mutateAsync({ booking, input: input({ date: OTHER_DAY, start: '10:30' }) })
        .catch(() => {})
    })
    await waitFor(() => expect(result.current.update.error).toMatchObject({ code: 'CONFLICT' }))
    await waitFor(() => expect(counts[DAY]).toBe(2))
    await waitFor(() => expect(counts[OTHER_DAY]).toBe(2))
    expect(api.storage.get(booking.id)?.date).toBe(DAY)
  })

  it('on NOT_FOUND keeps the error and refetches the old and the new date', async () => {
    const booking = api.storage.create(input())
    const counts = countListRequests()
    const { result } = renderHook(
      () => ({ from: useBookings(DAY), to: useBookings(OTHER_DAY), update: useUpdateBooking() }),
      { wrapper },
    )
    await waitFor(() => expect(counts[DAY]).toBe(1))
    await waitFor(() => expect(counts[OTHER_DAY]).toBe(1))
    api.storage.remove(booking.id)
    await act(async () => {
      await result.current.update
        .mutateAsync({ booking, input: input({ date: OTHER_DAY }) })
        .catch(() => {})
    })
    await waitFor(() => expect(result.current.update.error).toMatchObject({ code: 'NOT_FOUND' }))
    await waitFor(() => expect(counts[DAY]).toBe(2))
    await waitFor(() => expect(counts[OTHER_DAY]).toBe(2))
  })
})

describe('useDeleteBooking', () => {
  it('deletes the booking and invalidates ["bookings", date]', async () => {
    const booking = api.storage.create(input())
    const invalidated = spyOnInvalidate()
    const { result } = renderHook(() => useDeleteBooking(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync(booking)
    })
    expect(api.storage.get(booking.id)).toBeUndefined()
    expect(invalidated()).toEqual([['bookings', DAY]])
  })

  it('removes the booking from the loaded list', async () => {
    const booking = api.storage.create(input())
    const { result } = renderHook(() => ({ list: useBookings(DAY), del: useDeleteBooking() }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.list.data).toHaveLength(1))
    await act(async () => {
      await result.current.del.mutateAsync(booking)
    })
    await waitFor(() => expect(result.current.list.data).toEqual([]))
  })

  it('treats NOT_FOUND as success and refetches the list of that date', async () => {
    const booking = api.storage.create(input())
    const counts = countListRequests()
    const { result } = renderHook(() => ({ list: useBookings(DAY), del: useDeleteBooking() }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.list.data).toHaveLength(1))
    // Someone else deletes it after the list was loaded.
    api.storage.remove(booking.id)
    await act(async () => {
      await result.current.del.mutateAsync(booking)
    })
    expect(result.current.del.error).toBeNull()
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    expect(counts[DAY]).toBe(2)
  })

  it('keeps the error and does not invalidate when deleting fails with SERVER', async () => {
    api.use(
      http.delete('/api/bookings/:id', () =>
        HttpResponse.json({ code: 'SERVER', message: 'boom' }, { status: 500 }),
      ),
    )
    const invalidated = spyOnInvalidate()
    const { result } = renderHook(() => useDeleteBooking(), { wrapper })
    const booking: Booking = { id: 'b1', ...input() }
    await act(async () => {
      await result.current.mutateAsync(booking).catch(() => {})
    })
    await waitFor(() => expect(result.current.error).toMatchObject({ code: 'SERVER' }))
    expect(invalidated()).toEqual([])
  })
})
