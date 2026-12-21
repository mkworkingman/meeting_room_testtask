import { describe, expect, it } from 'vitest'
import {
  addDays,
  formatDate,
  formatTime,
  generateSlots,
  parseDate,
  parseTime,
  WORK_DAY_END,
  WORK_DAY_START,
} from './time'

describe('parseTime', () => {
  it('parses HH:mm into minutes since midnight', () => {
    expect(parseTime('00:00')).toBe(0)
    expect(parseTime('09:00')).toBe(540)
    expect(parseTime('18:30')).toBe(1110)
    expect(parseTime('23:59')).toBe(1439)
  })

  it.each(['', '9:00', '09:0', '0900', '24:00', '12:60', '-1:00', 'ab:cd', '09:00:00', ' 09:00'])(
    'returns null for invalid input %j',
    (value) => {
      expect(parseTime(value)).toBeNull()
    },
  )
})

describe('formatTime', () => {
  it('formats minutes since midnight as zero-padded HH:mm', () => {
    expect(formatTime(0)).toBe('00:00')
    expect(formatTime(540)).toBe('09:00')
    expect(formatTime(1110)).toBe('18:30')
  })

  it('round-trips with parseTime', () => {
    for (let m = 0; m < 24 * 60; m += 7) {
      expect(parseTime(formatTime(m))).toBe(m)
    }
  })
})

describe('formatDate', () => {
  it('formats local date parts as YYYY-MM-DD', () => {
    expect(formatDate(new Date(2026, 0, 5, 10, 0))).toBe('2026-01-05')
    expect(formatDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })

  it('uses local time, not UTC, near midnight', () => {
    // Local 00:30 would be the previous day in UTC for zones ahead of UTC.
    expect(formatDate(new Date(2026, 5, 15, 0, 30))).toBe('2026-06-15')
    expect(formatDate(new Date(2026, 5, 15, 23, 30))).toBe('2026-06-15')
  })
})

describe('parseDate', () => {
  it('parses YYYY-MM-DD into a local midnight Date', () => {
    const d = parseDate('2026-03-09')
    expect(d).not.toBeNull()
    expect(d!.getFullYear()).toBe(2026)
    expect(d!.getMonth()).toBe(2)
    expect(d!.getDate()).toBe(9)
    expect(d!.getHours()).toBe(0)
  })

  it.each(['', '2026-3-9', '2026-02-30', '2026-13-01', '2026-00-10', '26-01-01', '2026/01/01'])(
    'returns null for invalid input %j',
    (value) => {
      expect(parseDate(value)).toBeNull()
    },
  )

  it('round-trips with formatDate', () => {
    expect(formatDate(parseDate('2028-02-29')!)).toBe('2028-02-29')
  })
})

describe('generateSlots', () => {
  it('defines the working day as 09:00-18:00', () => {
    expect(WORK_DAY_START).toBe('09:00')
    expect(WORK_DAY_END).toBe('18:00')
  })

  it('generates 30-minute slots covering the working day', () => {
    const slots = generateSlots()
    expect(slots).toHaveLength(18)
    expect(slots[0]).toEqual({ start: '09:00', end: '09:30' })
    expect(slots[1]).toEqual({ start: '09:30', end: '10:00' })
    expect(slots[17]).toEqual({ start: '17:30', end: '18:00' })
  })

  it('has contiguous slots with no gaps', () => {
    const slots = generateSlots()
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i].start).toBe(slots[i - 1].end)
    }
  })
})

describe('addDays', () => {
  it('moves forward and backward', () => {
    expect(addDays('2026-12-21', 1)).toBe('2026-12-22')
    expect(addDays('2026-12-21', -1)).toBe('2026-12-20')
  })

  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })

  it('returns the input unchanged if it is not a valid date', () => {
    expect(addDays('nope', 1)).toBe('nope')
  })
})
