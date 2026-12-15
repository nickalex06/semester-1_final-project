import { isObject } from '../domain/validation'

const key = 'language-club.draft:defense'
export const draftFields = ['itemId', 'name', 'email', 'quantity', 'comment'] as const
type Draft = Record<(typeof draftFields)[number], string>

function isDraft(value: unknown): value is Draft {
  return isObject(value) && draftFields.every((field) => typeof value[field] === 'string')
}

export function loadDraft(): Draft | null {
  const saved = localStorage.getItem(key)
  if (saved === null) return null

  const draft: unknown = JSON.parse(saved)
  if (!isDraft(draft)) throw new Error('Неверный формат черновика.')
  return draft
}

export function saveDraft(data: FormData) {
  const draft = Object.fromEntries(data)
  if (!isDraft(draft)) throw new Error('Неверный формат черновика.')
  localStorage.setItem(key, JSON.stringify(draft))
}

export function removeDraft() {
  localStorage.removeItem(key)
}
