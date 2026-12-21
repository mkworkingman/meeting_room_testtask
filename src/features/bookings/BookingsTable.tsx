import type * as React from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { generateSlots, WORK_DAY_END } from '@/lib/time'

const ROW_HEIGHT = '3rem'
const SLOTS = generateSlots()
const LABELS = [...SLOTS.map((slot) => slot.start), WORK_DAY_END]

type BookingsTableProps = React.ComponentProps<'section'>

export function BookingsTable({ className, ...props }: BookingsTableProps) {
  return (
    <section data-slot="bookings-table" className={cn('flex flex-col gap-4', className)} {...props}>
      <div>
        <Button
          type="button"
          onClick={() => {
            // TODO: replace with real handler in hooks step
            // oxlint-disable-next-line no-console
            console.log('new booking')
          }}
        >
          New booking
        </Button>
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
