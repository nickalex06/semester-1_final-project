import { afterEach, describe, expect, test, vi } from 'vitest'
import { cancelBooking, createBooking, getBookings, getItem, getItems } from '../src/api/client'

const item = {
  id: 'item-a',
  title: 'Знакомство в поезде',
  category: 'Английский',
  description: 'Представимся попутчику, узнаем, куда он едет, и расскажем о себе.',
  feature: 'A1',
  capacity: 5,
  remaining: 3,
}

const input = { itemId: item.id, name: 'Анна', email: 'anna@example.com', quantity: 2 }
const booking = {
  ...input,
  id: 'booking-1',
  status: 'active',
  comment: '',
  createdAt: '2026-12-13T10:00:00.000Z',
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('U4. Успешные ответы API', () => {
  test('получает каталог и подробности встречи', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json([item]))
      .mockResolvedValueOnce(Response.json(item))

    await expect(getItems()).resolves.toEqual([item])
    await expect(getItem(item.id)).resolves.toEqual(item)
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/items', '/api/items/item-a'])
  })

  test('принимает пустой список и список с заявкой', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([booking]))

    await expect(getBookings()).resolves.toEqual([])
    await expect(getBookings()).resolves.toEqual([booking])
  })

  test('отправляет данные заявки и получает запись с полями сервера', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json(booking, { status: 201 }))

    await expect(createBooking(input)).resolves.toEqual(booking)
    expect(fetch).toHaveBeenCalledWith('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  })

  test('при отмене отправляет только новый статус', async () => {
    const cancelled = { ...booking, status: 'cancelled' }
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(cancelled))

    await expect(cancelBooking(booking.id)).resolves.toEqual(cancelled)
    expect(fetch).toHaveBeenCalledWith('/api/bookings/booking-1', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'cancelled' }),
    })
  })
})

describe('U4. Ошибки API', () => {
  test('сохраняет код HTTP и причину отказа сервера', async () => {
    const error = { code: 'CAPACITY_EXCEEDED', message: 'Свободных мест недостаточно.' }
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ error }, { status: 409 }))

    await expect(createBooking(input)).rejects.toMatchObject({ ...error, status: 409 })
  })

  test('не принимает корректный каталог при ошибочном статусе HTTP', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json([item], { status: 500 }))
    await expect(getItems()).rejects.toMatchObject({ code: 'HTTP_ERROR', status: 500 })
  })

  test('отличает сбой сети от HTTP-ошибки и не повторяет отправку', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Нет связи'))

    await expect(createBooking(input)).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  test('отклоняет ответ с повреждённым JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{'))
    await expect(getItems()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  test('отклоняет каталог с недопустимым остатком', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json([item, { ...item, remaining: 6 }]),
    )
    await expect(getItems()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  test('отклоняет заявку с неверным типом количества', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json([{ ...booking, quantity: '2' }]))
    await expect(getBookings()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  test('не подтверждает отмену, если заявка осталась активной', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(booking))
    await expect(cancelBooking(booking.id)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })
})
