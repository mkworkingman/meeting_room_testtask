// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { DateNavigator } from './DateNavigator'

afterEach(cleanup)

describe('DateNavigator', () => {
  it('shows the given date in an input labelled "Date"', () => {
    render(<DateNavigator date="2026-12-21" />)
    expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe('2026-12-21')
  })

  it('renders the navigation buttons', () => {
    render(<DateNavigator date="2026-12-21" />)
    for (const name of ['Prev. day', 'Next. day', 'Today']) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
  })

  it('moves focus through the controls in visual order with Tab', async () => {
    const user = userEvent.setup()
    render(<DateNavigator date="2026-12-21" />)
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

  it('sets data-slot, merges className last and spreads props on the root', () => {
    render(<DateNavigator date="2026-12-21" className="extra" data-testid="root" />)
    const root = screen.getByTestId('root')
    expect(root.dataset.slot).toBe('date-navigator')
    expect(root.className).toContain('flex')
    expect(root.className).toContain('extra')
  })
})
