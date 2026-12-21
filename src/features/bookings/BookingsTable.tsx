import type * as React from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { generateSlots } from '@/lib/time'

const SLOTS = generateSlots()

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
      <div className="overflow-x-auto rounded-md border border-border bg-surface">
        <table
          aria-label="Time slots for the selected day"
          className="w-full border-collapse text-left text-sm"
        >
          <tbody>
            {SLOTS.map((slot) => (
              <tr key={slot.start} className="border-b border-border last:border-b-0">
                <td className="px-4 py-3">{slot.start}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
