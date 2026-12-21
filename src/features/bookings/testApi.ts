import { setupServer } from 'msw/node'
import { vi } from 'vitest'
import { createHandlers } from '@/mocks/handlers'
import { createBookingStorage, type KeyValueStore } from '@/mocks/storage'
import type { Clock } from '@/lib/types'

function memoryStore(): KeyValueStore {
  const data: Record<string, string> = {}
  return {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value
    },
  }
}

/**
 * Test-only: the real mock API (MSW handlers + in-memory storage) for feature tests.
 * The api client calls relative URLs, which Node's fetch rejects, so `start` resolves them
 * against `location.origin`.
 */
export function createTestApi(clock: Clock) {
  const storage = createBookingStorage(memoryStore(), 'feature-test')
  const server = setupServer(...createHandlers({ storage, clock }))
  return {
    storage,
    start() {
      server.listen({ onUnhandledFrame: 'error' })
      const intercepted = globalThis.fetch
      vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
        intercepted(
          typeof input === 'string' && input.startsWith('/') ? location.origin + input : input,
          init,
        ),
      )
    },
    reset() {
      for (const booking of storage.list()) storage.remove(booking.id)
      server.resetHandlers()
    },
    stop() {
      vi.unstubAllGlobals()
      server.close()
    },
    /** Replaces the handlers (e.g. to count requests). */
    use: server.use.bind(server),
  }
}
