import type { ComponentType } from 'react'
import { preload } from './data/cache'
import { listPolls } from './data/polls'
import { DatesFeature } from './features/dates/DatesFeature'
import { pollsPageKey } from './features/dates/polls'
import { ExpensesFeature } from './features/expenses/ExpensesFeature'
import { loadTripsPage, tripsPageKey } from './features/expenses/loadPages'

export interface Service {
  /** First part of the address, such as /expenses. */
  path: string
  name: string
  component: ComponentType
  /** Loads the first page ahead, while the start page is still open. */
  preload: () => void
}

/** To add a service, add one entry here and one folder in src/features. */
export const services: Service[] = [
  {
    path: 'expenses',
    name: 'Wie betaalt wat',
    component: ExpensesFeature,
    preload: () => preload(tripsPageKey, loadTripsPage),
  },
  {
    path: 'dates',
    name: 'Datumprikker',
    component: DatesFeature,
    preload: () => preload(pollsPageKey, listPolls),
  },
]
