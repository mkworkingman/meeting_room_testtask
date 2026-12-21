import { useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Booking, BookingInput, Clock } from '@/lib/types'
import { BookingDeleteView } from './BookingDeleteView'
import { BookingForm } from './BookingForm'

export type BookingDialogMode = 'create' | 'edit' | 'delete'

export type BookingDialogProps = {
  mode: BookingDialogMode
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Selected day, `YYYY-MM-DD`. */
  date: string
  /** The booking being edited or deleted. Required for `edit` and `delete`. */
  booking?: Booking
  /** Bookings of the selected day, used for the overlap check. */
  existing: readonly Booking[]
  clock: Clock
  /** A request is in flight: controls are disabled. */
  isPending?: boolean
  /** Message from the last failed request (e.g. 409). Shown without closing the dialog. */
  error?: string | null
  onSubmit: (input: BookingInput) => void
  onDelete: () => void
}

const COPY: Record<BookingDialogMode, { title: string; description: string; action: string }> = {
  create: {
    title: 'New booking',
    description: 'Choose a start and end time. Working hours are 09:00-18:00.',
    action: 'Create',
  },
  edit: {
    title: 'Edit booking',
    description: 'Change the time or title of this booking.',
    action: 'Save',
  },
  delete: {
    title: 'Delete booking',
    description: 'This cannot be undone.',
    action: 'Delete',
  },
}

export function BookingDialog({
  mode,
  open,
  onOpenChange,
  date,
  booking,
  existing,
  clock,
  isPending = false,
  error,
  onSubmit,
  onDelete,
}: BookingDialogProps) {
  const copy = COPY[mode]
  // The dialog is controlled and has no Radix Trigger, so Radix cannot restore focus on its own.
  const openerRef = useRef<HTMLElement | null>(null)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-slot="booking-dialog"
        showCloseButton={!isPending}
        onOpenAutoFocus={() => {
          openerRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          openerRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        {mode === 'delete' ? (
          <BookingDeleteView
            booking={booking}
            clock={clock}
            isPending={isPending}
            error={error}
            onCancel={() => onOpenChange(false)}
            onDelete={onDelete}
          />
        ) : (
          // Mounted only while open, so the fields reset on each open and are kept after an error.
          <BookingForm
            mode={mode}
            date={date}
            booking={booking}
            existing={existing}
            clock={clock}
            isPending={isPending}
            error={error}
            actionLabel={copy.action}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
