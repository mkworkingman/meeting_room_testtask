import { describe, expect, it } from 'vitest'
import { ApiError } from './errors'

describe('ApiError', () => {
  it('is an Error with code and message', () => {
    const error = new ApiError('CONFLICT', 'Slot taken')
    expect(error).toBeInstanceOf(Error)
    expect(error).toBeInstanceOf(ApiError)
    expect(error.name).toBe('ApiError')
    expect(error.code).toBe('CONFLICT')
    expect(error.message).toBe('Slot taken')
  })

  describe('fromResponse', () => {
    const response = (status: number, body: unknown) =>
      new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })

    it('uses code and message from the body', async () => {
      const error = await ApiError.fromResponse(
        response(409, { code: 'CONFLICT', message: 'Overlaps' }),
      )
      expect(error.code).toBe('CONFLICT')
      expect(error.message).toBe('Overlaps')
    })

    it.each([
      [422, 'VALIDATION'],
      [409, 'CONFLICT'],
      [404, 'NOT_FOUND'],
      [500, 'SERVER'],
    ])('falls back to the status %i -> %s when the body has no code', async (status, code) => {
      const error = await ApiError.fromResponse(response(status, {}))
      expect(error.code).toBe(code)
    })

    it('falls back to SERVER for unknown statuses and non-JSON bodies', async () => {
      const error = await ApiError.fromResponse(response(502, '<html>Bad gateway</html>'))
      expect(error.code).toBe('SERVER')
      expect(error.message).not.toBe('')
    })

    it('reads conflictId from the body', async () => {
      const error = await ApiError.fromResponse(
        response(409, { code: 'CONFLICT', message: 'Overlaps', conflictId: 'b-1' }),
      )
      expect(error.conflictId).toBe('b-1')
    })

    it('has no conflictId when the body has none or it is not a string', async () => {
      expect((await ApiError.fromResponse(response(409, {}))).conflictId).toBeUndefined()
      expect(
        (await ApiError.fromResponse(response(409, { conflictId: 5 }))).conflictId,
      ).toBeUndefined()
    })

    it('ignores an unknown code in the body', async () => {
      const error = await ApiError.fromResponse(response(404, { code: 'WAT', message: 'x' }))
      expect(error.code).toBe('NOT_FOUND')
    })
  })
})
