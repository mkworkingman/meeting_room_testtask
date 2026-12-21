import { describe, expect, it } from 'vitest'
import { ERROR_STATUS, mapViolation } from './errors'
import type { RuleViolation } from './rules'
import { API_ERROR_CODES } from './types'

describe('ERROR_STATUS', () => {
  it('maps each code to its HTTP status', () => {
    expect(ERROR_STATUS).toEqual({
      VALIDATION: 422,
      CONFLICT: 409,
      NOT_FOUND: 404,
      SERVER: 500,
    })
  })

  it('covers every ApiError code', () => {
    expect(Object.keys(ERROR_STATUS).sort()).toEqual([...API_ERROR_CODES].sort())
  })
})

describe('mapViolation', () => {
  it('maps OVERLAP to CONFLICT / 409', () => {
    const result = mapViolation({ rule: 'OVERLAP', conflictId: 'a' })
    expect(result.code).toBe('CONFLICT')
    expect(result.status).toBe(409)
  })

  const validationRules: RuleViolation[] = [
    { rule: 'INVALID_FORMAT' },
    { rule: 'INVALID_RANGE' },
    { rule: 'OUTSIDE_WORKING_HOURS' },
    { rule: 'TOO_SHORT' },
    { rule: 'TOO_LONG' },
    { rule: 'NOT_ON_STEP' },
    { rule: 'IN_PAST' },
    { rule: 'READ_ONLY' },
  ]

  it.each(validationRules)('maps $rule to VALIDATION / 422', (violation) => {
    const result = mapViolation(violation)
    expect(result.code).toBe('VALIDATION')
    expect(result.status).toBe(422)
  })

  it('gives every rule a distinct, non-empty message', () => {
    const all: RuleViolation[] = [...validationRules, { rule: 'OVERLAP', conflictId: 'a' }]
    const messages = all.map((v) => mapViolation(v).message)
    expect(messages.every((m) => m.length > 0)).toBe(true)
    expect(new Set(messages).size).toBe(all.length)
  })

  it('explains that start and end must be different for INVALID_RANGE', () => {
    expect(mapViolation({ rule: 'INVALID_RANGE' }).message).toBe(
      'Start and end times must be different.',
    )
  })

  it('mentions the limits in the duration and working-hours messages', () => {
    expect(mapViolation({ rule: 'TOO_SHORT' }).message).toContain('30')
    expect(mapViolation({ rule: 'TOO_LONG' }).message).toContain('2 hours')
    expect(mapViolation({ rule: 'OUTSIDE_WORKING_HOURS' }).message).toContain('09:00')
    expect(mapViolation({ rule: 'OUTSIDE_WORKING_HOURS' }).message).toContain('18:00')
  })
})
