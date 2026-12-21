import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type DateNavigatorProps = {
  date: string
}

export function DateNavigator({ date }: DateNavigatorProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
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
