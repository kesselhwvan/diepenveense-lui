import { expect, it } from 'vitest'
import { centsToInput, formatBalance, formatCents, parseCents } from './money'

it.each([
  ['12', 1200],
  ['12,5', 1250],
  ['12.50', 1250],
  ['0,05', 5],
  [' 19.99 ', 1999],
  ['7,', 700],
])('reads %j as %i cents', (text, cents) => {
  expect(parseCents(text)).toBe(cents)
})

it.each(['', '0', '-5', 'abc', '1.234', '1.234,50', ',50'])('refuses %j', (text) => {
  expect(parseCents(text)).toBeNull()
})

it.each([5, 1250, 1999, 32000, 999999999])('fills in %i cents so it reads back the same', (cents) => {
  expect(parseCents(centsToInput(cents))).toBe(cents)
})

it('formats cents as euros', () => {
  expect(formatCents(123456)).toBe('€\u00a01.234,56')
})

it('shows the sign of a balance', () => {
  expect(formatBalance(1250)).toBe('€\u00a0+12,50')
  expect(formatBalance(-1250)).toBe('€\u00a0-12,50')
  expect(formatBalance(0)).toBe('€\u00a00,00')
})
