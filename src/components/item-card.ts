import type { Category, ItemWithRemaining } from '../models/types'
import styles from './item-card.css?inline'

const flags: Record<Category, string> = {
  Английский: 'flag--en',
  Испанский: 'flag--es',
  Французский: 'flag--fr',
}

const template = document.querySelector<HTMLTemplateElement>('#card')!

export class ItemCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' })
  private button: HTMLButtonElement
  private meeting?: ItemWithRemaining

  constructor() {
    super()
    const style = document.createElement('style')
    style.textContent = styles
    this.root.append(style, document.importNode(template.content, true))
    this.button = this.root.querySelector('button')!
  }

  get item(): ItemWithRemaining | undefined {
    return this.meeting
  }

  set item(item: ItemWithRemaining) {
    this.meeting = item
    this.root.querySelector('.card__flag')!.className = 'card__flag flag ' + flags[item.category]
    this.root.querySelector('.card__category')!.textContent = item.category
    this.root.querySelector('h3')!.textContent = item.title
    this.root.querySelector('.card__level')!.textContent = 'Уровень ' + item.feature
    this.root.querySelector('.card__seats')!.textContent = 'Свободно мест: ' + item.remaining
    this.root.querySelector('.card__description')!.textContent = item.description
    this.button.setAttribute('aria-label', 'Выбрать встречу «' + item.title + '»')
  }

  set selected(value: boolean) {
    this.toggleAttribute('selected', value)
    this.button.setAttribute('aria-current', String(value))
  }

  private select = () => {
    if (!this.meeting || this.hasAttribute('details')) return
    this.button.dispatchEvent(
      new CustomEvent('defense-select', {
        detail: { id: this.meeting.id },
        bubbles: true,
        composed: true,
      }),
    )
  }

  connectedCallback() {
    this.button.addEventListener('click', this.select)
  }

  disconnectedCallback() {
    this.button.removeEventListener('click', this.select)
  }
}

customElements.define('item-card', ItemCard)
