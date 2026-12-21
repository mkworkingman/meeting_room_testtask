import { useQuery } from '@tanstack/react-query'
import { listBookings } from '@/api/bookings'

/** Bookings of one day (`YYYY-MM-DD`). Cached per date under `['bookings', date]`. */
export function useBookings(date: string) {
  return useQuery({
    queryKey: ['bookings', date],
    queryFn: () => listBookings(date),
  })
}
