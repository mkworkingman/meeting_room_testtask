import { BookingsTable } from './features/bookings/BookingsTable'
import { DateNavigator } from './features/bookings/DateNavigator'

const PLACEHOLDER_DATE = '2026-12-21'

function App() {
  return (
    <div className="min-h-screen bg-bg text-text">
      <main className="mx-auto flex max-w-3xl flex-col gap-6 p-4 sm:p-8">
        <h1 className="text-2xl font-semibold">Meeting room booking</h1>
        <DateNavigator date={PLACEHOLDER_DATE} />
        <BookingsTable date={PLACEHOLDER_DATE} />
      </main>
    </div>
  )
}

export default App
