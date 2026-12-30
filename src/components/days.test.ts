import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { formatShortDay, today, toDay } from './days'

beforeEach(() => void vi.useFakeTimers({ now: new Date(2027, 0, 9, 23, 59) }))
afterEach(() => void vi.useRealTimers())

it('writes days with two digits', () => {
  expect(toDay(2027, 0, 9)).toBe('2027-01-09')
  expect(toDay(2027, 11, 31)).toBe('2027-12-31')
})

it('takes today from the phone, also just before midnight', () => {
  expect(today()).toBe('2027-01-09')
})

it('shows the year only if it is not this one', () => {
  expect(formatShortDay('2027-01-16')).toBe('za 16 jan')
  expect(formatShortDay('2026-12-31')).toBe('do 31 dec 2026')
})
