// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listBookings } from '@/api/bookings'
import { ApiError } from '@/api/errors'
import type { Booking } from '@/lib/types'
import { useBookings } from './useBookings'

vi.mock('@/api/bookings', () => ({ listBookings: vi.fn<typeof listBookings>() }))

const listMock = vi.mocked(listBookings)

const booking: Booking = { id: 'b1', date: '2026-12-22', start: '10:00', end: '11:00' }

let client: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
)

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

afterEach(() => {
  cleanup()
  listMock.mockReset()
})

describe('useBookings', () => {
  it('loads bookings for the date with listBookings', async () => {
    listMock.mockResolvedValue([booking])
    const { result } = renderHook(() => useBookings('2026-12-22'), { wrapper })
    expect(result.current.isPending).toBe(true)
    await waitFor(() => expect(result.current.data).toEqual([booking]))
    expect(listMock).toHaveBeenCalledTimes(1)
    expect(listMock.mock.calls[0]?.[0]).toBe('2026-12-22')
  })

  it('caches under the key ["bookings", date]', async () => {
    listMock.mockResolvedValue([booking])
    const { result } = renderHook(() => useBookings('2026-12-22'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(client.getQueryData(['bookings', '2026-12-22'])).toEqual([booking])
  })

  it('fetches again when the date changes', async () => {
    listMock.mockResolvedValue([])
    const { result, rerender } = renderHook(({ date }) => useBookings(date), {
      wrapper,
      initialProps: { date: '2026-12-22' },
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    rerender({ date: '2026-12-23' })
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2))
    expect(listMock.mock.calls[1]?.[0]).toBe('2026-12-23')
  })

  it('exposes the error when loading fails', async () => {
    listMock.mockRejectedValue(new ApiError('SERVER', 'boom'))
    const { result } = renderHook(() => useBookings('2026-12-22'), { wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toBeInstanceOf(ApiError)
  })
})
