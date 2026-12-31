import { expect, it, vi } from 'vitest'
import { access, canUse, newMembers, setAccess, setServiceEnabled, withPeople, type Access } from './people'

vi.mock('./supabase', () => ({ call: async () => {} }))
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

const rights = { admin: false, expenses: true, dates: true }
const start: Access = {
  people: [
    { id: 'a', name: 'a', isOwner: true, rights: { ...rights, admin: true } },
    { id: 'b', name: 'b', isOwner: false, rights },
    { id: 'c', name: 'c', isOwner: false, rights },
  ],
  you: { id: 'b', name: 'b', isOwner: false, rights },
  isReallyAdmin: true,
  enabled: ['expenses', 'dates'],
}
const dates = () => access.read().data!.people.map((person) => person.rights.dates)

it('knows who can use what', () => {
  expect(canUse(undefined, 'dates')).toBe(true)
  const without = { ...rights, dates: false }
  expect(canUse({ ...start, you: { ...start.you!, rights: without } }, 'dates')).toBe(false)
  expect(canUse({ ...start, you: { ...start.you!, rights: without } }, 'expenses')).toBe(true)
  expect(canUse({ ...start, you: { ...start.people[0]!, rights: without } }, 'dates')).toBe(true)
})

it('shows a changed right at once, for that person only', () => {
  access.set(start)
  void setAccess('b', 'dates', false).catch(() => {})
  expect(dates()).toEqual([true, false, true])
  expect(access.read().data!.you).toMatchObject({ id: 'b', rights: { dates: false } })
})

it('turns a service off for everyone but the owner', () => {
  access.set(start)
  void setServiceEnabled('dates', false).catch(() => {})
  expect(dates()).toEqual([true, false, false])
  expect(access.read().data).toMatchObject({ enabled: ['expenses'], you: { id: 'b', rights: { dates: false } } })
})
