export const WORK_DAY_START = '09:00'
export const WORK_DAY_END = '18:00'
export const SLOT_MINUTES = 30

export type Slot = { start: string; end: string }

const TIME_RE = /^(\d{2}):(\d{2})$/
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (n: number, width = 2) => String(n).padStart(width, '0')

/** "HH:mm" -> minutes since midnight, or null if malformed. */
export function parseTime(value: string): number | null {
  const m = TIME_RE.exec(value)
  if (!m) return null
  const hours = Number(m[1])
  const minutes = Number(m[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

/** Minutes since midnight -> "HH:mm". */
export function formatTime(totalMinutes: number): string {
  return `${pad(Math.floor(totalMinutes / 60))}:${pad(totalMinutes % 60)}`
}

/** Local calendar date -> "YYYY-MM-DD". Deliberately avoids toISOString (UTC). */
export function formatDate(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** "YYYY-MM-DD" -> Date at local midnight, or null if malformed or not a real date. */
export function parseDate(value: string): Date | null {
  const m = DATE_RE.exec(value)
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  const date = new Date(year, month - 1, day)
  const valid =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  return valid ? date : null
}

/** Shifts a "YYYY-MM-DD" date by whole days (local calendar). Invalid input is returned as is. */
export function addDays(value: string, days: number): string {
  const date = parseDate(value)
  if (!date) return value
  date.setDate(date.getDate() + days)
  return formatDate(date)
}

/** Consecutive 30-minute slots covering the working day. */
export function generateSlots(): Slot[] {
  const first = parseTime(WORK_DAY_START)!
  const last = parseTime(WORK_DAY_END)!
  const slots: Slot[] = []
  for (let m = first; m + SLOT_MINUTES <= last; m += SLOT_MINUTES) {
    slots.push({ start: formatTime(m), end: formatTime(m + SLOT_MINUTES) })
  }
  return slots
}
