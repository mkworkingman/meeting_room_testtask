import { describe, expect, it } from 'vitest'
import {
  availableEnds,
  availableStarts,
  canCreateOn,
  canModify,
  checkModifiable,
  findConflict,
  hasValidSlot,
  isStarted,
  normalizeBookingInput,
  validateBooking,
  validateBookingTime,
} from './rules'
import type { Booking, BookingInput, Clock } from './types'

const clockAt = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0): Clock => ({
  now: () => new Date(y, mo - 1, d, h, mi, s),
})

// "Now" is 2026-06-15 10:15:30 local time.
const clock = clockAt(2026, 6, 15, 10, 15, 30)
const TODAY = '2026-06-15'
const TOMORROW = '2026-06-16'
const YESTERDAY = '2026-06-14'

const input = (start: string, end: string, date = TOMORROW): BookingInput => ({
  date,
  start,
  end,
})
const booking = (id: string, start: string, end: string, date = TOMORROW): Booking => ({
  id,
  date,
  start,
  end,
})

describe('validateBookingTime', () => {
  it('accepts a valid booking', () => {
    expect(validateBookingTime(input('10:00', '11:00'), clock)).toBeNull()
  })

  describe('start < end', () => {
    it('swaps start and end when start is after end', () => {
      expect(validateBookingTime(input('11:00', '10:00'), clock)).toBeNull()
    })
    it('still applies the other rules after swapping', () => {
      expect(validateBookingTime(input('13:00', '10:00'), clock)).toEqual({ rule: 'TOO_LONG' })
    })
    it('rejects start equal to end', () => {
      expect(validateBookingTime(input('11:00', '11:00'), clock)).toEqual({ rule: 'INVALID_RANGE' })
    })
    it.each([
      ['bad start', { date: TOMORROW, start: '9:00', end: '10:00' }],
      ['bad end', { date: TOMORROW, start: '09:00', end: '25:00' }],
      ['bad date', { date: '2026-02-30', start: '09:00', end: '10:00' }],
    ])('rejects a malformed time or date (%s) as an invalid slot', (_name, value) => {
      expect(validateBookingTime(value, clock)).toEqual({ rule: 'INVALID_SLOT' })
    })
  })

  describe('slot shape (working hours 09:00-18:00, 30-minute step, 30 min minimum)', () => {
    it('accepts the first and last slot', () => {
      expect(validateBookingTime(input('09:00', '09:30'), clock)).toBeNull()
      expect(validateBookingTime(input('17:30', '18:00'), clock)).toBeNull()
    })
    it.each([
      ['start before 09:00', '08:30', '09:30'],
      ['end after 18:00', '17:30', '18:30'],
      ['start off the step', '09:15', '10:00'],
      ['end off the step', '09:00', '10:10'],
      ['less than 30 minutes', '09:00', '09:15'],
      ['reversed range outside hours', '10:00', '08:00'],
    ])('rejects %s', (_name, start, end) => {
      expect(validateBookingTime(input(start, end), clock)).toEqual({ rule: 'INVALID_SLOT' })
    })
  })

  describe('hasValidSlot', () => {
    it('is true for a well-formed slot and false otherwise', () => {
      expect(hasValidSlot(input('09:00', '11:00'))).toBe(true)
      expect(hasValidSlot(input('08:00', '09:00'))).toBe(false)
      expect(hasValidSlot(input('09:00', '12:30'))).toBe(false)
      expect(hasValidSlot(input('11:00', '10:00'))).toBe(false)
      expect(hasValidSlot({ date: 'x', start: '09:00', end: '10:00' })).toBe(false)
    })
  })

  describe('duration up to 2 h', () => {
    it('accepts exactly 30 minutes and exactly 2 hours', () => {
      expect(validateBookingTime(input('10:00', '10:30'), clock)).toBeNull()
      expect(validateBookingTime(input('10:00', '12:00'), clock)).toBeNull()
    })
    it('rejects more than 2 hours', () => {
      expect(validateBookingTime(input('10:00', '12:30'), clock)).toEqual({ rule: 'TOO_LONG' })
    })
  })

  describe('past time (injected clock)', () => {
    it('rejects any booking on a past date', () => {
      expect(validateBookingTime(input('10:00', '11:00', YESTERDAY), clock)).toEqual({
        rule: 'IN_PAST',
      })
    })
    it('rejects a slot on today that starts before now', () => {
      expect(validateBookingTime(input('09:00', '10:00', TODAY), clock)).toEqual({
        rule: 'IN_PAST',
      })
    })
    it('rejects a slot that already started (10:00 when now is 10:15)', () => {
      expect(validateBookingTime(input('10:00', '11:00', TODAY), clock)).toEqual({
        rule: 'IN_PAST',
      })
    })
    it('accepts a slot on today that starts after now', () => {
      expect(validateBookingTime(input('10:30', '11:00', TODAY), clock)).toBeNull()
    })
    it('treats a start equal to the current minute as started', () => {
      const atTen = clockAt(2026, 6, 15, 10, 0, 0)
      expect(validateBookingTime(input('10:00', '10:30', TODAY), atTen)).toEqual({
        rule: 'IN_PAST',
      })
      expect(validateBookingTime(input('10:30', '11:00', TODAY), atTen)).toBeNull()
    })
    it('uses the injected clock, not the system time', () => {
      const farFuture = clockAt(2099, 1, 1, 8, 0)
      expect(validateBookingTime(input('10:00', '11:00', TOMORROW), farFuture)).toEqual({
        rule: 'IN_PAST',
      })
      const farPast = clockAt(2000, 1, 1, 8, 0)
      expect(validateBookingTime(input('10:00', '11:00', TODAY), farPast)).toBeNull()
    })
  })
})

describe('normalizeBookingInput', () => {
  it('swaps start and end when start > end', () => {
    expect(normalizeBookingInput(input('11:00', '10:00'))).toEqual(input('10:00', '11:00'))
  })
  it('keeps a correctly ordered range unchanged', () => {
    expect(normalizeBookingInput(input('10:00', '11:00'))).toEqual(input('10:00', '11:00'))
  })
  it('keeps equal start and end unchanged', () => {
    expect(normalizeBookingInput(input('10:00', '10:00'))).toEqual(input('10:00', '10:00'))
  })
  it('keeps other fields and does not mutate the input', () => {
    const original = { ...input('11:00', '10:00'), title: 'Sync' }
    const result = normalizeBookingInput(original)
    expect(result).toEqual({ date: TOMORROW, start: '10:00', end: '11:00', title: 'Sync' })
    expect(original.start).toBe('11:00')
  })
  it('leaves malformed times untouched', () => {
    expect(normalizeBookingInput(input('bad', '10:00'))).toEqual(input('bad', '10:00'))
  })
})

describe('findConflict', () => {
  const existing = [booking('a', '10:00', '11:00'), booking('b', '14:00', '15:00')]

  it('finds an overlapping booking', () => {
    expect(findConflict(input('10:30', '11:30'), existing)?.id).toBe('a')
    expect(findConflict(input('09:30', '10:30'), existing)?.id).toBe('a')
  })

  it('finds a booking fully containing or contained by the new one', () => {
    expect(findConflict(input('09:00', '12:00'), existing)?.id).toBe('a')
    expect(findConflict(input('10:00', '11:00'), existing)?.id).toBe('a')
    expect(findConflict(input('10:30', '11:00'), existing)?.id).toBe('a')
  })

  it('does not treat touching bookings as a conflict (end == start)', () => {
    expect(findConflict(input('11:00', '12:00'), existing)).toBeUndefined()
    expect(findConflict(input('09:00', '10:00'), existing)).toBeUndefined()
  })

  it('ignores bookings on other dates', () => {
    expect(findConflict(input('10:00', '11:00', '2026-06-17'), existing)).toBeUndefined()
  })

  it('excludes the booking being edited by id', () => {
    expect(findConflict(input('10:00', '11:30'), existing, 'a')).toBeUndefined()
    expect(findConflict(input('10:00', '11:30'), existing)?.id).toBe('a')
  })

  it('still reports other bookings when excluding one id', () => {
    expect(findConflict(input('14:30', '15:30'), existing, 'a')?.id).toBe('b')
  })
})

describe('validateBooking', () => {
  const existing = [booking('a', '10:00', '11:00')]

  it('returns null for a valid, non-overlapping booking', () => {
    expect(validateBooking(input('11:00', '12:00'), { existing, clock })).toBeNull()
  })

  it('returns OVERLAP with the conflicting booking id', () => {
    expect(validateBooking(input('10:30', '11:30'), { existing, clock })).toEqual({
      rule: 'OVERLAP',
      conflictId: 'a',
    })
  })

  it('allows editing a booking without conflicting with itself', () => {
    expect(validateBooking(input('10:00', '11:30'), { existing, clock, excludeId: 'a' })).toBeNull()
  })

  it('detects overlap for a reversed range after swapping', () => {
    expect(validateBooking(input('11:30', '10:30'), { existing, clock })).toEqual({
      rule: 'OVERLAP',
      conflictId: 'a',
    })
  })

  it('reports time-rule violations before overlap', () => {
    expect(validateBooking(input('10:00', '13:00'), { existing, clock })).toEqual({
      rule: 'TOO_LONG',
    })
  })
})

describe('read-only bookings', () => {
  const today = (start: string, end: string) => booking('x', start, end, TODAY)

  it('treats a booking that has started as started', () => {
    expect(isStarted(today('10:00', '11:00'), clock)).toBe(true)
  })
  it('treats a booking that has ended as started', () => {
    expect(isStarted(today('09:00', '10:00'), clock)).toBe(true)
  })
  it('treats a booking on a past date as started', () => {
    expect(isStarted(booking('x', '17:00', '18:00', YESTERDAY), clock)).toBe(true)
  })
  it('treats a future booking today as not started', () => {
    expect(isStarted(today('10:30', '11:00'), clock)).toBe(false)
  })
  it('treats a booking on a future date as not started', () => {
    expect(isStarted(booking('x', '09:00', '10:00', TOMORROW), clock)).toBe(false)
  })

  it('canModify is the inverse of isStarted', () => {
    expect(canModify(today('10:00', '11:00'), clock)).toBe(false)
    expect(canModify(today('10:30', '11:00'), clock)).toBe(true)
  })

  it('checkModifiable returns READ_ONLY for started bookings, null otherwise', () => {
    expect(checkModifiable(today('10:00', '11:00'), clock)).toEqual({ rule: 'READ_ONLY' })
    expect(checkModifiable(today('10:30', '11:00'), clock)).toBeNull()
  })
})

describe('canCreateOn', () => {
  it('is false for past dates', () => {
    expect(canCreateOn(YESTERDAY, clock)).toBe(false)
  })
  it('is true for today while a slot has not started, and for future dates', () => {
    expect(canCreateOn(TODAY, clock)).toBe(true)
    expect(canCreateOn(TOMORROW, clock)).toBe(true)
  })
  it('is false for today once the last slot (17:30) has started', () => {
    expect(canCreateOn(TODAY, clockAt(2026, 6, 15, 17, 29))).toBe(true)
    expect(canCreateOn(TODAY, clockAt(2026, 6, 15, 17, 30))).toBe(false)
    expect(canCreateOn(TODAY, clockAt(2026, 6, 15, 20, 0))).toBe(false)
  })
})

describe('availableEnds / availableStarts', () => {
  const ctx = (existing: Booking[] = [], excludeId?: string) => ({ existing, clock, excludeId })

  it('offers ends from 30 minutes up to 2 hours after the start', () => {
    expect(availableEnds(TOMORROW, '10:00', ctx())).toEqual(['10:30', '11:00', '11:30', '12:00'])
  })
  it('stops at the end of the working day', () => {
    expect(availableEnds(TOMORROW, '17:00', ctx())).toEqual(['17:30', '18:00'])
  })
  it('stops before a booking that starts inside the range', () => {
    expect(availableEnds(TOMORROW, '10:00', ctx([booking('a', '11:00', '12:00')]))).toEqual([
      '10:30',
      '11:00',
    ])
  })
  it('does not allow a long booking around a smaller one in between', () => {
    const small = booking('a', '10:30', '11:00')
    expect(availableEnds(TOMORROW, '10:00', ctx([small]))).toEqual(['10:30'])
    expect(availableStarts(TOMORROW, '12:00', ctx([small]))).toEqual(['11:00', '11:30'])
  })
  it('offers nothing when the start is inside an existing booking', () => {
    expect(availableEnds(TOMORROW, '10:30', ctx([booking('a', '10:00', '11:00')]))).toEqual([])
  })
  it('ignores the booking being edited', () => {
    const own = booking('a', '10:00', '11:00')
    expect(availableEnds(TOMORROW, '10:00', ctx([own], 'a'))).toEqual([
      '10:30',
      '11:00',
      '11:30',
      '12:00',
    ])
  })
  it('offers starts from 30 minutes up to 2 hours before the end', () => {
    expect(availableStarts(TOMORROW, '15:00', ctx())).toEqual(['13:00', '13:30', '14:00', '14:30'])
  })
  it('does not offer past starts today', () => {
    expect(availableStarts(TODAY, '11:00', ctx())).toEqual(['10:30'])
    expect(availableEnds(TODAY, '10:00', ctx())).toEqual([])
  })
  it('offers nothing on a past date', () => {
    expect(availableEnds(YESTERDAY, '10:00', ctx())).toEqual([])
    expect(availableStarts(YESTERDAY, '11:00', ctx())).toEqual([])
  })
})
