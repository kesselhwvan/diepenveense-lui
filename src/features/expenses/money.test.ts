import { expect, it } from 'vitest'
import { centsToInput, formatBalance, formatCents, maxExpenseCents, parseCents } from './money'

it.each([
  ['12', 1200],
  ['12,5', 1250],
  ['12.50', 1250],
  ['0,05', 5],
  [' 19.99 ', 1999],
  ['7,', 700],
  ['1.234', 123400],
  ['1.234,50', 123450],
  ['1.000.000', 100000000],
])('reads %j as %i cents', (text, cents) => {
  expect(parseCents(text)).toBe(cents)
})

it.each(['', '0', '-5', 'abc', '1.23.456', '1.2345', '1,234', ',50'])('refuses %j', (text) => {
  expect(parseCents(text)).toBeNull()
})

it.each([5, 1250, 1999, 32000, 999999999])('fills in %i cents so it reads back the same', (cents) => {
  expect(parseCents(centsToInput(cents))).toBe(cents)
})

it('allows at most the amount that the database allows', () => {
  expect(formatCents(maxExpenseCents)).toBe('€10.000,00')
})

it('formats cents as euros', () => {
  expect(formatCents(123456)).toBe('€1.234,56')
})

it('shows the sign of a balance', () => {
  expect(formatBalance(1250)).toBe('+€12,50')
  expect(formatBalance(-1250)).toBe('-€12,50')
  expect(formatBalance(0)).toBe('€0,00')
})
