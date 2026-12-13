import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { categories } from '../src/models/types.ts'
import { validateBooking } from '../src/domain/validation.ts'

const seedFile = join(import.meta.dirname, '../data/seed.json')
const dataDir = process.env.DATA_DIR || join(import.meta.dirname, '../.runtime')
const dataFile = join(dataDir, 'data.json')

function isValidItem(item) {
  return (
    typeof item.id === 'string' &&
    item.id.trim() !== '' &&
    typeof item.title === 'string' &&
    item.title.trim().length >= 3 &&
    item.title.trim().length <= 80 &&
    categories.includes(item.category) &&
    typeof item.description === 'string' &&
    item.description.length >= 40 &&
    item.description.length <= 400 &&
    ['A1', 'A2', 'B1', 'B2'].includes(item.feature) &&
    Number.isInteger(item.capacity) &&
    item.capacity >= 3 &&
    item.capacity <= 20
  )
}

function readFile(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'))
  if (!Array.isArray(data?.items) || !Array.isArray(data.bookings)) {
    throw new Error('В файле отсутствует каталог или список заявок.')
  }

  const itemIds = new Set()
  for (const item of data.items) {
    if (!isValidItem(item) || itemIds.has(item.id)) {
      throw new Error('В каталоге найдена некорректная встреча.')
    }
    itemIds.add(item.id)
  }

  const bookingIds = new Set()
  for (const booking of data.bookings) {
    const { id, status, createdAt, ...input } = booking
    if (
      typeof id !== 'string' ||
      !id.trim() ||
      bookingIds.has(id) ||
      !['active', 'cancelled'].includes(status) ||
      typeof createdAt !== 'string' ||
      Number.isNaN(Date.parse(createdAt)) ||
      !itemIds.has(input.itemId) ||
      !validateBooking(input).ok
    ) {
      throw new Error('В файле найдена некорректная заявка.')
    }
    bookingIds.add(id)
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
