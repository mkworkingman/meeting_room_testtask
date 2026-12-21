// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listBookings } from '@/api/bookings'
import { ApiError } from '@/api/errors'
import type { Booking } from '@/lib/types'
import { BookingsTable } from './BookingsTable'

vi.mock('@/api/bookings', () => ({ listBookings: vi.fn<typeof listBookings>() }))

const listMock = vi.mocked(listBookings)

const booking = (overrides: Partial<Booking> = {}): Booking => ({
  id: 'b1',
  date: '2099-01-05',
  start: '10:00',
  end: '11:00',
  title: 'Planning',
  ...overrides,
})

function createClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

function ui(props: ComponentProps<typeof BookingsTable>, client: QueryClient) {
  return (
    <QueryClientProvider client={client}>
      <BookingsTable {...props} />
    </QueryClientProvider>
  )
}

function renderTable(props: ComponentProps<typeof BookingsTable> = {}) {
  const client = createClient()
  const view = render(ui(props, client))
  return {
    ...view,
    rerenderTable: (next: ComponentProps<typeof BookingsTable>) => view.rerender(ui(next, client)),
  }
}

beforeEach(() => {
  listMock.mockResolvedValue([])
})

afterEach(() => {
  cleanup()
  listMock.mockReset()
})

describe('BookingsTable', () => {
  it('disables New booking on past dates and enables it on future ones', () => {
    const { unmount } = renderTable({ date: '2000-01-05' })
    expect(
      (screen.getByRole('button', { name: 'New booking' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    unmount()
    renderTable({ date: '2099-01-05' })
    expect(
      (screen.getByRole('button', { name: 'New booking' }) as HTMLButtonElement).disabled,
    ).toBe(false)
  })

  it('lists every 30-minute slot of the working day, without a slot starting at closing time', () => {
    renderTable()
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows).toHaveLength(18)
    expect(rows[0]?.textContent).toBe('09:00')
    expect(rows[17]?.textContent).toBe('17:30')
  })

  it('shows time labels in a gutter outside the table, including closing time', () => {
    renderTable()
    const gutter = screen.getByTestId('time-gutter')
    const labels = within(gutter).getAllByText(/^\d{2}:\d{2}$/)
    expect(labels).toHaveLength(19)
    expect(labels[0]?.textContent).toBe('09:00')
    expect(labels[18]?.textContent).toBe('18:00')
    expect(within(screen.getByRole('table')).queryByText('18:00')).toBeNull()
  })

  it('exposes the table with an accessible name', () => {
    renderTable()
    expect(screen.getByRole('table', { name: 'Time slots for the selected day' })).toBeTruthy()
  })

  it('reaches the New booking button with the keyboard', async () => {
    const user = userEvent.setup()
    renderTable()
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'New booking' }))
  })

  it('opens the new booking dialog on button click and closes it with Escape', async () => {
    const user = userEvent.setup()
    renderTable({ date: '2099-01-05' })
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'New booking' }))
    expect(screen.getByRole('dialog', { name: 'New booking' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('returns focus to the New booking button when the dialog opened by keyboard is closed', async () => {
    const user = userEvent.setup()
    renderTable({ date: '2099-01-05' })
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'New booking' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'New booking' })),
    )
  })

  describe('loading bookings', () => {
    it('shows a spinner over the table while the request is pending', () => {
      listMock.mockReturnValue(new Promise(() => {}))
      renderTable({ date: '2099-01-05' })
      expect(screen.getByRole('status').textContent).toBe('Loading. Please wait.')
      const container = screen.getByTestId('table-container')
      expect(container.getAttribute('aria-busy')).toBe('true')
      expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
      // The table stays rendered, so the layout keeps its height.
      expect(within(container).getByRole('table', { hidden: true })).toBeTruthy()
      expect(screen.queryByText('No bookings for this day.')).toBeNull()
    })

    it('removes the busy state and spinner once bookings are loaded', async () => {
      renderTable({ date: '2099-01-05' })
      await screen.findByText('No bookings for this day.')
      expect(screen.getByTestId('table-container').getAttribute('aria-busy')).toBe('false')
      expect(screen.queryByRole('status')).toBeNull()
    })

    it('requests the bookings of the selected date', async () => {
      renderTable({ date: '2099-01-05' })
      await waitFor(() => expect(listMock).toHaveBeenCalledTimes(1))
      expect(listMock.mock.calls[0]?.[0]).toBe('2099-01-05')
    })

    it('shows an empty state when the day has no bookings', async () => {
      renderTable({ date: '2099-01-05' })
      expect(await screen.findByText('No bookings for this day.')).toBeTruthy()
      expect(screen.queryByRole('status')).toBeNull()
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('shows an error with a Retry button that loads again', async () => {
      const user = userEvent.setup()
      listMock.mockRejectedValueOnce(new ApiError('SERVER', 'Server is down.'))
      renderTable({ date: '2099-01-05' })
      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toContain('Server is down.')
      expect(screen.queryByText('No bookings for this day.')).toBeNull()

      listMock.mockResolvedValue([booking()])
      await user.click(within(alert).getByRole('button', { name: 'Retry' }))
      expect(await screen.findByText('Planning')).toBeTruthy()
      expect(screen.queryByRole('alert')).toBeNull()
      expect(listMock).toHaveBeenCalledTimes(2)
    })

    it('falls back to a generic message for a non-API error', async () => {
      listMock.mockRejectedValueOnce(new Error('weird'))
      renderTable({ date: '2099-01-05' })
      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toContain('Could not load bookings')
    })

    it('fetches again when the date changes and shows that day', async () => {
      listMock.mockImplementation(async (date) =>
        date === '2099-01-05' ? [booking({ title: 'Monday sync' })] : [],
      )
      const { rerenderTable } = renderTable({ date: '2099-01-05' })
      expect(await screen.findByText('Monday sync')).toBeTruthy()

      rerenderTable({ date: '2099-01-06' })
      await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2))
      expect(listMock.mock.calls[1]?.[0]).toBe('2099-01-06')
      await waitFor(() => expect(screen.queryByText('Monday sync')).toBeNull())
      expect(await screen.findByText('No bookings for this day.')).toBeTruthy()
    })
  })

  describe('bookings in the time grid', () => {
    it('renders a booking as one cell spanning its 30-minute rows', async () => {
      listMock.mockResolvedValue([booking({ start: '10:00', end: '11:30' })])
      renderTable({ date: '2099-01-05' })
      const cell = (await screen.findByText('Planning')).closest('td')
      expect(cell?.rowSpan).toBe(3)
      expect(cell?.textContent).toContain('10:00')
      expect(cell?.textContent).toContain('11:30')
      const rows = within(screen.getByRole('table')).getAllByRole('row')
      expect(rows).toHaveLength(18)
      // 10:00, 10:30 and 11:00 share the booking cell: only the first of them holds it.
      expect(within(rows[2]!).getAllByRole('cell')).toHaveLength(1)
      expect(within(rows[3]!).queryAllByRole('cell')).toHaveLength(0)
      expect(within(rows[4]!).queryAllByRole('cell')).toHaveLength(0)
      expect(within(rows[5]!).getAllByRole('cell')).toHaveLength(1)
    })

    it('renders adjacent bookings in their own cells', async () => {
      listMock.mockResolvedValue([
        booking({ id: 'a', start: '09:00', end: '10:00', title: 'First' }),
        booking({ id: 'b', start: '10:00', end: '10:30', title: 'Second' }),
      ])
      renderTable({ date: '2099-01-05' })
      expect((await screen.findByText('First')).closest('td')?.rowSpan).toBe(2)
      expect(screen.getByText('Second').closest('td')?.rowSpan).toBe(1)
    })

    it('renders a booking without a title', async () => {
      listMock.mockResolvedValue([booking({ title: undefined })])
      renderTable({ date: '2099-01-05' })
      expect(await screen.findByText(/10:00.*11:00/)).toBeTruthy()
    })

    it('passes the loaded bookings to the dialog as existing', async () => {
      const user = userEvent.setup()
      listMock.mockResolvedValue([booking({ start: '09:00', end: '18:00' })])
      renderTable({ date: '2099-01-05' })
      await screen.findByText('Planning')
      await user.click(screen.getByRole('button', { name: 'New booking' }))
      // The whole day is booked, so the dialog falls back to 09:00-09:30, which overlaps.
      await user.click(screen.getByRole('button', { name: 'Create' }))
      expect((await screen.findByRole('alert')).textContent).toContain('overlaps')
    })
  })

  it('sets data-slot, merges className last and spreads props on the root', () => {
    render(
      <QueryClientProvider client={createClient()}>
        <BookingsTable className="extra" data-testid="root" />
      </QueryClientProvider>,
    )
    const root = screen.getByTestId('root')
    expect(root.dataset.slot).toBe('bookings-table')
    expect(root.className).toContain('flex')
    expect(root.className).toContain('extra')
  })
})
