export const categories = ['Английский', 'Испанский', 'Французский'] as const
export type Category = (typeof categories)[number]
export type LanguageLevel = 'A1' | 'A2' | 'B1' | 'B2'
export type BookingStatus = 'active' | 'cancelled'

export interface Item {
  id: string
  title: string
  category: Category
  description: string
  feature: LanguageLevel
  capacity: number
}

export interface ItemWithRemaining extends Item {
  remaining: number
}

export interface BookingInput {
  itemId: string
  name: string
  email: string
  quantity: number
  comment?: string
}

export interface Booking extends BookingInput {
  id: string
  comment: string
  status: BookingStatus
  createdAt: string
}
