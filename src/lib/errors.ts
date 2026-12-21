import type { RuleViolation } from './rules'
import type { ApiErrorCode } from './types'

export const ERROR_STATUS: Record<ApiErrorCode, number> = {
  VALIDATION: 422,
  CONFLICT: 409,
  NOT_FOUND: 404,
  SERVER: 500,
}

export type MappedError = {
  code: ApiErrorCode
  status: number
  message: string
  /** Id of the booking that clashes with the request. Only for CONFLICT. */
  conflictId?: string
}

function codeFor(violation: RuleViolation): ApiErrorCode {
  return violation.rule === 'OVERLAP' ? 'CONFLICT' : 'VALIDATION'
}

function messageFor(violation: RuleViolation): string {
  switch (violation.rule) {
    case 'INVALID_RANGE':
      return 'End time must be after the start time.'
    case 'TOO_LONG':
      return 'Booking cannot be longer than 2 hours.'
    case 'INVALID_SLOT':
      return 'Booking must be between 09:00 and 18:00, on a 30-minute step, and last at least 30 minutes.'
    case 'IN_PAST':
      return 'Past time cannot be booked.'
    case 'OVERLAP':
      return 'This time overlaps with an existing booking.'
    case 'READ_ONLY':
      return 'A booking that has already started cannot be changed or deleted.'
  }
}

/** Turns a rule violation into the ApiError code, HTTP status and message. */
export function mapViolation(violation: RuleViolation): MappedError {
  const code = codeFor(violation)
  const mapped = { code, status: ERROR_STATUS[code], message: messageFor(violation) }
  return violation.rule === 'OVERLAP' ? { ...mapped, conflictId: violation.conflictId } : mapped
}
