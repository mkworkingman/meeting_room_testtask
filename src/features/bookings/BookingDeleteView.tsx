import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'
import { mapViolation } from '@/lib/errors'
import { canModify } from '@/lib/rules'
import type { Booking, Clock } from '@/lib/types'
import { ErrorMessage } from './ErrorMessage'

const READ_ONLY_MESSAGE = mapViolation({ rule: 'READ_ONLY' }).message

type BookingDeleteViewProps = {
  booking?: Booking
  clock: Clock
  isPending?: boolean
  error?: string | null
  onCancel: () => void
  onDelete: () => void
}

export function BookingDeleteView({
  booking,
  clock,
  isPending,
  error,
  onCancel,
  onDelete,
}: BookingDeleteViewProps) {
  const readOnly = booking !== undefined && !canModify(booking, clock)
  const message = readOnly ? READ_ONLY_MESSAGE : error
  return (
    <>
      {booking && (
        <p className="text-sm">
          Delete the booking {booking.start}-{booking.end} on {booking.date}
          {booking.title ? ` "${booking.title}"` : ''}?
        </p>
      )}
      {message && <ErrorMessage>{message}</ErrorMessage>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="destructive"
          onClick={onDelete}
          disabled={isPending || readOnly || !booking}
        >
          {isPending ? 'Deleting…' : 'Delete'}
        </Button>
      </DialogFooter>
    </>
  )
}
