import type { Group, Person } from './types'

export function personName(people: Person[], id: string): string {
  return people.find((person) => person.id === id)?.name ?? 'Onbekend'
}

export function participants(group: Group): string {
  return group.members.map((member) => member.name).join(', ')
}
