import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { calculateRemaining } from '../src/domain/availability.ts'
import { initData, readData } from './storage.js'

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

function handleRequest(request, response) {
  const path = request.url.split('?')[0]
  const itemRoute = path.match(/^\/api\/items\/([^/]+)$/)
  const isApi = path === '/api/items' || path === '/api/bookings' || itemRoute
  const isPage = path === '/' || path === '/index.html'
  const isAsset = /^\/assets\/[\w-]+\.(css|js|svg)$/.test(path)

  if (!isApi && !isPage && !isAsset) {
    return sendError(response, 404, 'NOT_FOUND', 'Маршрут не найден.')
  }

  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return sendError(response, 405, 'METHOD_NOT_ALLOWED', 'Разрешён только метод GET.')
  }

  if (isPage || isAsset) {
    return sendFile(response, isPage ? 'index.html' : path)
  }

  try {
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
    sendError(response, 500, 'STORAGE_ERROR', 'Не удалось прочитать данные клуба.')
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
