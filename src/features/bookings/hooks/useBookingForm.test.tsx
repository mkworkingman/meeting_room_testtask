// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import type { SyntheticEvent } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Booking, BookingInput, Clock } from '@/lib/types'
import { useBookingForm, type UseBookingFormParams } from './useBookingForm'

afterEach(cleanup)

const DATE = '2026-12-22'
// Monday 21 Dec 2026, 12:00: the selected date (tomorrow) is entirely in the future.
const clock: Clock = { now: () => new Date(2026, 11, 21, 12, 0) }
const existing: Booking[] = [{ id: 'a', date: DATE, start: '10:00', end: '11:00', title: 'Sync' }]

const submitEvent = () =>
  ({ preventDefault: vi.fn<() => void>() }) as unknown as SyntheticEvent<HTMLFormElement>

function setup(overrides: Partial<UseBookingFormParams> = {}) {
  const onSubmit = vi.fn<(input: BookingInput) => void>()
  const initial: UseBookingFormParams = {
    mode: 'create',
    date: DATE,
    existing,
    clock,
    onSubmit,
    ...overrides,
  }
  const hook = renderHook((props: UseBookingFormParams) => useBookingForm(props), {
    initialProps: initial,
  })
  return { onSubmit, initial, ...hook }
}

describe('useBookingForm', () => {
  it('starts from the first slot that is not in the past today', () => {
    const { result } = setup({ date: '2026-12-21' })
    expect(result.current.start).toBe('12:30')
    expect(result.current.end).toBe('14:30')
  })

  it('starts from the first slot that is not booked', () => {
    const booked: Booking[] = [
      { id: 'b', date: DATE, start: '09:00', end: '10:30', title: 'Standup' },
      { id: 'c', date: DATE, start: '11:00', end: '12:00', title: 'Sync' },
    ]
    const { result } = setup({ existing: booked })
    expect(result.current.start).toBe('10:30')
    expect(result.current.end).toBe('11:00')
    expect(result.current.message).toBeFalsy()
  })

  it('keeps the first slot when the whole day is booked', () => {
    const booked: Booking[] = [
      { id: 'a', date: DATE, start: '09:00', end: '11:00', title: 'A' },
      { id: 'b', date: DATE, start: '11:00', end: '13:00', title: 'B' },
      { id: 'c', date: DATE, start: '13:00', end: '15:00', title: 'C' },
      { id: 'd', date: DATE, start: '15:00', end: '17:00', title: 'D' },
      { id: 'e', date: DATE, start: '17:00', end: '18:00', title: 'E' },
    ]
    const { result } = setup({ existing: booked })
    expect(result.current.start).toBe('09:00')
    expect(result.current.canSubmit).toBe(false)
  })

  it('selects the last available end when the start changes', () => {
    const { result } = setup()
    act(() => result.current.handleStartChange('15:00'))
    expect(result.current.start).toBe('15:00')
    expect(result.current.end).toBe('17:00')
  })

  it('stops the end at the next booking', () => {
    const { result } = setup()
    expect(result.current.start).toBe('09:00')
    expect(result.current.end).toBe('10:00')
    act(() => result.current.handleStartChange('11:00'))
    expect(result.current.end).toBe('13:00')
  })

  it('falls back to 30 minutes after an unavailable start', () => {
    const { result } = setup()
    act(() => result.current.handleStartChange('10:30'))
    expect(result.current.end).toBe('11:00')
    expect(result.current.canSubmit).toBe(false)
  })

  it('shows the error and blocks submit as soon as an unavailable time is selected', () => {
    const { result, onSubmit } = setup()
    expect(result.current.message).toBeFalsy()
    expect(result.current.canSubmit).toBe(true)
    act(() => result.current.handleStartChange('10:00'))
    act(() => result.current.setEnd('10:30'))
    expect(result.current.message).toMatch(/overlaps/)
    expect(result.current.canSubmit).toBe(false)
    act(() => result.current.handleSubmit(submitEvent()))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('treats an end that is not after the start as an error instead of swapping the times', () => {
    const { result, onSubmit } = setup()
    act(() => result.current.handleStartChange('13:00'))
    act(() => result.current.setEnd('12:00'))
    expect(result.current.canSubmit).toBe(false)
    expect(result.current.message).toMatch(/end/i)
    act(() => result.current.handleSubmit(submitEvent()))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('prefers the local error over the server error', () => {
    const { result } = setup({ error: 'Server says no.' })
    expect(result.current.message).toBe('Server says no.')
    act(() => result.current.handleStartChange('10:00'))
    act(() => result.current.setEnd('10:30'))
    expect(result.current.message).toMatch(/overlaps/)
  })

  it('lists the available ends for the start and the available starts for the end', () => {
    const { result } = setup()
    act(() => result.current.handleStartChange('09:00'))
    expect(result.current.availableEnds).toEqual(['09:30', '10:00'])
    act(() => result.current.setEnd('12:00'))
    expect(result.current.availableStarts).toEqual(['11:00', '11:30'])
  })

  it('does not report the just-submitted booking as an overlap after the list refresh', () => {
    const { result, rerender, initial, onSubmit } = setup()
    act(() => result.current.handleStartChange('13:00'))
    act(() => result.current.setEnd('14:00'))
    act(() => result.current.handleSubmit(submitEvent()))
    expect(onSubmit).toHaveBeenCalledWith({ date: DATE, start: '13:00', end: '14:00' })
    const created: Booking = { id: 'new', date: DATE, start: '13:00', end: '14:00' }
    rerender({ ...initial, existing: [...existing, created] })
    expect(result.current.message).toBeFalsy()
  })

  it('is read-only for a started booking: blocks submit and shows the message', () => {
    const started: Booking = { id: 'b', date: '2026-12-21', start: '11:00', end: '12:30' }
    const { result, onSubmit } = setup({
      mode: 'edit',
      booking: started,
      date: '2026-12-21',
      existing: [started],
    })
    expect(result.current.readOnly).toBe(true)
    expect(result.current.message).toMatch(/already started/)
    act(() => result.current.handleSubmit(submitEvent()))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('excludes the booking itself from the conflict check when editing', () => {
    const { result, onSubmit } = setup({ mode: 'edit', booking: existing[0] })
    expect(result.current.readOnly).toBe(false)
    act(() => result.current.setEnd('11:30'))
    act(() => result.current.handleSubmit(submitEvent()))
    expect(result.current.message).toBeFalsy()
    expect(onSubmit).toHaveBeenCalledWith({
      date: DATE,
      start: '10:00',
      end: '11:30',
      title: 'Sync',
    })
  })
})
