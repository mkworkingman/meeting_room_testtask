type DateNavigatorProps = {
  date: string
}

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const buttonClass = `rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:border-accent ${focusRing}`

export function DateNavigator({ date }: DateNavigatorProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="date" className="text-sm font-medium text-text">
        Date
      </label>
      <button
        type="button"
        aria-label="Previous day"
        className={buttonClass}
        onClick={() => {
          // TODO: replace with real handler in hooks step
          // oxlint-disable-next-line no-console
          console.log('previous day')
        }}
      >
        ←
      </button>
      <input
        id="date"
        type="date"
        defaultValue={date}
        className={`rounded-md border border-border bg-surface px-3 py-2 text-sm text-text ${focusRing}`}
        onChange={(event) => {
          // TODO: replace with real handler in hooks step
          // oxlint-disable-next-line no-console
          console.log('date changed', event.target.value)
        }}
      />
      <button
        type="button"
        aria-label="Next day"
        className={buttonClass}
        onClick={() => {
          // TODO: replace with real handler in hooks step
          // oxlint-disable-next-line no-console
          console.log('next day')
        }}
      >
        →
      </button>
      <button
        type="button"
        className={buttonClass}
        onClick={() => {
          // TODO: replace with real handler in hooks step
          // oxlint-disable-next-line no-console
          console.log('today')
        }}
      >
        Today
      </button>
    </div>
  )
}
