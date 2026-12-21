// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { BookingInput } from '@/lib/types'
import { BookingsTable } from './BookingsTable'
import { createTestApi } from './testApi'

const DAY = '2099-01-05'
const PAST_DAY = '2000-01-05'

// The table uses the system clock, so the mock server does too.
const api = createTestApi({ now: () => new Date() })

const slot = (overrides: Partial<BookingInput> = {}): BookingInput => ({
  date: DAY,
  start: '10:00',
  end: '11:00',
  ...overrides,
})

function renderTable(date = DAY) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <BookingsTable date={date} />
    </QueryClientProvider>,
  )
}

beforeAll(() => api.start())
afterAll(() => api.stop())
beforeEach(() => api.reset())
afterEach(() => cleanup())

const dialog = () => screen.getByRole('dialog')
const field = (name: string) => within(dialog()).getByLabelText(name) as HTMLInputElement

describe('create', () => {
  it('creates a booking, closes the dialog and shows it in the table', async () => {
    const user = userEvent.setup()
    renderTable()
    await screen.findByText('No bookings for this day.')
    await user.click(screen.getByRole('button', { name: 'New booking' }))
    await user.selectOptions(field('Start'), '10:00')
    await user.selectOptions(field('End'), '11:00')
    await user.type(field('Title (optional)'), 'Planning')
    await user.click(within(dialog()).getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await screen.findByText('Planning')).toBeTruthy()
    expect(api.storage.list(DAY)).toHaveLength(1)
  })

  it('on a 409 keeps the dialog open with the input, shows a message and refreshes the list', async () => {
    const user = userEvent.setup()
    renderTable()
    await screen.findByText('No bookings for this day.')
    await user.click(screen.getByRole('button', { name: 'New booking' }))
    await user.selectOptions(field('Start'), '10:00')
    await user.selectOptions(field('End'), '11:00')
    await user.type(field('Title (optional)'), 'My meeting')

    // Someone else takes the slot after the list was loaded: the UI still sees it as free.
    api.storage.create(slot({ start: '10:30', end: '11:30', title: 'Taken' }))
    await user.click(within(dialog()).getByRole('button', { name: 'Create' }))

    const alert = await within(dialog()).findByRole('alert')
    expect(alert.textContent).toContain('overlaps')
    // The form stays open and nothing the user entered is lost.
    expect(field('Start').value).toBe('10:00')
    expect(field('End').value).toBe('11:00')
    expect(field('Title (optional)').value).toBe('My meeting')
    // The list behind the dialog was refreshed with the booking that caused the conflict.
    expect(await screen.findByText('Taken')).toBeTruthy()
    // The refreshed list shows the slot is taken, so the same time cannot be sent again.
    expect(
      (within(dialog()).getByRole('button', { name: 'Create' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect(within(dialog()).getByRole('alert').textContent).toContain('overlaps')
    expect(api.storage.list(DAY)).toHaveLength(1)
  })

  it('on a 409 highlights the clashing booking only, and clears it when the dialog closes', async () => {
    const user = userEvent.setup()
    api.storage.create(slot({ start: '13:00', end: '14:00', title: 'Other' }))
    renderTable()
    await screen.findByText('Other')
    await user.click(screen.getByRole('button', { name: 'New booking' }))
    await user.selectOptions(field('Start'), '10:00')
    await user.selectOptions(field('End'), '11:00')
    api.storage.create(slot({ start: '10:30', end: '11:30', title: 'Taken' }))
    await user.click(within(dialog()).getByRole('button', { name: 'Create' }))

    const taken = (await screen.findByText('Taken')).closest('td')
    const other = screen.getByText('Other').closest('td')
    await waitFor(() => expect(taken?.hasAttribute('data-conflict')).toBe(true))
    expect(within(taken as HTMLElement).getByText('Clashes with your booking')).toBeTruthy()
    expect(other?.hasAttribute('data-conflict')).toBe(false)

    await user.click(within(dialog()).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(taken?.hasAttribute('data-conflict')).toBe(false)
  })

  it('after a 409 the user can fix the time and save', async () => {
    const user = userEvent.setup()
    renderTable()
    await screen.findByText('No bookings for this day.')
    await user.click(screen.getByRole('button', { name: 'New booking' }))
    await user.selectOptions(field('Start'), '10:00')
    await user.selectOptions(field('End'), '11:00')
    api.storage.create(slot({ title: 'Taken' }))
    await user.click(within(dialog()).getByRole('button', { name: 'Create' }))
    await within(dialog()).findByRole('alert')

    await user.selectOptions(field('Start'), '12:00')
    await user.selectOptions(field('End'), '13:00')
    await user.click(within(dialog()).getByRole('button', { name: 'Create' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.storage.list(DAY)).toHaveLength(2)
  })
})

describe('edit', () => {
  it('opens in edit mode with the booking data and saves it', async () => {
    const user = userEvent.setup()
    api.storage.create(slot({ title: 'Planning' }))
    renderTable()
    await screen.findByText('Planning')
    await user.click(screen.getByRole('button', { name: 'Edit booking 10:00–11:00' }))
    expect(screen.getByRole('dialog', { name: 'Edit booking' })).toBeTruthy()
    expect(field('Start').value).toBe('10:00')
    expect(field('Title (optional)').value).toBe('Planning')

    await user.selectOptions(field('End'), '11:30')
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.storage.list(DAY)[0]).toMatchObject({ end: '11:30' })
    expect(await screen.findByText(/10:00–11:30/)).toBeTruthy()
  })

  it('on a 409 keeps the dialog open with the edited input and refreshes the list', async () => {
    const user = userEvent.setup()
    api.storage.create(slot({ title: 'Mine' }))
    renderTable()
    await screen.findByText('Mine')
    await user.click(screen.getByRole('button', { name: 'Edit booking 10:00–11:00' }))
    await user.selectOptions(field('End'), '12:00')
    await user.clear(field('Title (optional)'))
    await user.type(field('Title (optional)'), 'Renamed')

    api.storage.create(slot({ start: '11:30', end: '12:30', title: 'Taken' }))
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }))

    const alert = await within(dialog()).findByRole('alert')
    expect(alert.textContent).toContain('overlaps')
    expect(screen.getByRole('dialog', { name: 'Edit booking' })).toBeTruthy()
    expect(field('Start').value).toBe('10:00')
    expect(field('End').value).toBe('12:00')
    expect(field('Title (optional)').value).toBe('Renamed')
    expect(await screen.findByText('Taken')).toBeTruthy()
    // The stored booking is unchanged.
    expect(api.storage.list(DAY).find((b) => b.title === 'Mine')).toMatchObject({ end: '11:00' })
  })
})

describe('edit when the booking is already gone', () => {
  it('keeps the form open with the input, shows a friendly message and refreshes the list', async () => {
    const user = userEvent.setup()
    const booking = api.storage.create(slot({ title: 'Mine' }))
    renderTable()
    await screen.findByText('Mine')
    await user.click(screen.getByRole('button', { name: 'Edit booking 10:00–11:00' }))
    await user.selectOptions(field('End'), '12:00')
    await user.clear(field('Title (optional)'))
    await user.type(field('Title (optional)'), 'Renamed')

    api.storage.remove(booking.id)
    await user.click(within(dialog()).getByRole('button', { name: 'Save' }))

    const alert = await within(dialog()).findByRole('alert')
    expect(alert.textContent).toBe(
      'This booking no longer exists. It was probably deleted by someone else.',
    )
    expect(screen.getByRole('dialog', { name: 'Edit booking' })).toBeTruthy()
    expect(field('End').value).toBe('12:00')
    expect(field('Title (optional)').value).toBe('Renamed')
    expect(await screen.findByText('No bookings for this day.')).toBeTruthy()
  })
})

describe('delete', () => {
  it('asks for confirmation, then deletes, closes the dialog and updates the table', async () => {
    const user = userEvent.setup()
    api.storage.create(slot({ title: 'Planning' }))
    renderTable()
    await screen.findByText('Planning')
    await user.click(screen.getByRole('button', { name: 'Delete booking 10:00–11:00' }))
    expect(screen.getByRole('dialog', { name: 'Delete booking' })).toBeTruthy()
    expect(api.storage.list(DAY)).toHaveLength(1)

    await user.click(within(dialog()).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await screen.findByText('No bookings for this day.')).toBeTruthy()
    expect(api.storage.list(DAY)).toHaveLength(0)
  })

  it('closes the dialog without an error when the booking is already gone', async () => {
    const user = userEvent.setup()
    const booking = api.storage.create(slot({ title: 'Planning' }))
    renderTable()
    await screen.findByText('Planning')
    await user.click(screen.getByRole('button', { name: 'Delete booking 10:00–11:00' }))
    api.storage.remove(booking.id)
    await user.click(within(dialog()).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await screen.findByText('No bookings for this day.')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('read-only bookings', () => {
  it('has no edit or delete buttons for a booking on a past date', async () => {
    api.storage.create(slot({ date: PAST_DAY, title: 'Old' }))
    renderTable(PAST_DAY)
    await screen.findByText('Old')
    expect(screen.queryByRole('button', { name: /^Edit booking/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Delete booking/ })).toBeNull()
  })

  it('has edit and delete buttons for a future booking', async () => {
    api.storage.create(slot({ title: 'Later' }))
    renderTable()
    await screen.findByText('Later')
    expect(screen.getByRole('button', { name: 'Edit booking 10:00–11:00' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Delete booking 10:00–11:00' })).toBeTruthy()
  })
})
