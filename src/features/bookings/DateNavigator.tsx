import type * as React from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { addDays, formatDate } from '@/lib/time'
import { cn } from '@/lib/utils'

type DateNavigatorProps = React.ComponentProps<'div'> & {
  date: string
  onDateChange: (date: string) => void
}

export function DateNavigator({ date, onDateChange, className, ...props }: DateNavigatorProps) {
  return (
    <div
      data-slot="date-navigator"
      className={cn('flex flex-wrap items-center gap-2', className)}
      {...props}
    >
      <label htmlFor="date" className="text-sm font-medium text-text">
        Date
      </label>
      <Button type="button" variant="outline" onClick={() => onDateChange(addDays(date, -1))}>
        Prev. day
      </Button>
      <Input
        id="date"
        type="date"
        value={date}
        className="w-auto"
        onChange={(event) => {
          if (event.target.value) onDateChange(event.target.value)
        }}
      />
      <Button type="button" variant="outline" onClick={() => onDateChange(addDays(date, 1))}>
        Next. day
      </Button>
      <Button type="button" variant="outline" onClick={() => onDateChange(formatDate(new Date()))}>
        Today
      </Button>
    </div>
  )
}
