import { validateBookingForm } from '../domain/validation'
import { draftFields, loadDraft, removeDraft, saveDraft } from '../storage/draft'

const form = document.querySelector<HTMLFormElement>('#booking-form')!
const selectedMeeting = document.querySelector<HTMLElement>('#selected-meeting')!
const formStatus = document.querySelector<HTMLElement>('#form-status')!
const draftStatus = document.querySelector<HTMLElement>('#draft-status')!
const save = document.querySelector<HTMLButtonElement>('#save-draft')!
const clear = document.querySelector<HTMLButtonElement>('#clear-form')!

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
}

function checkForm(event: SubmitEvent) {
  event.preventDefault()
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
  formStatus.textContent = 'Поля заполнены верно. Заявка не отправлена.'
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

export function initBookingForm(clearSelection: () => void) {
  restoreDraft()
  form.addEventListener('submit', checkForm)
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
    form.reset()
    clearSelection()
    clearValidation()
    try {
      removeDraft()
      draftStatus.textContent = 'Форма очищена.'
    } catch {
      draftStatus.textContent = 'Форма очищена, но удалить черновик из браузера не удалось.'
    }
  })
}
