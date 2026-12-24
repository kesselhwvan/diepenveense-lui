import type { Person, Trip } from './types'

export function personName(people: Person[], id: string): string {
  return people.find((person) => person.id === id)?.name ?? 'Onbekend'
}

export function participants(trip: Trip): string {
  return `Deelnemers: ${trip.members.map((member) => member.name).join(', ')}`
}
