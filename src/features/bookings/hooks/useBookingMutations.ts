import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { createBooking, deleteBooking, updateBooking } from '@/api/bookings'
import { ApiError } from '@/api/errors'
import type { Booking, BookingInput } from '@/lib/types'

/** Marks the lists of these dates stale. Mounted ones are refetched; the promise waits for that. */
function invalidateDates(client: QueryClient, dates: readonly string[]): Promise<unknown> {
  return Promise.all(
    [...new Set(dates)].map((date) => client.invalidateQueries({ queryKey: ['bookings', date] })),
  )
}

function isApiError(error: unknown, code: ApiError['code']): boolean {
  return error instanceof ApiError && error.code === code
}

/**
 * The server rejected a slot the UI thought was free (CONFLICT), or the booking was deleted by
 * someone else (NOT_FOUND): reload the lists so the user sees the current state. The error itself
 * stays on the mutation (`error`) and in the rejection of `mutateAsync`.
 */
function refetchOnStale(
  client: QueryClient,
  error: unknown,
  dates: readonly string[],
): Promise<unknown> | undefined {
  if (isApiError(error, 'CONFLICT') || isApiError(error, 'NOT_FOUND')) {
    return invalidateDates(client, dates)
  }
}

export function useCreateBooking() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: BookingInput) => createBooking(input),
    onSuccess: (_created, input) => invalidateDates(client, [input.date]),
    onError: (error, input) => refetchOnStale(client, error, [input.date]),
  })
}

export type UpdateBookingVariables = {
  /** The booking as it is now; its date is the "old" date. */
  booking: Booking
  /** The new data. Its date may differ from `booking.date`. */
  input: BookingInput
}

export function useUpdateBooking() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ booking, input }: UpdateBookingVariables) => updateBooking(booking.id, input),
    onSuccess: (_updated, { booking, input }) =>
      invalidateDates(client, [booking.date, input.date]),
    onError: (error, { booking, input }) =>
      refetchOnStale(client, error, [booking.date, input.date]),
  })
}

export function useDeleteBooking() {
  const client = useQueryClient()
  return useMutation({
    // 404 means someone else deleted it already: the booking is gone either way.
    mutationFn: (booking: Booking) =>
      deleteBooking(booking.id).catch((error: unknown) => {
        if (!isApiError(error, 'NOT_FOUND')) throw error
      }),
    onSuccess: (_void, booking) => invalidateDates(client, [booking.date]),
  })
}
