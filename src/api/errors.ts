import { API_ERROR_CODES, type ApiErrorCode } from '@/lib/types'

const STATUS_TO_CODE: Record<number, ApiErrorCode> = {
  422: 'VALIDATION',
  409: 'CONFLICT',
  404: 'NOT_FOUND',
  500: 'SERVER',
}

const DEFAULT_MESSAGE = 'Something went wrong. Please try again.'

function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return API_ERROR_CODES.some((code) => code === value)
}

export class ApiError extends Error {
  readonly code: ApiErrorCode
  /** Id of the booking that caused a CONFLICT, when the server tells. */
  readonly conflictId?: string

  constructor(code: ApiErrorCode, message: string, conflictId?: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.conflictId = conflictId
  }

  /** Builds an ApiError from a non-2xx response. Body `{ code, message }` wins over the status. */
  static async fromResponse(response: Response): Promise<ApiError> {
    let body: unknown
    try {
      body = await response.json()
    } catch {
      body = null
    }
    const data = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
    const code = isApiErrorCode(data.code)
      ? data.code
      : (STATUS_TO_CODE[response.status] ?? 'SERVER')
    const message =
      typeof data.message === 'string' && data.message ? data.message : DEFAULT_MESSAGE
    const conflictId = typeof data.conflictId === 'string' ? data.conflictId : undefined
    return new ApiError(code, message, conflictId)
  }
}
