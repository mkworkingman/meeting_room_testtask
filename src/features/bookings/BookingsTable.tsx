import { Button } from '@/components/ui/button'

const FIRST_SLOT_MINUTES = 9 * 60
const LAST_SLOT_MINUTES = 18 * 60
const STEP_MINUTES = 30

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

const TIME_SLOTS: string[] = []
for (let m = FIRST_SLOT_MINUTES; m <= LAST_SLOT_MINUTES; m += STEP_MINUTES) {
  TIME_SLOTS.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`)
}

export function BookingsTable() {
  return (
    <section className="flex flex-col gap-4">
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
            {TIME_SLOTS.map((time) => (
              <tr key={time} className="border-b border-border last:border-b-0">
                <td className="px-4 py-3">{time}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
