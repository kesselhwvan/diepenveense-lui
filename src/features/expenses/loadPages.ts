import { getCurrentPersonId, getTrip, listExpenses, listTrips } from '../../data/expenses'

export const tripsPageKey = 'trips'

export function loadTripsPage() {
  return Promise.all([listTrips(), getCurrentPersonId()])
}

export function tripPageKey(tripId: string) {
  return `trip/${tripId}`
}

export function loadTripPage(tripId: string) {
  return Promise.all([getTrip(tripId), listExpenses(tripId), getCurrentPersonId()])
}
