import { beforeEach, expect, it, vi } from 'vitest'
import { setAsMember } from './asMember'
import { access, canUse, loadPeople, newMembers, setAccess, setServiceEnabled, withPeople, type Access } from './people'

const server = vi.hoisted(() => ({ userId: '', profiles: [] as unknown[], services: [] as unknown[] }))
vi.mock('./supabase', () => ({
  call: async () => {},
  db: {
    from: (table: 'profiles' | 'services') => ({
      select() {
        return this
      },
      eq(column: string, value: unknown) {
        server[table] = server[table].filter((row) => (row as Record<string, unknown>)[column] === value)
        return this
      },
      overrideTypes() {
        return this
      },
      throwOnError: async () => ({ data: [...server[table]] }),
    }),
  },
}))
vi.mock('./auth', () => ({ getCurrentUserId: async () => server.userId }))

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

const profile = (id: string, name: string, isAdmin = false, isOwner = false) =>
  ({ id, display_name: name, is_admin: isAdmin, is_owner: isOwner, can_use_expenses: true, can_use_dates: true })

beforeEach(() => {
  setAsMember(false)
  server.profiles = [profile('o', 'Zoë', true, true), profile('m', 'Émile'), profile('a', 'Anna', true)]
  server.services = [{ name: 'expenses', enabled: true }, { name: 'dates', enabled: false }]
})

async function open(userId: string) {
  server.userId = userId
  await access.refresh()
  const { you, isReallyAdmin } = access.read().data!
  return { you: you!, isReallyAdmin, ...(await loadPeople()) }
}

it('knows who the admins are, and puts everyone by name', async () => {
  const member = await open('m')
  expect(member.people.map(({ name }) => name)).toEqual(['Anna', 'Émile', 'Zoë'])
  expect([member.isAdmin, member.isReallyAdmin, member.you.rights.admin]).toEqual([false, false, false])
  const admin = await open('a')
  expect([admin.isAdmin, admin.isReallyAdmin, admin.you.rights.admin]).toEqual([true, true, true])
  const stranger = await open('gone')
  expect([stranger.isAdmin, stranger.isReallyAdmin]).toEqual([false, false])
})

it('takes the rights of an admin away while using the app as a regular user', async () => {
  setAsMember(true)
  const admin = await open('a')
  expect([admin.isAdmin, admin.isReallyAdmin]).toEqual([false, true])
  expect(admin.you.rights).toEqual({ admin: false, expenses: true, dates: true })
  // The owner then sees what is on for everyone.
  const owner = await open('o')
  expect(owner.you).toMatchObject({ isOwner: false, rights: { admin: false, expenses: true, dates: false } })
})
