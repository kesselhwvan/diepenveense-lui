import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { recall, remember } from './storage'

function fakeStorage() {
  const kept = new Map<string, string>()
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', fakeStorage())
  vi.stubGlobal('sessionStorage', fakeStorage())
})
afterEach(() => vi.unstubAllGlobals())

it('remembers something until it is forgotten', () => {
  expect(recall('x')).toBeUndefined()
  remember('x', { amount: '12,50' })
  expect(recall('x')).toEqual({ amount: '12,50' })
  remember('x')
  expect(recall('x')).toBeUndefined()
})

it('keeps what is for this visit apart', () => {
  remember('x', 1, 'sessionStorage')
  expect(recall('x')).toBeUndefined()
  expect(recall('x', 'sessionStorage')).toBe(1)
})

it('works when storage is broken or blocked', () => {
  localStorage.setItem('x', '{half')
  expect(recall('x')).toBeUndefined()
  vi.stubGlobal('localStorage', undefined)
  expect(() => remember('x', 1)).not.toThrow()
  expect(recall('x')).toBeUndefined()
})
