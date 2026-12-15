import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { calculateRemaining, canBook } from '../src/domain/availability.ts'
import { isCancellationRequest, validateBooking } from '../src/domain/validation.ts'
import { initData, readData, saveData } from './storage.js'

const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '127.0.0.1'
const dist = join(import.meta.dirname, '../dist')

function sendJson(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(data))
}

function sendError(response, status, code, message) {
  sendJson(response, status, { error: { code, message } })
}

function sendFile(response, path) {
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
  }

  try {
    const file = readFileSync(join(dist, path))
    response.writeHead(200, { 'Content-Type': types[extname(path)] })
    response.end(file)
  } catch {
    sendError(response, 404, 'NOT_FOUND', 'Файл не найден. Соберите сайт командой npm run build.')
  }
}

async function readJson(request) {
  request.setEncoding('utf8')
  let text = ''
  for await (const chunk of request) {
    text += chunk
  }
  return JSON.parse(text)
}

function createBooking(response, body) {
  const result = validateBooking(body, 3)
  if (!result.ok) {
    return sendError(response, 400, 'VALIDATION_ERROR', result.message)
  }

  const data = readData()
  const item = data.items.find((item) => item.id === result.data.itemId)
  if (!item) {
    return sendError(response, 404, 'NOT_FOUND', 'Встреча не найдена.')
  }

  const remaining = calculateRemaining(item, data.bookings)
  if (!canBook(result.data.quantity, remaining)) {
    return sendError(response, 409, 'CAPACITY_EXCEEDED', 'Свободных мест недостаточно.')
  }

  const booking = {
    id: randomUUID(),
    ...result.data,
    status: 'active',
    createdAt: new Date().toISOString(),
  }
  data.bookings.push(booking)
  saveData(data)
  sendJson(response, 201, booking)
}

function cancelBooking(response, id, body) {
  if (!isCancellationRequest(body)) {
    return sendError(
      response,
      400,
      'VALIDATION_ERROR',
      'Для отмены укажите только статус cancelled.',
    )
  }

  const data = readData()
  const booking = data.bookings.find((booking) => booking.id === id)
  if (!booking) {
    return sendError(response, 404, 'NOT_FOUND', 'Заявка не найдена.')
  }

  if (booking.status === 'active') {
    booking.status = 'cancelled'
    saveData(data)
  }
  sendJson(response, 200, booking)
}

async function handleRequest(request, response) {
  const path = request.url.split('?')[0]
  const itemRoute = path.match(/^\/api\/items\/([^/]+)$/)
  const bookingRoute = path.match(/^\/api\/bookings\/([^/]+)$/)
  const isApi = path === '/api/items' || path === '/api/bookings' || itemRoute || bookingRoute
  const isPage = path === '/' || path === '/index.html'
  const isAsset = /^\/assets\/[\w-]+\.(css|js|svg)$/.test(path)

  if (!isApi && !isPage && !isAsset) {
    return sendError(response, 404, 'NOT_FOUND', 'Маршрут не найден.')
  }

  let methods = ['GET']
  if (path === '/api/bookings') methods = ['GET', 'POST']
  if (bookingRoute) methods = ['PATCH']

  if (!methods.includes(request.method)) {
    response.setHeader('Allow', methods.join(', '))
    return sendError(response, 405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается для этого пути.')
  }

  if (isPage || isAsset) {
    return sendFile(response, isPage ? 'index.html' : path)
  }

  let body
  if (request.method === 'POST' || request.method === 'PATCH') {
    const type = request.headers['content-type']?.split(';')[0].trim().toLowerCase()
    if (type !== 'application/json') {
      return sendError(response, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Передайте данные в формате JSON.')
    }

    try {
      body = await readJson(request)
    } catch {
      return sendError(response, 400, 'INVALID_JSON', 'Не удалось разобрать JSON.')
    }
  }

  try {
    if (request.method === 'POST') return createBooking(response, body)
    if (bookingRoute) return cancelBooking(response, bookingRoute[1], body)

    const { items, bookings } = readData()

    if (path === '/api/bookings') {
      bookings.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      return sendJson(response, 200, bookings)
    }

    const catalog = items.map((item) => ({
      ...item,
      remaining: calculateRemaining(item, bookings),
    }))

    if (itemRoute) {
      const item = catalog.find((item) => item.id === itemRoute[1])
      if (!item) {
        return sendError(response, 404, 'NOT_FOUND', 'Встреча не найдена.')
      }
      return sendJson(response, 200, item)
    }

    sendJson(response, 200, catalog)
  } catch {
    sendError(response, 500, 'STORAGE_ERROR', 'Не удалось прочитать или сохранить данные клуба.')
  }
}

try {
  initData()
} catch {
  console.error('Не удалось создать файл данных. Проверьте каталог и права на запись.')
}

const server = createServer(handleRequest)
server.on('error', () => {
  console.error('Не удалось запустить сервер. Проверьте адрес и порт.')
  process.exitCode = 1
})
server.listen(port, host, () => {
  console.log(`Сервер клуба запущен: http://${host}:${server.address().port}`)
})
