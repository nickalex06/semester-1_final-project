import type { Booking, Item } from '../models/types'

export function calculateRemaining(
  item: Pick<Item, 'id' | 'capacity'>,
  bookings: readonly Pick<Booking, 'itemId' | 'status' | 'quantity'>[],
): number {
  let remaining = item.capacity

  for (const booking of bookings) {
    if (booking.itemId === item.id && booking.status === 'active') {
      remaining -= booking.quantity
    }
  }

  return remaining
}

export function isValidQuantity(quantity: unknown): quantity is number {
  return (
    typeof quantity === 'number' && Number.isInteger(quantity) && quantity >= 1 && quantity <= 5
  )
}

export function canBook(quantity: unknown, remaining: number): boolean {
  return isValidQuantity(quantity) && quantity <= remaining
}
