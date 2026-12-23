export interface Person {
  id: string
  name: string
}

export interface Trip {
  id: string
  name: string
  members: Person[]
}

export interface ExpenseShare {
  personId: string
  cents: number
}

export interface Expense {
  id: string
  tripId: string
  payerId: string
  /** Whole cents. The shares always add up to this amount. */
  cents: number
  description: string
  /** YYYY-MM-DD */
  date: string
  shares: ExpenseShare[]
}

export type NewExpense = Omit<Expense, 'id'>
