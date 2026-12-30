import type { ComponentType } from 'react'
import { lists } from './data/expenses'
import type { ServicePath } from './data/people'
import { polls } from './data/polls'
import { DatesFeature } from './features/dates/DatesFeature'
import { ExpensesFeature } from './features/expenses/ExpensesFeature'

export interface Service {
  /** First part of the address, such as /expenses. */
  path: ServicePath
  name: string
  component: ComponentType
  /** Gets the data ready while the start page is still open. */
  preload: () => Promise<void>
}

/**
 * To add a service, add one entry here and one folder in src/features. Its path is also a right
 * that an admin can turn off: see src/data/people.ts, and `services`, `private.can_use` and
 * `set_access` in the database.
 */
export const services: Service[] = [
  {
    path: 'expenses',
    name: 'WieBetaaltWat',
    component: ExpensesFeature,
    preload: lists.refreshIfNeeded,
  },
  {
    path: 'dates',
    name: 'Datumprikker',
    component: DatesFeature,
    preload: polls.refreshIfNeeded,
  },
]
