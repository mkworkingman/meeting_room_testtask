import type { Booking, BookingInput } from '@/lib/types'
import { ApiError } from './errors'

const BASE_URL = '/api/bookings'

async function request(url: string, init?: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    throw new ApiError('SERVER', 'Network error. Please check your connection and try again.')
  }
  if (!response.ok) throw await ApiError.fromResponse(response)
  return response
}

function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

export async function listBookings(date: string): Promise<Booking[]> {
  const response = await request(`${BASE_URL}?date=${encodeURIComponent(date)}`)
  return response.json()
}

export async function createBooking(input: BookingInput): Promise<Booking> {
  const response = await request(BASE_URL, jsonInit('POST', input))
  return response.json()
}

export async function updateBooking(id: string, patch: Partial<BookingInput>): Promise<Booking> {
  const response = await request(`${BASE_URL}/${encodeURIComponent(id)}`, jsonInit('PATCH', patch))
  return response.json()
}

export async function deleteBooking(id: string): Promise<void> {
  await request(`${BASE_URL}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
