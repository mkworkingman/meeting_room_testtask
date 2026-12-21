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

  it('passes the id of the clashing booking for OVERLAP', () => {
    expect(mapViolation({ rule: 'OVERLAP', conflictId: 'a' }).conflictId).toBe('a')
  })

  it('has no conflictId for other rules', () => {
    expect(mapViolation({ rule: 'TOO_LONG' }).conflictId).toBeUndefined()
  })

  const validationRules: RuleViolation[] = [
    { rule: 'INVALID_RANGE' },
    { rule: 'TOO_LONG' },
    { rule: 'INVALID_SLOT' },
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

  it('explains that the end must be after the start for INVALID_RANGE', () => {
    expect(mapViolation({ rule: 'INVALID_RANGE' }).message).toBe(
      'End time must be after the start time.',
    )
  })

  it('mentions the limit in the duration message', () => {
    expect(mapViolation({ rule: 'TOO_LONG' }).message).toContain('2 hours')
  })
})
