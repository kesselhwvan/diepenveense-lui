import type { Group, Person } from './types'

export function personName(people: Person[], id: string): string {
  return people.find((person) => person.id === id)?.name ?? 'Onbekend'
}

/**
 * The names of who is on a list or date poll, or "Iedereen" if that is everyone who uses the app.
 * Without `people`, always the names.
 */
export function participants(group: Group, people?: Person[]): string {
  const memberIds = new Set(group.members.map((member) => member.id))
  if (people?.every((person) => memberIds.has(person.id))) return 'Iedereen'
  return group.members.map((member) => member.name).join(', ')
}
