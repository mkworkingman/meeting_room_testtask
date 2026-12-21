import type * as React from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type DateNavigatorProps = React.ComponentProps<'div'> & {
  date: string
}

export function DateNavigator({ date, className, ...props }: DateNavigatorProps) {
  return (
    <div
      data-slot="date-navigator"
      className={cn('flex flex-wrap items-center gap-2', className)}
      {...props}
    >
      <label htmlFor="date" className="text-sm font-medium text-text">
        Date
      </label>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          // TODO: replace with real handler in hooks step
          // oxlint-disable-next-line no-console
          console.log('previous day')
        }}
      >
        Prev. day
      </Button>
      <Input
        id="date"
        type="date"
        defaultValue={date}
        className="w-auto"
        onChange={(event) => {
          // TODO: replace with real handler in hooks step
          // oxlint-disable-next-line no-console
          console.log('date changed', event.target.value)
        }}
      />
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          // TODO: replace with real handler in hooks step
          // oxlint-disable-next-line no-console
          console.log('next day')
        }}
      >
        Next. day
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          // TODO: replace with real handler in hooks step
          // oxlint-disable-next-line no-console
          console.log('today')
        }}
      >
        Today
      </Button>
    </div>
  )
}
