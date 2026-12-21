import { useId, useRef, useState, type ReactNode, type SyntheticEvent } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { mapViolation } from '@/lib/errors'
import { canModify, isSlotInPast, normalizeBookingInput, validateBooking } from '@/lib/rules'
import { generateSlots } from '@/lib/time'
import type { Booking, BookingInput, Clock } from '@/lib/types'

const SLOTS = generateSlots()
const READ_ONLY_MESSAGE = mapViolation({ rule: 'READ_ONLY' }).message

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
          <DeleteBody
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

function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  )
}

type DeleteBodyProps = Pick<BookingDialogProps, 'booking' | 'clock' | 'isPending' | 'error'> & {
  onCancel: () => void
  onDelete: () => void
}

function DeleteBody({ booking, clock, isPending, error, onCancel, onDelete }: DeleteBodyProps) {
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

type BookingFormProps = Pick<
  BookingDialogProps,
  'date' | 'booking' | 'existing' | 'clock' | 'isPending' | 'error' | 'onSubmit'
> & {
  mode: 'create' | 'edit'
  actionLabel: string
  onCancel: () => void
}

function defaultStart(date: string, clock: Clock): string {
  const free = SLOTS.find((slot) => !isSlotInPast(date, slot.start, clock))
  return (free ?? SLOTS[0]).start
}

function nextEnd(start: string): string {
  return SLOTS.find((slot) => slot.start === start)?.end ?? SLOTS[0].end
}

function isSameInput(a: BookingInput, b: BookingInput | null): boolean {
  return (
    b !== null && a.date === b.date && a.start === b.start && a.end === b.end && a.title === b.title
  )
}

function BookingForm({
  mode,
  date,
  booking,
  existing,
  clock,
  isPending = false,
  error,
  actionLabel,
  onCancel,
  onSubmit,
}: BookingFormProps) {
  const id = useId()
  const [start, setStart] = useState(() => booking?.start ?? defaultStart(date, clock))
  const [end, setEnd] = useState(() => booking?.end ?? nextEnd(start))
  const [title, setTitle] = useState(booking?.title ?? '')
  const [attempted, setAttempted] = useState(false)
  // The input that was just sent. The list refresh that follows a save contains it, so it would
  // otherwise be reported as an overlap with itself while the dialog is still closing.
  const [submitted, setSubmitted] = useState<BookingInput | null>(null)

  const readOnly = mode === 'edit' && booking !== undefined && !canModify(booking, clock)
  const input: BookingInput = normalizeBookingInput({
    date,
    start,
    end,
    ...(title.trim() ? { title: title.trim() } : {}),
  })
  const violation = validateBooking(input, {
    existing,
    clock,
    excludeId: mode === 'edit' ? booking?.id : undefined,
  })
  const localError = readOnly
    ? READ_ONLY_MESSAGE
    : attempted && violation && !isSameInput(input, submitted)
      ? mapViolation(violation).message
      : null
  const message = localError ?? error
  const errorId = `${id}-error`

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    setAttempted(true)
    if (violation || readOnly) return
    setSubmitted(input)
    onSubmit(input)
  }

  function handleStartChange(value: string) {
    setStart(value)
    if (end <= value) setEnd(nextEnd(value))
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Date: <span className="text-foreground">{date}</span>
      </p>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-start`}>Start</Label>
          <NativeSelect
            id={`${id}-start`}
            className="w-full"
            value={start}
            disabled={isPending || readOnly}
            aria-invalid={localError ? true : undefined}
            aria-describedby={message ? errorId : undefined}
            onChange={(event) => handleStartChange(event.target.value)}
          >
            {SLOTS.map((slot) => (
              <NativeSelectOption
                key={slot.start}
                value={slot.start}
                disabled={isSlotInPast(date, slot.start, clock) && slot.start !== booking?.start}
              >
                {slot.start}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-end`}>End</Label>
          <NativeSelect
            id={`${id}-end`}
            className="w-full"
            value={end}
            disabled={isPending || readOnly}
            aria-invalid={localError ? true : undefined}
            aria-describedby={message ? errorId : undefined}
            onChange={(event) => setEnd(event.target.value)}
          >
            {SLOTS.map((slot) => (
              <NativeSelectOption key={slot.end} value={slot.end}>
                {slot.end}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-title`}>Title (optional)</Label>
        <Input
          id={`${id}-title`}
          value={title}
          maxLength={100}
          disabled={isPending || readOnly}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>
      <div id={errorId}>{message && <ErrorMessage>{message}</ErrorMessage>}</div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || readOnly}>
          {isPending ? 'Saving…' : actionLabel}
        </Button>
      </DialogFooter>
    </form>
  )
}
