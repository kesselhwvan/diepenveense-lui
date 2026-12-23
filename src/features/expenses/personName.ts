import type { Person } from './types'

export function personName(people: Person[], id: string): string {
  return people.find((person) => person.id === id)?.name ?? 'Onbekend'
}
