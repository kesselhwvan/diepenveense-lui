import { expect, it, vi } from 'vitest'
import { newMembers, withPeople } from './people'

vi.mock('./supabase', () => ({}))
vi.mock('./auth', () => ({}))

const people = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id }))
const some = (...ids: string[]) => people.filter((person) => ids.includes(person.id))
const show = (members: { id: string }[]) => members.map(({ id }) => id).join('')

it('always puts who makes something on it, except an admin who left themselves out', () => {
  const data = { people, currentPersonId: 'b', isAdmin: false }
  expect(show(newMembers(data, ['c', 'a']))).toBe('abc')
  expect(show(newMembers({ ...data, isAdmin: true }, ['c', 'a']))).toBe('ac')
  expect(show(newMembers({ ...data, isAdmin: true }, []))).toBe('b')
})

it('keeps who someone else added in the meantime', () => {
  // The form opened with a and b. Since then, d has joined.
  expect(show(withPeople(people, some('a', 'b', 'd'), ['a', 'c'], ['a', 'b']))).toBe('acd')
})
