import type { ComponentType } from 'react'
import { ExpensesFeature } from './features/expenses/ExpensesFeature'

export interface Service {
  /** First part of the address, such as /expenses. */
  path: string
  name: string
  description: string
  component: ComponentType
}

/** To add a service, add one entry here and one folder in src/features. */
export const services: Service[] = [
  {
    path: 'expenses',
    name: 'Wie betaalt wat',
    description: 'Deel de kosten van een reis of etentje',
    component: ExpensesFeature,
  },
]
