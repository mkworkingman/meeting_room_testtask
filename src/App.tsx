import { BookingsTable } from './features/bookings/BookingsTable'
import { DateNavigator } from './features/bookings/DateNavigator'
import { useUrlDate } from './features/bookings/hooks/useUrlDate'

function App() {
  const [date, setDate] = useUrlDate()

  return (
    <div className="min-h-screen bg-bg text-text">
      <main className="mx-auto flex max-w-3xl flex-col gap-6 p-4 sm:p-8">
        <h1 className="text-2xl font-semibold">Meeting room booking</h1>
        <DateNavigator date={date} onDateChange={setDate} />
        <BookingsTable date={date} />
      </main>
    </div>
  )
}

export default App
