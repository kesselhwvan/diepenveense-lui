import { expect, it } from 'vitest'
import { participants } from './personName'
import type { Group } from './types'

const anna = { id: 'a', name: 'Anna' }
const bram = { id: 'b', name: 'Bram' }
const cas = { id: 'c', name: 'Cas' }
const group: Group = {
  id: 'g',
  name: 'x',
  members: [anna, bram],
  locked: false,
  deleted: false,
  canManage: false,
  createdById: null,
}

it('says "Iedereen" only if everyone is on it', () => {
  expect(participants(group, [anna, bram])).toBe('Iedereen')
  expect(participants(group, [anna, bram, cas])).toBe('Anna, Bram')
  expect(participants(group)).toBe('Anna, Bram')
})
