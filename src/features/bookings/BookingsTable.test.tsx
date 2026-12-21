// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { BookingsTable } from './BookingsTable'

afterEach(cleanup)

describe('BookingsTable', () => {
  it('lists every 30-minute slot of the working day, without a slot starting at closing time', () => {
    render(<BookingsTable />)
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows).toHaveLength(18)
    expect(rows[0]?.textContent).toBe('09:00')
    expect(rows[17]?.textContent).toBe('17:30')
  })

  it('shows time labels in a gutter outside the table, including closing time', () => {
    render(<BookingsTable />)
    const gutter = screen.getByTestId('time-gutter')
    const labels = within(gutter).getAllByText(/^\d{2}:\d{2}$/)
    expect(labels).toHaveLength(19)
    expect(labels[0]?.textContent).toBe('09:00')
    expect(labels[18]?.textContent).toBe('18:00')
    expect(within(screen.getByRole('table')).queryByText('18:00')).toBeNull()
  })

  it('exposes the table with an accessible name', () => {
    render(<BookingsTable />)
    expect(screen.getByRole('table', { name: 'Time slots for the selected day' })).toBeTruthy()
  })

  it('reaches the New booking button with the keyboard', async () => {
    const user = userEvent.setup()
    render(<BookingsTable />)
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'New booking' }))
  })

  it('opens the new booking dialog on button click and closes it with Escape', async () => {
    const user = userEvent.setup()
    render(<BookingsTable date="2099-01-05" />)
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'New booking' }))
    expect(screen.getByRole('dialog', { name: 'New booking' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('returns focus to the New booking button when the dialog opened by keyboard is closed', async () => {
    const user = userEvent.setup()
    render(<BookingsTable date="2099-01-05" />)
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'New booking' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'New booking' })),
    )
  })

  it('sets data-slot, merges className last and spreads props on the root', () => {
    render(<BookingsTable className="extra" data-testid="root" />)
    const root = screen.getByTestId('root')
    expect(root.dataset.slot).toBe('bookings-table')
    expect(root.className).toContain('flex')
    expect(root.className).toContain('extra')
  })
})
