// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatDate } from '@/lib/time'
import { DateNavigator } from './DateNavigator'

afterEach(cleanup)

describe('DateNavigator', () => {
  it('shows the given date in an input labelled "Date"', () => {
    render(<DateNavigator date="2026-12-21" onDateChange={() => {}} />)
    expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe('2026-12-21')
  })

  it('renders the navigation buttons', () => {
    render(<DateNavigator date="2026-12-21" onDateChange={() => {}} />)
    for (const name of ['Prev. day', 'Next. day', 'Today']) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
  })

  it('moves focus through the controls in visual order with Tab', async () => {
    const user = userEvent.setup()
    render(<DateNavigator date="2026-12-21" onDateChange={() => {}} />)
    const order = [
      screen.getByRole('button', { name: 'Prev. day' }),
      screen.getByLabelText('Date'),
      screen.getByRole('button', { name: 'Next. day' }),
      screen.getByRole('button', { name: 'Today' }),
    ]
    for (const element of order) {
      await user.tab()
      expect(document.activeElement).toBe(element)
    }
  })

  it('calls onDateChange with the adjacent dates and today', async () => {
    const user = userEvent.setup()
    const onDateChange = vi.fn<(date: string) => void>()
    render(<DateNavigator date="2026-12-31" onDateChange={onDateChange} />)
    await user.click(screen.getByRole('button', { name: 'Prev. day' }))
    expect(onDateChange).toHaveBeenLastCalledWith('2026-12-30')
    await user.click(screen.getByRole('button', { name: 'Next. day' }))
    expect(onDateChange).toHaveBeenLastCalledWith('2027-01-01')
    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(onDateChange).toHaveBeenLastCalledWith(formatDate(new Date()))
  })

  it('calls onDateChange when a date is typed, and ignores a cleared input', async () => {
    const user = userEvent.setup()
    const onDateChange = vi.fn<(date: string) => void>()
    render(<DateNavigator date="2026-12-21" onDateChange={onDateChange} />)
    const input = screen.getByLabelText('Date')
    fireEvent.change(input, { target: { value: '2026-12-25' } })
    expect(onDateChange).toHaveBeenLastCalledWith('2026-12-25')
    onDateChange.mockClear()
    await user.clear(input)
    expect(onDateChange).not.toHaveBeenCalled()
  })

  it('sets data-slot, merges className last and spreads props on the root', () => {
    render(
      <DateNavigator
        date="2026-12-21"
        onDateChange={() => {}}
        className="extra"
        data-testid="root"
      />,
    )
    const root = screen.getByTestId('root')
    expect(root.dataset.slot).toBe('date-navigator')
    expect(root.className).toContain('flex')
    expect(root.className).toContain('extra')
  })
})
