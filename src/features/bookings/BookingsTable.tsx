import * as React from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatDate, generateSlots, WORK_DAY_END } from '@/lib/time'
import type { Clock } from '@/lib/types'
import { BookingDialog } from './BookingDialog'

const ROW_HEIGHT = '3rem'
const SLOTS = generateSlots()
const LABELS = [...SLOTS.map((slot) => slot.start), WORK_DAY_END]

const systemClock: Clock = { now: () => new Date() }

type BookingsTableProps = React.ComponentProps<'section'> & {
  /** Selected day, `YYYY-MM-DD`. Defaults to today. */
  date?: string
}

export function BookingsTable({ className, date, ...props }: BookingsTableProps) {
  const [createOpen, setCreateOpen] = React.useState(false)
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
          date={date ?? formatDate(systemClock.now())}
          existing={[]}
          clock={systemClock}
          // TODO: replace with real create mutation and bookings list in hooks step
          onSubmit={() => setCreateOpen(false)}
          onDelete={() => {}}
        />
      </div>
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
              {SLOTS.map((slot) => (
                <tr
                  key={slot.start}
                  className="border-b border-border last:border-b-0"
                  style={{ height: ROW_HEIGHT }}
                >
                  <td className="px-4">
                    <span className="sr-only">{slot.start}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
