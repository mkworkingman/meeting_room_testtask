// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { formatDate } from '@/lib/time'
import { useUrlDate } from './useUrlDate'

const today = () => formatDate(new Date())

beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

afterEach(cleanup)

describe('useUrlDate', () => {
  it('reads the date from ?date=', () => {
    window.history.replaceState(null, '', '/?date=2026-12-22')
    const { result } = renderHook(() => useUrlDate())
    expect(result.current[0]).toBe('2026-12-22')
  })

  it('uses today when the date is missing', () => {
    const { result } = renderHook(() => useUrlDate())
    expect(result.current[0]).toBe(today())
  })

  it.each(['', 'abc', '2026-2-3', '2026-02-30', '2026-13-01', '22-12-2026', '2026-12-22T10:00'])(
    'uses today when the date is invalid: %j',
    (value) => {
      window.history.replaceState(null, '', `/?date=${encodeURIComponent(value)}`)
      const { result } = renderHook(() => useUrlDate())
      expect(result.current[0]).toBe(today())
    },
  )

  it('writes the new date to the URL and updates the value', () => {
    const { result } = renderHook(() => useUrlDate())
    act(() => result.current[1]('2026-12-23'))
    expect(result.current[0]).toBe('2026-12-23')
    expect(window.location.search).toBe('?date=2026-12-23')
  })

  it('keeps other query params and the path when writing', () => {
    window.history.replaceState(null, '', '/room?foo=bar&date=2026-12-22')
    const { result } = renderHook(() => useUrlDate())
    act(() => result.current[1]('2026-12-23'))
    expect(window.location.pathname).toBe('/room')
    const params = new URLSearchParams(window.location.search)
    expect(params.get('foo')).toBe('bar')
    expect(params.get('date')).toBe('2026-12-23')
  })

  it('adds a history entry per change, but not when the date is unchanged', () => {
    window.history.replaceState(null, '', '/?date=2026-12-22')
    const { result } = renderHook(() => useUrlDate())
    const before = window.history.length
    act(() => result.current[1]('2026-12-22'))
    expect(window.history.length).toBe(before)
    act(() => result.current[1]('2026-12-23'))
    expect(window.history.length).toBe(before + 1)
  })

  it('follows browser back and forward', async () => {
    window.history.replaceState(null, '', '/?date=2026-12-22')
    const { result } = renderHook(() => useUrlDate())
    act(() => result.current[1]('2026-12-23'))
    act(() => result.current[1]('2026-12-24'))
    expect(result.current[0]).toBe('2026-12-24')

    act(() => window.history.back())
    await waitFor(() => expect(result.current[0]).toBe('2026-12-23'))
    act(() => window.history.back())
    await waitFor(() => expect(result.current[0]).toBe('2026-12-22'))
    act(() => window.history.forward())
    await waitFor(() => expect(result.current[0]).toBe('2026-12-23'))
  })

  it('syncs every hook instance when the date is written', () => {
    const a = renderHook(() => useUrlDate())
    const b = renderHook(() => useUrlDate())
    act(() => a.result.current[1]('2026-12-23'))
    expect(b.result.current[0]).toBe('2026-12-23')
  })
})
