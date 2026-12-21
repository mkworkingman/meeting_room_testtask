import { beforeEach, describe, expect, it } from 'vitest'
import { createBookingStorage, type KeyValueStore } from './storage'

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & {
  data: Record<string, string>
} {
  const data = { ...initial }
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value
    },
  }
}

const KEY = 'test-bookings'
const input = { date: '2026-12-22', start: '10:00', end: '11:00', title: 'Sync' }

describe('createBookingStorage', () => {
  let store: ReturnType<typeof memoryStore>

  beforeEach(() => {
    store = memoryStore()
  })

  it('starts empty', () => {
    const storage = createBookingStorage(store, KEY)
    expect(storage.list()).toEqual([])
    expect(storage.list('2026-12-22')).toEqual([])
  })

  it('creates a booking with a generated id and persists it', () => {
    const storage = createBookingStorage(store, KEY)
    const created = storage.create(input)
    expect(created).toMatchObject(input)
    expect(created.id).toBeTruthy()
    expect(JSON.parse(store.data[KEY])).toEqual([created])
  })

  it('generates unique ids', () => {
    const storage = createBookingStorage(store, KEY)
    const a = storage.create(input)
    const b = storage.create({ ...input, start: '12:00', end: '13:00' })
    expect(a.id).not.toBe(b.id)
  })

  it('reads data written by another instance (survives reload)', () => {
    const created = createBookingStorage(store, KEY).create(input)
    expect(createBookingStorage(store, KEY).get(created.id)).toEqual(created)
  })

  it('ignores stored entries that break the booking rules', () => {
    const good = { id: 'ok', date: '2026-12-22', start: '10:00', end: '11:00' }
    const bad = [
      { ...good, id: 'a', start: '08:00', end: '09:00' },
      { ...good, id: 'b', start: '10:00', end: '10:15' },
      { ...good, id: 'c', start: '10:10', end: '11:00' },
      { ...good, id: 'd', start: '11:00', end: '10:00' },
      { ...good, id: 'e', start: '09:00', end: '13:00' },
      { ...good, id: 'f', date: '2026-13-40' },
      { ...good, id: 'g', title: 5 },
    ]
    const storage = createBookingStorage(
      memoryStore({ [KEY]: JSON.stringify([...bad, good]) }),
      KEY,
    )
    expect(storage.list()).toEqual([good])
    expect(storage.get('a')).toBeUndefined()
  })

  it('lists by date, sorted by start time', () => {
    const storage = createBookingStorage(store, KEY)
    const late = storage.create({ date: '2026-12-22', start: '15:00', end: '16:00' })
    const early = storage.create({ date: '2026-12-22', start: '09:00', end: '10:00' })
    storage.create({ date: '2026-12-23', start: '09:00', end: '10:00' })
    expect(storage.list('2026-12-22')).toEqual([early, late])
    expect(storage.list()).toHaveLength(3)
  })

  it('gets undefined for an unknown id', () => {
    expect(createBookingStorage(store, KEY).get('nope')).toBeUndefined()
  })

  it('updates a booking and keeps its id', () => {
    const storage = createBookingStorage(store, KEY)
    const created = storage.create(input)
    const updated = storage.update(created.id, { ...input, start: '11:00', end: '12:00' })
    expect(updated).toEqual({ ...created, start: '11:00', end: '12:00' })
    expect(storage.get(created.id)).toEqual(updated)
  })

  it('returns undefined when updating an unknown id', () => {
    expect(createBookingStorage(store, KEY).update('nope', input)).toBeUndefined()
  })

  it('removes a booking', () => {
    const storage = createBookingStorage(store, KEY)
    const created = storage.create(input)
    expect(storage.remove(created.id)).toBe(true)
    expect(storage.list()).toEqual([])
    expect(storage.remove(created.id)).toBe(false)
  })

  it('treats corrupt JSON as empty', () => {
    const storage = createBookingStorage(memoryStore({ [KEY]: '{not json' }), KEY)
    expect(storage.list()).toEqual([])
  })

  it('treats a non-array value as empty', () => {
    const storage = createBookingStorage(memoryStore({ [KEY]: '{"a":1}' }), KEY)
    expect(storage.list()).toEqual([])
  })
})
