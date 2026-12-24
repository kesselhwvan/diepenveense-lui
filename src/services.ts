import type { ComponentType } from 'react'
import { lists } from './data/expenses'
import { polls } from './data/polls'
import { DatesFeature } from './features/dates/DatesFeature'
import { ExpensesFeature } from './features/expenses/ExpensesFeature'

export interface Service {
  /** First part of the address, such as /expenses. */
  path: string
  name: string
  component: ComponentType
  /** Gets the data ready while the start page is still open. */
  preload: () => Promise<void>
}

/** To add a service, add one entry here and one folder in src/features. */
export const services: Service[] = [
  {
    path: 'expenses',
    name: 'Wie betaalt wat',
    component: ExpensesFeature,
    preload: lists.refresh,
  },
  {
    path: 'dates',
    name: 'Datumprikker',
    component: DatesFeature,
    preload: polls.refresh,
  },
]
