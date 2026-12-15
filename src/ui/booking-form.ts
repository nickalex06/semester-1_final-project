import { validateBookingForm } from '../domain/validation'
import type { BookingInput } from '../models/types'
import { draftFields, loadDraft, removeDraft, saveDraft } from '../storage/draft'

const form = document.querySelector<HTMLFormElement>('#booking-form')!
const selectedMeeting = document.querySelector<HTMLElement>('#selected-meeting')!
export const formStatus = document.querySelector<HTMLElement>('#form-status')!
const draftStatus = document.querySelector<HTMLElement>('#draft-status')!
const save = document.querySelector<HTMLButtonElement>('#save-draft')!
const clear = document.querySelector<HTMLButtonElement>('#clear-form')!
export const submit = form.querySelector<HTMLButtonElement>('[type="submit"]')!
const comment = form.querySelector<HTMLTextAreaElement>('[name="comment"]')!
const commentCount = document.querySelector('#comment-count')!

function updateCommentCount() {
  commentCount.textContent = String(comment.value.length)
}

function clearValidation() {
  formStatus.textContent = ''
  for (const error of form.querySelectorAll('.form__error')) {
    error.textContent = ''
  }
  form.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid')
}
export function onFormChange() {
  clearValidation()
  draftStatus.textContent = ''
  updateCommentCount()
}

export function resetForm() {
  form.reset()
  onFormChange()
  try {
    removeDraft()
  } catch {
    draftStatus.textContent = 'Удалить черновик из браузера не удалось.'
  }
}

export function setSubmitting(value: boolean) {
  for (const field of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'input, textarea',
  )) {
    field.disabled = value
  }
  save.disabled = value
  clear.disabled = value
  submit.textContent = value ? 'Отправка…' : 'Забронировать'
}

function checkForm(event: SubmitEvent, onSubmit: (input: BookingInput) => void) {
  event.preventDefault()
  if (submit.disabled) return
  clearValidation()
  const result = validateBookingForm(new FormData(form))

  if (!result.ok) {
    if (!result.field) {
      formStatus.textContent = result.message
      return
    }

    const error = document.getElementById(result.field + '-error')!
    error.textContent = result.message
    const field = form.elements.namedItem(result.field)
    if (result.field === 'itemId') {
      error.focus()
    } else if (field instanceof HTMLElement) {
      field.setAttribute('aria-invalid', 'true')
      field.focus()
    }
    return
  }

  if (selectedMeeting.hidden) {
    formStatus.textContent = 'Сначала загрузите каталог, чтобы проверить встречу из черновика.'
    return
  }

  onSubmit(result.data)
}

function restoreDraft() {
  try {
    const draft = loadDraft()
    if (!draft) return

    for (const name of draftFields) {
      const field = form.elements.namedItem(name)
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
        field.value = draft[name]
      }
    }
    draftStatus.textContent = 'Черновик восстановлен.'
  } catch {
    draftStatus.textContent = 'Не удалось прочитать черновик. Форму можно заполнить заново.'
  }
}

export function initBookingForm(
  clearSelection: () => void,
  onSubmit: (input: BookingInput) => void,
) {
  restoreDraft()
updateCommentCount()
  form.addEventListener('submit', (event) => checkForm(event, onSubmit))
  form.addEventListener('input', onFormChange)

  save.addEventListener('click', () => {
    try {
      saveDraft(new FormData(form))
      draftStatus.textContent = 'Черновик сохранён в этом браузере.'
    } catch {
      draftStatus.textContent = 'Не удалось сохранить черновик. Проверьте настройки браузера.'
    }
  })

  clear.addEventListener('click', () => {
    clearSelection()
    resetForm()
    formStatus.textContent = 'Форма очищена.'
  })
}
