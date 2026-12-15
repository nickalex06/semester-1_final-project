import { ApiError, cancelBooking, createBooking, getBookings, getItems } from '../api/client'
import { ItemCard } from '../components/item-card'
import type { Booking, BookingInput, ItemWithRemaining } from '../models/types'
import { loadFilters, saveFilters } from '../storage/filters'
import {
  formStatus,
  initBookingForm,
  onFormChange,
  resetForm,
  setSubmitting,
  submit,
} from './booking-form'
import { showBookings } from './booking-list'

const languages = document.querySelectorAll<HTMLButtonElement>('.language')
const search = document.querySelector<HTMLInputElement>('#search')!
const reset = document.querySelector<HTMLButtonElement>('#reset')!
const refresh = document.querySelector<HTMLButtonElement>('#refresh')!
const title = document.querySelector('#catalog-title')!
const count = document.querySelector('#count')!
const status = document.querySelector('#catalog-status')!
const filterStatus = document.querySelector('#filter-status')!
const empty = document.querySelector<HTMLElement>('#empty')!
const cards = document.querySelector<HTMLElement>('#cards')!
const booking = document.querySelector<HTMLElement>('#booking')!
const details = document.querySelector<HTMLElement>('#details')!
const itemId = document.querySelector<HTMLInputElement>('[name="itemId"]')!
const selectedMeeting = document.querySelector<HTMLElement>('#selected-meeting')!
const refreshBookings = document.querySelector<HTMLButtonElement>('#refresh-bookings')!
const bookingsStatus = document.querySelector<HTMLElement>('#bookings-status')!
const cancelStatus = document.querySelector<HTMLElement>('#cancel-status')!
const list = document.querySelector<HTMLElement>('#booking-list')!

let meetings: ItemWithRemaining[] | null = null
let bookings: Booking[] = []
let language = ''
let busy = false

function showMeetings() {
  const query = search.value.trim().toLowerCase()
  reset.hidden = !query && !language
  title.textContent = query || language ? 'Найдено встреч' : 'Все встречи'
  if (!meetings) return

  const results = meetings.filter((item) => {
  return (
    (!language || item.category === language) &&
    (item.title.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query))
  )
})


  cards.replaceChildren()
  count.textContent = String(results.length)
  empty.hidden = meetings.length === 0 || results.length > 0

  for (const item of results) {
    const card = new ItemCard()
    card.item = item
    card.selected = item.id === itemId.value
    cards.append(card)
  }
}

function selectMeeting(id: string) {
  const meeting = meetings?.find((item) => item.id === id)
  if (itemId.value !== meeting?.id) onFormChange()
  itemId.value = meeting?.id ?? ''
  selectedMeeting.hidden = !meeting
  selectedMeeting.textContent = meeting ? 'Встреча: ' + meeting.title : ''

  if (meeting) {
    const card = new ItemCard()
    card.setAttribute('details', '')
    card.item = meeting
    details.replaceChildren(card)
  } else {
    details.textContent = id
      ? 'Выбранной встречи больше нет в каталоге. Выберите другую встречу.'
      : 'Выберите встречу в каталоге, чтобы увидеть подробности.'
  }

  for (const card of cards.children) {
    if (card instanceof ItemCard) card.selected = card.item?.id === itemId.value
  }
}

function selectLanguage(value: string) {
  language = value
  for (const button of languages) {
    button.setAttribute('aria-pressed', String(button.textContent.trim() === language))
  }
  showMeetings()
}

function rememberFilters() {
  try {
    saveFilters(search.value, language)
    filterStatus.textContent = ''
  } catch {
    filterStatus.textContent = 'Не удалось сохранить фильтры для этой вкладки.'
  }
}

function restoreFilters() {
  try {
    const filters = loadFilters()
    if (!filters) return
    search.value = filters.search
    selectLanguage(filters.language)
  } catch {
    filterStatus.textContent = 'Не удалось восстановить фильтры. Выберите их заново.'
  }
}

function setBusy(value: boolean) {
  busy = value
  submit.disabled = value
  refresh.disabled = value
  for (const button of document.querySelectorAll<HTMLButtonElement>('#bookings button')) {
    button.disabled = value
  }
}

async function loadData() {
  setBusy(true)
  cards.setAttribute('aria-busy', 'true')
  list.setAttribute('aria-busy', 'true')
  status.textContent = 'Загрузка встреч…'
  bookingsStatus.textContent = 'Загрузка заявок…'
  const [catalog, history] = await Promise.allSettled([getItems(), getBookings()])

  if (catalog.status === 'fulfilled') {
    meetings = catalog.value.sort((a, b) => a.feature.localeCompare(b.feature))
    status.textContent = meetings.length ? '' : 'В каталоге пока нет встреч.'
    refresh.textContent = 'Обновить'
    showMeetings()
    if (itemId.value) selectMeeting(itemId.value)
  } else {
    const reason =
      catalog.reason instanceof Error
        ? catalog.reason.message.replace(/\.$/, '')
        : 'неизвестная ошибка'
    status.textContent = `Не удалось загрузить каталог: ${reason}. Повторите попытку.`
    if (meetings?.length) status.textContent += ' Показаны предыдущие данные.'
    refresh.textContent = 'Повторить'
  }

  if (history.status === 'fulfilled') {
    bookings = history.value
    bookingsStatus.textContent = bookings.length ? '' : 'Заявок пока нет.'
  } else {
    const reason =
      history.reason instanceof Error ? history.reason.message : 'Не удалось загрузить заявки.'
    bookingsStatus.textContent = bookings.length ? reason + ' Список может быть неполным.' : reason
  }
  showBookings(bookings, meetings ?? [], cancel)
  const updated = catalog.status === 'fulfilled' && history.status === 'fulfilled'
  refreshBookings.textContent = updated ? 'Обновить' : 'Повторить'
  cards.setAttribute('aria-busy', 'false')
  list.setAttribute('aria-busy', 'false')
  setBusy(false)
  return updated
}

function failureMessage(error: unknown) {
  if (error instanceof ApiError && error.status) return error.message
  const reason = error instanceof ApiError ? error.message : 'Не удалось подтвердить результат.'
  return reason + ' Перед повтором обновите список заявок.'
}

async function refreshData() {
  if (await loadData()) {
    formStatus.textContent = ''
    cancelStatus.textContent = ''
  }
}

async function submitBooking(input: BookingInput) {
  if (busy) return
  setBusy(true)
  setSubmitting(true)
  cards.inert = true
  formStatus.textContent = 'Отправка заявки…'
  cancelStatus.textContent = ''
  try {
    const created = await createBooking(input)
    bookings.unshift(created)
  } catch (error) {
    formStatus.textContent = failureMessage(error)
    setBusy(false)
    return
  } finally {
    setSubmitting(false)
    cards.inert = false
  }

  resetForm()
  formStatus.textContent = 'Заявка сохранена.'
  if (!(await loadData())) {
    formStatus.textContent =
      'Заявка сохранена, но не все данные обновились. Обновите список заявок.'
  }
}

async function cancel(id: string) {
  if (busy) return
  setBusy(true)
  formStatus.textContent = ''
  cancelStatus.textContent = 'Отмена заявки…'
  try {
    const cancelled = await cancelBooking(id)
    bookings = bookings.map((entry) => (entry.id === id ? cancelled : entry))
  } catch (error) {
    cancelStatus.textContent = failureMessage(error)
    setBusy(false)
    return
  }

  cancelStatus.textContent = 'Заявка отменена.'
  if (!(await loadData())) {
    cancelStatus.textContent =
      'Заявка отменена, но не все данные обновились. Обновите список заявок.'
  }
}

export function initCatalog() {
  initBookingForm(() => selectMeeting(''), submitBooking)
  restoreFilters()

  for (const button of languages) {
    button.addEventListener('click', () => {
      const value = button.textContent.trim()
      selectLanguage(value === language ? '' : value)
      rememberFilters()
    })
  }

  search.addEventListener('input', () => {
    showMeetings()
    rememberFilters()
  })
  reset.addEventListener('click', () => {
    search.value = ''
    selectLanguage('')
    rememberFilters()
    search.focus()
  })
  cards.addEventListener('defense-select', (event) => {
    if (event instanceof CustomEvent && typeof event.detail?.id === 'string') {
      selectMeeting(event.detail.id)
      booking.focus()
    }
  })
  refresh.addEventListener('click', refreshData)
  refreshBookings.addEventListener('click', refreshData)
  void loadData()
}
