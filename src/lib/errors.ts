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
}

function codeFor(violation: RuleViolation): ApiErrorCode {
  return violation.rule === 'OVERLAP' ? 'CONFLICT' : 'VALIDATION'
}

function messageFor(violation: RuleViolation): string {
  switch (violation.rule) {
    case 'INVALID_FORMAT':
      return 'Date or time has an invalid format.'
    case 'INVALID_RANGE':
      return 'End time must be after the start time.'
    case 'OUTSIDE_WORKING_HOURS':
      return 'Booking must be within working hours (09:00-18:00).'
    case 'TOO_SHORT':
      return 'Booking must last at least 30 minutes.'
    case 'TOO_LONG':
      return 'Booking cannot be longer than 2 hours.'
    case 'NOT_ON_STEP':
      return 'Times must be on a 30-minute step.'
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
  return { code, status: ERROR_STATUS[code], message: messageFor(violation) }
}
