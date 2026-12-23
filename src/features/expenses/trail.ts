import type { Crumb } from '../../components/Page'
import type { Trip } from './types'

export const listsTrail: Crumb[] = [{ to: '/', label: 'Diensten' }]

export const listTrail: Crumb[] = [...listsTrail, { to: '/expenses', label: 'Wie betaalt wat' }]

export function insideListTrail(trip: Trip): Crumb[] {
  return [...listTrail, { to: `/expenses/${trip.id}`, label: trip.name }]
}
