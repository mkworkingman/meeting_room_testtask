export function BookingsTable() {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <button
          type="button"
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-surface hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={() => {
            // TODO: replace with real handler in hooks step
            // oxlint-disable-next-line no-console
            console.log('new booking')
          }}
        >
          New booking
        </button>
      </div>
      <div className="overflow-x-auto rounded-md border border-border bg-surface">
        <table className="w-full min-w-xl border-collapse text-left text-sm">
          <caption className="p-3 text-left text-sm text-text-muted">
            Bookings for the selected day
          </caption>
          <thead className="border-y border-border text-text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Time
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Title
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={3} className="px-4 py-8 text-center text-text-muted">
                No bookings for this day
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}
