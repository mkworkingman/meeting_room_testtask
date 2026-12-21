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

/**
 * The server rejected a slot the UI thought was free: reload the lists so the user sees what is
 * taken. The error itself stays on the mutation (`error`) and in the rejection of `mutateAsync`.
 */
function refetchOnConflict(
  client: QueryClient,
  error: unknown,
  dates: readonly string[],
): Promise<unknown> | undefined {
  if (error instanceof ApiError && error.code === 'CONFLICT') return invalidateDates(client, dates)
}

export function useCreateBooking() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: BookingInput) => createBooking(input),
    onSuccess: (_created, input) => invalidateDates(client, [input.date]),
    onError: (error, input) => refetchOnConflict(client, error, [input.date]),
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
      refetchOnConflict(client, error, [booking.date, input.date]),
  })
}

export function useDeleteBooking() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (booking: Booking) => deleteBooking(booking.id),
    onSuccess: (_void, booking) => invalidateDates(client, [booking.date]),
  })
}
