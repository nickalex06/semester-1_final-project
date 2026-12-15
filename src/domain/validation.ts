import { categories } from '../models/types.ts'
import type { Booking, BookingInput, Item, ItemWithRemaining } from '../models/types'
import { isValidQuantity } from './availability.ts'

type ValidationResult =
  | { ok: true; data: Required<BookingInput> }
  | { ok: false; field?: keyof BookingInput; message: string }

const bookingFields = ['itemId', 'name', 'email', 'quantity', 'comment']
const emailPattern = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isItem(item: unknown): item is Item {
  return (
    isObject(item) &&
    typeof item.id === 'string' &&
    item.id.trim() !== '' &&
    typeof item.title === 'string' &&
    item.title.trim().length >= 3 &&
    item.title.trim().length <= 80 &&
    categories.some((category) => category === item.category) &&
    typeof item.description === 'string' &&
    item.description.length >= 40 &&
    item.description.length <= 400 &&
    typeof item.feature === 'string' &&
    ['A1', 'A2', 'B1', 'B2'].includes(item.feature) &&
    typeof item.capacity === 'number' &&
    Number.isInteger(item.capacity) &&
    item.capacity >= 3 &&
    item.capacity <= 20
  )
}

export function isItemWithRemaining(item: unknown): item is ItemWithRemaining {
  return (
    isItem(item) &&
    'remaining' in item &&
    typeof item.remaining === 'number' &&
    Number.isInteger(item.remaining) &&
    item.remaining >= 0 &&
    item.remaining <= item.capacity
  )
}

export function validateBooking(input: unknown, maxQuantity = 5): ValidationResult {
  if (!isObject(input) || Object.keys(input).some((key) => !bookingFields.includes(key))) {
    return { ok: false, message: 'Неверный формат заявки или лишние поля.' }
  }

  const { itemId, quantity, comment = '' } = input
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const email = typeof input.email === 'string' ? input.email.trim() : ''

  if (typeof itemId !== 'string' || itemId.trim() === '') {
    return { ok: false, field: 'itemId', message: 'Выберите встречу.' }
  }

  if (name.length < 2 || name.length > 60) {
    return { ok: false, field: 'name', message: 'Укажите имя длиной от 2 до 60 символов.' }
  }

  if (email.length > 120 || !emailPattern.test(email)) {
    return {
      ok: false,
      field: 'email',
      message: 'Укажите корректную почту длиной до 120 символов.',
    }
  }

  if (!isValidQuantity(quantity) || quantity > maxQuantity) {
    return {
      ok: false,
      field: 'quantity',
      message: `Укажите целое число мест от 1 до ${maxQuantity}.`,
    }
  }

  if (typeof comment !== 'string' || comment.length > 200) {
    return { ok: false, field: 'comment', message: 'Введите комментарий длиной до 200 символов.' }
  }

  return { ok: true, data: { itemId, name, email, quantity, comment } }
}

export function validateBookingForm(form: FormData): ValidationResult {
  const fields = Object.fromEntries(form)
  const value = fields.quantity
  const text = typeof value === 'string' ? value.trim() : ''
  const quantity = /^\d+$/.test(text) ? Number(text) : undefined

  return validateBooking({ ...fields, quantity })
}

export function isCancellationRequest(input: unknown): boolean {
  return isObject(input) && Object.keys(input).length === 1 && input.status === 'cancelled'
}

export function isBooking(value: unknown): value is Booking {
  if (!isObject(value)) return false
  const { id, status, createdAt, ...input } = value
  return (
    typeof id === 'string' &&
    id.trim() !== '' &&
    (status === 'active' || status === 'cancelled') &&
    typeof createdAt === 'string' &&
    !Number.isNaN(Date.parse(createdAt)) &&
    typeof input.comment === 'string' &&
    validateBooking(input).ok
  )
}
