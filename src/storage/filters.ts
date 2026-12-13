import { isObject } from '../domain/validation'
import { categories } from '../models/types'

const key = 'language-club.filters'

export function loadFilters() {
  const saved = sessionStorage.getItem(key)
  if (saved === null) return null

  const filters: unknown = JSON.parse(saved)
  if (
    !isObject(filters) ||
    typeof filters.search !== 'string' ||
    typeof filters.language !== 'string' ||
    (filters.language !== '' && !categories.some((category) => category === filters.language))
  ) {
    throw new Error('Неверный формат фильтров.')
  }
  return { search: filters.search, language: filters.language }
}

export function saveFilters(search: string, language: string) {
  if (!search && !language) {
    sessionStorage.removeItem(key)
    return
  }
  sessionStorage.setItem(key, JSON.stringify({ search, language }))
}
