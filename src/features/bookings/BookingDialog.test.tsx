// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Booking, BookingInput, Clock } from '@/lib/types'
import { BookingDialog, type BookingDialogProps } from './BookingDialog'

afterEach(cleanup)

const DATE = '2026-12-22'
// Monday 21 Dec 2026, 12:00: the selected date (tomorrow) is entirely in the future.
const clock: Clock = { now: () => new Date(2026, 11, 21, 12, 0) }
const existing: Booking[] = [{ id: 'a', date: DATE, start: '10:00', end: '11:00', title: 'Sync' }]

function setup(props: Partial<BookingDialogProps> = {}) {
  const onSubmit = vi.fn<(input: BookingInput) => void>()
  const onDelete = vi.fn<() => void>()
  const onOpenChange = vi.fn<(open: boolean) => void>()
  const user = userEvent.setup()
  const view = render(
    <BookingDialog
      mode="create"
      open
      onOpenChange={onOpenChange}
      date={DATE}
      existing={existing}
      clock={clock}
      onSubmit={onSubmit}
      onDelete={onDelete}
      {...props}
    />,
  )
  return { user, onSubmit, onDelete, onOpenChange, view }
}

const field = (name: string) => screen.getByLabelText(name) as HTMLSelectElement

describe('BookingDialog: create', () => {
  it('is a labelled dialog with start, end and title fields', () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'New booking' })).toBeTruthy()
    expect(field('Start').value).toBe('09:00')
    expect(field('End').value).toBe('10:00')
    expect(screen.getByLabelText('Title (optional)')).toBeTruthy()
  })

  it('submits the chosen date, times and trimmed title', async () => {
    const { user, onSubmit } = setup()
    await user.selectOptions(field('Start'), '13:00')
    await user.selectOptions(field('End'), '14:30')
    await user.type(screen.getByLabelText('Title (optional)'), '  Planning ')
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit).toHaveBeenCalledWith({
      date: DATE,
      start: '13:00',
      end: '14:30',
      title: 'Planning',
    })
  })

  it('selects the last available end when the start changes', async () => {
    const { user } = setup()
    await user.selectOptions(field('Start'), '15:00')
    expect(field('End').value).toBe('17:00')
  })

  it('shows the rule message and disables Create for an overlapping or too long range', async () => {
    const { user, onSubmit } = setup()
    const create = screen.getByRole('button', { name: 'Create' }) as HTMLButtonElement
    await user.selectOptions(field('Start'), '10:30')
    await user.selectOptions(field('End'), '11:30')
    expect(screen.getByRole('alert').textContent).toMatch(/overlaps/)
    expect(create.disabled).toBe(true)
    await user.selectOptions(field('Start'), '13:00')
    await user.selectOptions(field('End'), '16:00')
    expect(screen.getByRole('alert').textContent).toMatch(/longer than 2 hours/)
    expect(create.disabled).toBe(true)
    await user.selectOptions(field('End'), '14:00')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(create.disabled).toBe(false)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('disables Create and explains it when the end is before the start', async () => {
    const { user } = setup()
    await user.selectOptions(field('Start'), '13:00')
    await user.selectOptions(field('End'), '12:00')
    expect(screen.getByRole('alert').textContent).toMatch(/after the start/)
    expect((screen.getByRole('button', { name: 'Create' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })

  it('allows a booking that only touches an existing one', async () => {
    const { user, onSubmit } = setup()
    await user.selectOptions(field('Start'), '11:00')
    await user.selectOptions(field('End'), '12:00')
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('keeps every time selectable and marks the available ones', () => {
    setup()
    const mark = (select: string, name: string) =>
      (within(field(select)).getByRole('option', { name }) as HTMLOptionElement).dataset.available
    expect(
      (within(field('Start')).getByRole('option', { name: '10:30' }) as HTMLOptionElement).disabled,
    ).toBe(false)
    // Start 09:00: ends 09:30 and 10:00 are free, 10:30 would run into the 10:00 booking.
    expect(mark('End', '10:00')).toBe('true')
    expect(mark('End', '10:30')).toBeUndefined()
    // End 09:30: only the start 09:00 fits.
    expect(mark('Start', '09:00')).toBe('true')
    expect(mark('Start', '10:00')).toBeUndefined()
  })

  it('does not mark past starts today and preselects the first future one', () => {
    setup({ date: '2026-12-21' })
    const option = within(field('Start')).getByRole('option', {
      name: '11:30',
    }) as HTMLOptionElement
    expect(option.disabled).toBe(false)
    expect(option.dataset.available).toBeUndefined()
    expect(field('Start').value).toBe('12:30')
  })

  it('keeps the input and shows the server conflict message', async () => {
    const { user, view } = setup()
    await user.selectOptions(field('Start'), '14:00')
    await user.type(screen.getByLabelText('Title (optional)'), 'Kickoff')
    view.rerender(
      <BookingDialog
        mode="create"
        open
        onOpenChange={() => {}}
        date={DATE}
        existing={existing}
        clock={clock}
        error="This time overlaps with an existing booking."
        onSubmit={() => {}}
        onDelete={() => {}}
      />,
    )
    expect(screen.getByRole('alert').textContent).toMatch(/overlaps/)
    expect(field('Start').value).toBe('14:00')
    expect((screen.getByLabelText('Title (optional)') as HTMLInputElement).value).toBe('Kickoff')
  })

  it('does not report its own booking as an overlap when the list refreshes after submit', async () => {
    const { user, onSubmit, onOpenChange, onDelete, view } = setup()
    await user.selectOptions(field('Start'), '13:00')
    await user.selectOptions(field('End'), '14:00')
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
    // The list is refetched and now contains the booking that was just created.
    const created: Booking = { id: 'new', date: DATE, start: '13:00', end: '14:00' }
    view.rerender(
      <BookingDialog
        mode="create"
        open
        onOpenChange={onOpenChange}
        date={DATE}
        existing={[...existing, created]}
        clock={clock}
        isPending
        onSubmit={onSubmit}
        onDelete={onDelete}
      />,
    )
    expect(screen.queryByRole('alert')).toBeNull()
    view.rerender(
      <BookingDialog
        mode="create"
        open
        onOpenChange={onOpenChange}
        date={DATE}
        existing={[...existing, created]}
        clock={clock}
        onSubmit={onSubmit}
        onDelete={onDelete}
      />,
    )
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('disables the controls and cannot be closed by the button while pending', () => {
    setup({ isPending: true })
    expect((screen.getByRole('button', { name: 'Saving…' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    expect(field('Start').disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })

  it('closes on Escape and on Cancel', async () => {
    const { user, onOpenChange } = setup()
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false)
    onOpenChange.mockClear()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe('BookingDialog: edit', () => {
  const booking = existing[0]

  it('prefills the booking and does not conflict with itself', async () => {
    const { user, onSubmit } = setup({ mode: 'edit', booking })
    expect(screen.getByRole('dialog', { name: 'Edit booking' })).toBeTruthy()
    expect(field('Start').value).toBe('10:00')
    expect(field('End').value).toBe('11:00')
    expect((screen.getByLabelText('Title (optional)') as HTMLInputElement).value).toBe('Sync')
    await user.selectOptions(field('End'), '11:30')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledWith({
      date: DATE,
      start: '10:00',
      end: '11:30',
      title: 'Sync',
    })
  })

  it('is read-only for a started booking', () => {
    const started: Booking = { id: 'b', date: '2026-12-21', start: '11:00', end: '12:30' }
    setup({ mode: 'edit', booking: started, date: '2026-12-21', existing: [started] })
    expect(screen.getByRole('alert').textContent).toMatch(/already started/)
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true)
    expect(field('Start').disabled).toBe(true)
  })
})

describe('BookingDialog: delete', () => {
  const booking = existing[0]

  it('asks for confirmation and deletes on confirm', async () => {
    const { user, onDelete } = setup({ mode: 'delete', booking })
    expect(screen.getByRole('dialog', { name: 'Delete booking' })).toBeTruthy()
    expect(screen.getByText(/10:00-11:00/)).toBeTruthy()
    expect(onDelete).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })

  it('shows a server error and a pending state', () => {
    setup({ mode: 'delete', booking, error: 'Booking not found.', isPending: true })
    expect(screen.getByRole('alert').textContent).toBe('Booking not found.')
    expect((screen.getByRole('button', { name: 'Deleting…' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })

  it('cannot delete a started booking', () => {
    const started: Booking = { id: 'b', date: '2026-12-21', start: '11:00', end: '12:00' }
    setup({ mode: 'delete', booking: started, date: '2026-12-21' })
    expect((screen.getByRole('button', { name: 'Delete' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })
})
