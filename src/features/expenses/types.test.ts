import { expect, it } from 'vitest'
import { canOpen, isMember } from '../groups/types'
import { isOpen, notReady, type Trip } from './types'

const trip: Trip = {
  id: 't',
  name: 'Reis',
  members: [
    { id: 'a', name: 'Anna' },
    { id: 'b', name: 'Bram' },
  ],
  locked: false,
  deleted: false,
  canManage: false,
  createdById: 'a',
  settled: false,
  readyIds: ['b'],
}

it('opens a list only for who is on it, and for admins', () => {
  expect(isMember(trip, 'b')).toBe(true)
  expect(canOpen(trip, 'b')).toBe(true)
  expect(canOpen(trip, 'c')).toBe(false)
  expect(canOpen({ ...trip, canManage: true }, 'c')).toBe(true)
})

it('counts a list as open until it is settled or in the trash', () => {
  expect(isOpen(trip)).toBe(true)
  expect(isOpen({ ...trip, settled: true })).toBe(false)
  expect(isOpen({ ...trip, deleted: true })).toBe(false)
})

it('knows who still has to sign off', () => {
  expect(notReady(trip).map((person) => person.name)).toEqual(['Anna'])
})
