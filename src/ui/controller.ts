import { getItems } from '../api/client'
import { ItemCard } from '../components/item-card'
import type { ItemWithRemaining } from '../models/types'
import { loadFilters, saveFilters } from '../storage/filters'
import { initBookingForm, onFormChange } from './booking-form'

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

let meetings: ItemWithRemaining[] | null = null
let language = ''

function showMeetings() {
  const query = search.value.trim().toLowerCase()
  reset.hidden = !query && !language
  title.textContent = query || language ? 'Найдено встреч' : 'Все встречи'
  if (!meetings) return

  const results = meetings.filter((item) => {
    return (!language || item.category === language) && item.title.toLowerCase().includes(query)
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

async function loadMeetings() {
  refresh.disabled = true
  cards.setAttribute('aria-busy', 'true')
  status.textContent = 'Загрузка встреч…'
  try {
    const items = await getItems()
    meetings = items.sort((a, b) => a.feature.localeCompare(b.feature))
    status.textContent = meetings.length ? '' : 'В каталоге пока нет встреч.'
    refresh.textContent = 'Обновить'
    showMeetings()
    if (itemId.value) selectMeeting(itemId.value)
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Не удалось загрузить встречи.'
    status.textContent = meetings?.length ? reason + ' Показаны предыдущие данные.' : reason
    refresh.textContent = 'Повторить'
  } finally {
    refresh.disabled = false
    cards.setAttribute('aria-busy', 'false')
  }
}

export function initCatalog() {
  initBookingForm(() => selectMeeting(''))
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
  cards.addEventListener('item-select', (event) => {
    if (event instanceof CustomEvent && typeof event.detail?.id === 'string') {
      selectMeeting(event.detail.id)
      booking.focus()
    }
  })
  refresh.addEventListener('click', loadMeetings)
  void loadMeetings()
}
