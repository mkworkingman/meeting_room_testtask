import { Loader2Icon } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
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
import { canCreateOn, canModify } from '@/lib/rules'
import type { Booking, BookingInput } from '@/lib/types'
import { BookingDialog, type BookingDialogMode } from './BookingDialog'
import { useBookings } from './hooks/useBookings'
import { useClock } from './hooks/useClock'
import { useCreateBooking, useDeleteBooking, useUpdateBooking } from './hooks/useBookingMutations'

const ROW_HEIGHT = '3rem'
const SLOTS = generateSlots()
const LABELS = [...SLOTS.map((slot) => slot.start), WORK_DAY_END]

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

type BookingsTableProps = ComponentProps<'section'> & {
  /** Selected day, `YYYY-MM-DD`. Defaults to today. */
  date?: string
}

type DialogState = { mode: BookingDialogMode; booking?: Booking }

const NOT_FOUND_MESSAGE = 'This booking no longer exists. It was probably deleted by someone else.'

function errorMessage(error: unknown): string | null {
  if (!error) return null
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.'
  return error.code === 'NOT_FOUND' ? NOT_FOUND_MESSAGE : error.message
}

export function BookingsTable({ className, date, ...props }: BookingsTableProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialog, setDialog] = useState<DialogState>({ mode: 'create' })
  const clock = useClock()
  const selectedDate = date ?? formatDate(clock.now())
  const { data, isPending, isError, error, refetch, isFetching } = useBookings(selectedDate)
  const bookings = data ?? NO_BOOKINGS
  const rows = layoutRows(bookings)

  const create = useCreateBooking()
  const update = useUpdateBooking()
  const remove = useDeleteBooking()
  const active = { create, edit: update, delete: remove }[dialog.mode]
  // The clashing booking is highlighted only while the dialog with the error is open.
  const conflictId =
    dialogOpen && active.error instanceof ApiError ? active.error.conflictId : undefined

  function openDialog(next: DialogState) {
    create.reset()
    update.reset()
    remove.reset()
    setDialog(next)
    setDialogOpen(true)
  }

  // A pending request keeps the dialog open; so does a failed one (the error is shown inside).
  const closeDialog = () => setDialogOpen(false)

  function handleOpenChange(open: boolean) {
    if (open) setDialogOpen(true)
    else if (!active.isPending) closeDialog()
  }

  function handleSubmit(input: BookingInput) {
    if (dialog.mode === 'edit' && dialog.booking) {
      update.mutate({ booking: dialog.booking, input }, { onSuccess: closeDialog })
    } else {
      create.mutate(input, { onSuccess: closeDialog })
    }
  }

  function handleDelete() {
    if (dialog.booking) remove.mutate(dialog.booking, { onSuccess: closeDialog })
  }

  return (
    <section data-slot="bookings-table" className={cn('flex flex-col gap-4', className)} {...props}>
      <div>
        <Button
          type="button"
          disabled={!canCreateOn(selectedDate, clock)}
          onClick={() => openDialog({ mode: 'create' })}
        >
          New booking
        </Button>
        <BookingDialog
          mode={dialog.mode}
          open={dialogOpen}
          onOpenChange={handleOpenChange}
          date={selectedDate}
          booking={dialog.booking}
          existing={bookings}
          clock={clock}
          isPending={active.isPending}
          error={errorMessage(active.error)}
          onSubmit={handleSubmit}
          onDelete={handleDelete}
        />
      </div>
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
      <div data-testid="table-container" aria-busy={isPending} className="relative">
        {isPending && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2">
            <Loader2Icon aria-hidden="true" className="size-8 animate-spin text-muted-foreground" />
            <output className="text-sm text-muted-foreground">Loading. Please wait.</output>
          </div>
        )}
        <div
          inert={isPending}
          className={cn('flex py-3', isPending && 'pointer-events-none opacity-50 grayscale')}
        >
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
                        data-conflict={booking.id === conflictId || undefined}
                        className={cn(
                          'border-l-4 border-accent bg-accent/10 px-4 py-1 align-top',
                          booking.id === conflictId &&
                            'border-destructive bg-destructive/10 ring-2 ring-inset ring-destructive',
                        )}
                      >
                        {booking.id === conflictId && (
                          <span className="block text-xs font-medium text-destructive">
                            Clashes with your booking
                          </span>
                        )}
                        <span className="block text-xs text-text-muted">
                          {booking.start}–{booking.end}
                        </span>
                        {booking.title && (
                          <span className="block truncate font-medium">{booking.title}</span>
                        )}
                        {canModify(booking, clock) && (
                          <span className="mt-1 flex gap-2">
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              aria-label={`Edit booking ${booking.start}–${booking.end}`}
                              onClick={() => openDialog({ mode: 'edit', booking })}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              aria-label={`Delete booking ${booking.start}–${booking.end}`}
                              onClick={() => openDialog({ mode: 'delete', booking })}
                            >
                              Delete
                            </Button>
                          </span>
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
      </div>
    </section>
  )
}
