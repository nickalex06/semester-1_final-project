import { describe, expect, test } from 'vitest'
import { calculateRemaining, canBook, isValidQuantity } from '../src/domain/availability'

describe('U1. Расчёт свободных мест', () => {
  const item = { id: 'item-a', capacity: 5 }

  test('без заявок свободны все места', () => {
    expect(calculateRemaining(item, [])).toBe(5)
  })

  test('учитывает количество мест в каждой активной заявке и сохраняет исходные данные', () => {
    const bookings = [
      { itemId: 'item-a', status: 'active', quantity: 3 },
      { itemId: 'item-a', status: 'active', quantity: 1 },
    ] as const
    const original = structuredClone(bookings)

    expect(calculateRemaining(item, bookings)).toBe(1)
    expect(bookings).toEqual(original)
  })

  test('не учитывает заявки на другую встречу', () => {
    const booking = { itemId: 'item-b', status: 'active', quantity: 2 } as const
    expect(calculateRemaining(item, [booking])).toBe(5)
  })

  test('не учитывает отменённую заявку на ту же встречу', () => {
    const bookings = [
      { itemId: 'item-a', status: 'active', quantity: 2 },
      { itemId: 'item-a', status: 'cancelled', quantity: 3 },
    ] as const

    expect(calculateRemaining(item, bookings)).toBe(3)
  })
})

describe('U2. Допустимое количество мест', () => {
  test.each([1, 5])('разрешает граничное количество %i', (quantity) => {
    expect(isValidQuantity(quantity)).toBe(true)
  })

  test.each([0, 2.5, 6])('отклоняет %s даже при достаточном остатке', (quantity) => {
    expect(canBook(quantity, 8)).toBe(false)
  })

  test('разрешает занять часть мест или весь остаток', () => {
    expect(canBook(2, 3)).toBe(true)
    expect(canBook(3, 3)).toBe(true)
  })

  test('отклоняет превышение остатка и бронирование без свободных мест', () => {
    expect(canBook(4, 3)).toBe(false)
    expect(canBook(1, 0)).toBe(false)
  })
})
