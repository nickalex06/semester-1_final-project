import { isBooking, isItemWithRemaining, isObject } from '../domain/validation.ts'
import type { Booking, BookingInput, ItemWithRemaining } from '../models/types'

export class ApiError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status = 0) {
    super(message)
    this.code = code
    this.status = status
  }
}

function invalidResponse() {
  return new ApiError('INVALID_RESPONSE', 'Сервер вернул некорректные данные.')
}

async function request(path: string, options?: RequestInit): Promise<unknown> {
  let response: Response
  try {
    response = await fetch('/api' + path, options)
  } catch {
    throw new ApiError('NETWORK_ERROR', 'Не удалось связаться с сервером.')
  }

  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const error = isObject(data) ? data.error : null
    if (isObject(error) && typeof error.code === 'string' && typeof error.message === 'string') {
      throw new ApiError(error.code, error.message, response.status)
    }
    throw new ApiError('HTTP_ERROR', 'Ошибка сервера. Код HTTP ' + response.status, response.status)
  }

  const expectedStatus = options?.method === 'POST' ? 201 : 200
  if (response.status !== expectedStatus) throw invalidResponse()
  return data
}

export async function getItems(): Promise<ItemWithRemaining[]> {
  const data = await request('/items')
  if (!Array.isArray(data) || !data.every(isItemWithRemaining)) throw invalidResponse()
  return data
}

export async function getItem(id: string): Promise<ItemWithRemaining> {
  const data = await request('/items/' + encodeURIComponent(id))
  if (!isItemWithRemaining(data) || data.id !== id) throw invalidResponse()
  return data
}

export async function getBookings(): Promise<Booking[]> {
  const data = await request('/bookings')
  if (!Array.isArray(data) || !data.every(isBooking)) throw invalidResponse()
  return data
}

export async function createBooking(input: BookingInput): Promise<Booking> {
  const data = await request('/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!isBooking(data) || data.status !== 'active' || data.itemId !== input.itemId) {
    throw invalidResponse()
  }
  return data
}

export async function cancelBooking(id: string): Promise<Booking> {
  const data = await request('/bookings/' + encodeURIComponent(id), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'cancelled' }),
  })
  if (!isBooking(data) || data.status !== 'cancelled' || data.id !== id) throw invalidResponse()
  return data
}
