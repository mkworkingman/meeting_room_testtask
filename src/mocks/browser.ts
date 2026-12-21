import { setupWorker } from 'msw/browser'
import { createHandlers } from './handlers'
import { createBookingStorage } from './storage'

const storage = createBookingStorage(localStorage)
const clock = { now: () => new Date() }

export const worker = setupWorker(...createHandlers({ storage, clock }))
