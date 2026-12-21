// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useClock } from './useClock'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 21, 12, 0, 30))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('useClock', () => {
  it('returns the current time', () => {
    const { result } = renderHook(() => useClock())
    expect(result.current.now()).toEqual(new Date(2026, 11, 21, 12, 0, 30))
  })

  it('does not change within the same minute', () => {
    const { result } = renderHook(() => useClock())
    const first = result.current
    act(() => vi.advanceTimersByTime(20_000))
    expect(result.current).toBe(first)
  })

  it('ticks at the next minute boundary', () => {
    const { result } = renderHook(() => useClock())
    const first = result.current
    act(() => vi.advanceTimersByTime(30_000))
    expect(result.current).not.toBe(first)
    expect(result.current.now()).toEqual(new Date(2026, 11, 21, 12, 1, 0))
  })

  it('keeps ticking every minute', () => {
    const { result } = renderHook(() => useClock())
    act(() => vi.advanceTimersByTime(30_000 + 60_000 * 2))
    expect(result.current.now()).toEqual(new Date(2026, 11, 21, 12, 3, 0))
  })

  it('refreshes when the tab becomes visible again', () => {
    const { result } = renderHook(() => useClock())
    vi.setSystemTime(new Date(2026, 11, 21, 12, 10, 5))
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(result.current.now()).toEqual(new Date(2026, 11, 21, 12, 10, 5))
  })

  it('stops ticking after unmount', () => {
    const { unmount } = renderHook(() => useClock())
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
