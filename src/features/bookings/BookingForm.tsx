import { useId } from 'react'
import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { generateSlots } from '@/lib/time'
import { ErrorMessage } from './ErrorMessage'
import { useBookingForm, type UseBookingFormParams } from './hooks/useBookingForm'

const SLOTS = generateSlots()
// Times that make a valid booking with the other selected time.
const AVAILABLE_CLASS = 'bg-emerald-100 font-semibold text-emerald-950'

type BookingFormProps = UseBookingFormParams & {
  isPending?: boolean
  actionLabel: string
  onCancel: () => void
}

export function BookingForm({
  isPending = false,
  actionLabel,
  onCancel,
  ...params
}: BookingFormProps) {
  const id = useId()
  const { date } = params
  const {
    start,
    end,
    title,
    setEnd,
    setTitle,
    handleStartChange,
    handleSubmit,
    readOnly,
    canSubmit,
    availableStarts,
    availableEnds,
    localError,
    message,
  } = useBookingForm(params)
  const errorId = `${id}-error`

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
                data-available={availableStarts.includes(slot.start) || undefined}
                className={availableStarts.includes(slot.start) ? AVAILABLE_CLASS : undefined}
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
              <NativeSelectOption
                key={slot.end}
                value={slot.end}
                data-available={availableEnds.includes(slot.end) || undefined}
                className={availableEnds.includes(slot.end) ? AVAILABLE_CLASS : undefined}
              >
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
        <Button type="submit" disabled={isPending || !canSubmit}>
          {isPending ? 'Saving…' : actionLabel}
        </Button>
      </DialogFooter>
    </form>
  )
}
