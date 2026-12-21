import * as React from 'react'
import { ApiError } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  formatDate,
  generateSlots,
  parseTime,
  SLOT_MINUTES,
  WORK_DAY_END,
  type Slot,
} from '@/lib/time'
import type { Booking, Clock } from '@/lib/types'
import { BookingDialog } from './BookingDialog'
import { useBookings } from './useBookings'

const ROW_HEIGHT = '3rem'
const SLOTS = generateSlots()
const LABELS = [...SLOTS.map((slot) => slot.start), WORK_DAY_END]

const systemClock: Clock = { now: () => new Date() }
const NO_BOOKINGS: readonly Booking[] = []

/** Number of 30-minute rows a booking covers. */
function rowSpan(booking: Booking): number {
  const start = parseTime(booking.start)
  const end = parseTime(booking.end)
  if (start === null || end === null) return 1
  return Math.max(1, Math.round((end - start) / SLOT_MINUTES))
}

type Row = { slot: Slot; booking?: Booking; covered: boolean }

/** One entry per slot. A slot below a booking's first row is covered by its rowSpan. */
function layoutRows(bookings: readonly Booking[]): Row[] {
  const byStart = new Map(bookings.map((booking) => [booking.start, booking]))
  let covered = 0
  return SLOTS.map((slot) => {
    const isCovered = covered > 0
    if (isCovered) covered -= 1
    const booking = isCovered ? undefined : byStart.get(slot.start)
    if (booking) covered = rowSpan(booking) - 1
    return { slot, booking, covered: isCovered }
  })
}

type BookingsTableProps = React.ComponentProps<'section'> & {
  /** Selected day, `YYYY-MM-DD`. Defaults to today. */
  date?: string
}

export function BookingsTable({ className, date, ...props }: BookingsTableProps) {
  const [createOpen, setCreateOpen] = React.useState(false)
  const selectedDate = date ?? formatDate(systemClock.now())
  const { data, isPending, isError, error, refetch, isFetching } = useBookings(selectedDate)
  const bookings = data ?? NO_BOOKINGS
  const rows = layoutRows(bookings)
  return (
    <section data-slot="bookings-table" className={cn('flex flex-col gap-4', className)} {...props}>
      <div>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          New booking
        </Button>
        <BookingDialog
          mode="create"
          open={createOpen}
          onOpenChange={setCreateOpen}
          date={selectedDate}
          existing={bookings}
          clock={systemClock}
          // TODO: replace with the real create mutation
          onSubmit={() => setCreateOpen(false)}
          onDelete={() => {}}
        />
      </div>
      {isPending && <output className="text-sm text-muted-foreground">Loading bookings…</output>}
      {isError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
          <p>{error instanceof ApiError ? error.message : 'Could not load bookings.'}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            Retry
          </Button>
        </div>
      )}
      {!isPending && !isError && bookings.length === 0 && (
        <p className="text-sm text-muted-foreground">No bookings for this day.</p>
      )}
      <div className="flex py-3">
        <div
          data-testid="time-gutter"
          aria-hidden="true"
          className="relative w-14 shrink-0"
          style={{ height: `calc(${SLOTS.length} * ${ROW_HEIGHT})` }}
        >
          {LABELS.map((label, index) => (
            <span
              key={label}
              className="absolute right-2 -translate-y-1/2 text-xs leading-none text-muted-foreground"
              style={{ top: `calc(${index} * ${ROW_HEIGHT})` }}
            >
              {label}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto rounded-md border border-border bg-surface">
          <table
            aria-label="Time slots for the selected day"
            className="w-full border-collapse text-left text-sm"
          >
            <tbody>
              {rows.map(({ slot, booking, covered }) => (
                <tr
                  key={slot.start}
                  className="border-b border-border last:border-b-0"
                  style={{ height: ROW_HEIGHT }}
                >
                  {booking ? (
                    <td
                      rowSpan={rowSpan(booking)}
                      className="border-l-4 border-accent bg-accent/10 px-4 py-1 align-top"
                    >
                      <span className="block text-xs text-text-muted">
                        {booking.start}–{booking.end}
                      </span>
                      {booking.title && (
                        <span className="block truncate font-medium">{booking.title}</span>
                      )}
                    </td>
                  ) : covered ? null : (
                    <td className="px-4">
                      <span className="sr-only">{slot.start}</span>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
