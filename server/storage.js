import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isBooking, isItem } from '../src/domain/validation.ts'

const seedFile = join(import.meta.dirname, '../data/seed.json')
const dataDir = process.env.DATA_DIR || join(import.meta.dirname, '../.runtime')
const dataFile = join(dataDir, 'data.json')

function readFile(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'))
  if (!Array.isArray(data?.items) || !Array.isArray(data.bookings)) {
    throw new Error('В файле отсутствует каталог или список заявок.')
  }

  const itemIds = new Set()
  for (const item of data.items) {
    if (!isItem(item) || itemIds.has(item.id)) {
      throw new Error('В каталоге найдена некорректная встреча.')
    }
    itemIds.add(item.id)
  }

  const bookingIds = new Set()
  for (const booking of data.bookings) {
    if (!isBooking(booking) || bookingIds.has(booking.id) || !itemIds.has(booking.itemId)) {
      throw new Error('В файле найдена некорректная заявка.')
    }
    bookingIds.add(booking.id)
  }

  return data
}

export function readData() {
  return readFile(dataFile)
}

export function saveData(data) {
  const tempFile = dataFile + '.tmp'
  writeFileSync(tempFile, JSON.stringify(data, null, 2) + '\n', 'utf8')
  renameSync(tempFile, dataFile)
}

export function resetData() {
  const { items } = readFile(seedFile)
  mkdirSync(dataDir, { recursive: true })
  saveData({ items, bookings: [] })
}

export function initData() {
  if (!existsSync(dataFile)) {
    resetData()
  }
}
