import type { Booking, BookingStatus, ItemWithRemaining } from '../models/types'
import { loadHiddenBookings, saveHiddenBookings } from '../storage/hidden-bookings'

const list = document.querySelector<HTMLUListElement>('#booking-list')!
const history = document.querySelector<HTMLDetailsElement>('#booking-history')!
const historyList = document.querySelector<HTMLUListElement>('#history-list')!
const historyCount = document.querySelector('#history-count')!
const historyStatus = document.querySelector('#history-status')!
const clearCancelled = document.querySelector<HTMLButtonElement>('#clear-cancelled')!
const template = document.querySelector<HTMLTemplateElement>('#booking-row')!
const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' })

let hiddenIds = new Set<string>()
try {
  hiddenIds = loadHiddenBookings()
} catch {
  historyStatus.textContent = 'Не удалось прочитать настройки списка. Показаны все заявки.'
}

function getStatusLabel(status: BookingStatus): string {
  return status === 'active' ? 'Действует' : 'Отменена'
}
export function showBookings(
  bookings: Booking[],
  meetings: ItemWithRemaining[],
  onCancel: (id: string) => void,
) {
  function updateHistory() {
    showBookings(bookings, meetings, onCancel)
    document.querySelector('#cancel-status')!.textContent = ''
    try {
      saveHiddenBookings(hiddenIds)
      historyStatus.textContent = ''
    } catch {
      historyStatus.textContent = 'Не удалось сохранить изменения списка в браузере.'
    }
    if (history.hidden) clearCancelled.focus()
    else history.querySelector('summary')!.focus()
  }

  list.replaceChildren()
  historyList.replaceChildren()
  const visibleCancelled: string[] = []
  for (const booking of bookings) {
    const row = document.importNode(template.content, true).querySelector('li')!
    const meeting = meetings.find((item) => item.id === booking.itemId)
    const title = meeting?.title ?? 'Встреча ' + booking.itemId
    const date = dateFormat.format(new Date(booking.createdAt))
    row.querySelector('.request__title')!.textContent = title
    row.querySelector('.request__summary')!.textContent =
      `${booking.name} · Мест: ${booking.quantity} · ${date}`
    row.querySelector('.request__comment')!.textContent = booking.comment

    const status = row.querySelector('.request__status')!
    status.textContent = getStatusLabel(booking.status)
    const button = row.querySelector('button')!
    const hidden = booking.status === 'cancelled' && hiddenIds.has(booking.id)
    if (booking.status === 'active') {
      button.setAttribute('aria-label', `Отменить заявку на встречу «${title}», ${booking.name}`)
      button.addEventListener('click', () => onCancel(booking.id))
    } else {
      status.classList.add('request__status--cancelled')
      if (!hidden) visibleCancelled.push(booking.id)
      button.className = 'request__remove'
      button.textContent = hidden ? 'Вернуть в список' : 'Убрать из списка'
      button.setAttribute(
        'aria-label',
        `${button.textContent} заявку на встречу «${title}», ${booking.name}`,
      )
      button.addEventListener('click', () => {
        if (hidden) hiddenIds.delete(booking.id)
        else {
          hiddenIds.add(booking.id)
          history.open = false
        }
        updateHistory()
      })
    }
    const target = hidden ? historyList : list
    target.append(row)
  }

  historyCount.textContent = String(historyList.childElementCount)
  history.hidden = historyList.childElementCount === 0
  if (history.hidden) history.open = false
  clearCancelled.hidden = visibleCancelled.length === 0
  clearCancelled.onclick = () => {
    for (const id of visibleCancelled) hiddenIds.add(id)
    history.open = false
    updateHistory()
  }
}
