import { describe, expect, test } from 'vitest'
import {
  isCancellationRequest,
  validateBooking,
  validateBookingForm,
} from '../src/domain/validation'

const booking = { itemId: 'item-a', name: 'Анна', email: 'anna@example.com', quantity: 2 }

function createForm(quantity: string): FormData {
  const form = new FormData()
  form.set('itemId', booking.itemId)
  form.set('name', booking.name)
  form.set('email', booking.email)
  form.set('quantity', quantity)
  return form
}

describe('U3. Данные формы', () => {
  test('преобразует количество с пробелами в число только при чтении формы', () => {
    expect(validateBookingForm(createForm(' 2 '))).toEqual({
      ok: true,
      data: { ...booking, comment: '' },
    })
    expect(validateBooking({ ...booking, quantity: '2' })).toMatchObject({
      ok: false,
      field: 'quantity',
    })
  })

  test.each(['', '   ', '2.5', '2e0', '0x2'])('отклоняет ввод «%s» в поле количества', (value) => {
    expect(validateBookingForm(createForm(value))).toMatchObject({ ok: false, field: 'quantity' })
  })
})

describe('U3. Данные заявки', () => {
  test('убирает пробелы по краям имени и почты, сохраняя комментарий без изменений', () => {
    const comment = '  <b>пример</b>  '
    const input = { ...booking, name: ' Анна ', email: ' anna@example.com ', comment }

    expect(validateBooking(input)).toEqual({ ok: true, data: { ...booking, comment } })
  })

  test('принимает значения максимальной длины', () => {
    const input = {
      ...booking,
      name: 'а'.repeat(60),
      email: 'a'.repeat(115) + '@b.ru',
      comment: 'я'.repeat(200),
    }

    expect(validateBooking(input)).toEqual({ ok: true, data: input })
  })

  test.each([
    ['itemId', undefined],
    ['itemId', '   '],
    ['name', ' '],
    ['name', ' А '],
    ['name', 'а'.repeat(61)],
    ['email', 'anna@example'],
    ['email', 'a b@example.com'],
    ['email', 'a'.repeat(116) + '@b.ru'],
    ['quantity', null],
    ['comment', 123],
    ['comment', 'я'.repeat(201)],
  ])('указывает ошибку в поле %s (случай %#)', (field, value) => {
    expect(validateBooking({ ...booking, [field]: value })).toMatchObject({ ok: false, field })
  })

  test('отклоняет неверный формат заявки и дополнительные поля', () => {
    expect(validateBooking(null).ok).toBe(false)
    expect(validateBooking([booking]).ok).toBe(false)
    expect(validateBooking({ ...booking, status: 'active' }).ok).toBe(false)
  })

  test('при отмене допускает только поле status со значением cancelled', () => {
    expect(isCancellationRequest({ status: 'cancelled' })).toBe(true)
    expect(isCancellationRequest({ status: 'unknown' })).toBe(false)
    expect(isCancellationRequest({ status: 'active' })).toBe(false)
    expect(isCancellationRequest({ status: 'cancelled', quantity: 1 })).toBe(false)
  })
})
