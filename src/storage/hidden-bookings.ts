const key = 'language-club.hidden-bookings'

export function loadHiddenBookings(): Set<string> {
  const saved = localStorage.getItem(key)
  if (saved === null) return new Set()

  const ids: unknown = JSON.parse(saved)
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string')) {
    throw new Error('Неверный формат списка скрытых заявок.')
  }
  return new Set(ids)
}

export function saveHiddenBookings(ids: Set<string>) {
  if (ids.size === 0) {
    localStorage.removeItem(key)
    return
  }
  localStorage.setItem(key, JSON.stringify([...ids]))
}
