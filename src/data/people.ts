import type { Person } from '../features/expenses/types'
import { getCurrentUserId } from './auth'
import { db } from './supabase'

export interface People {
  /** Everyone who can use the app, by name. */
  people: Person[]
  currentPersonId: string
  /** Admins can change everything. The database checks this again for every change. */
  isAdmin: boolean
}

export async function loadPeople(): Promise<People> {
  const [currentPersonId, { data }] = await Promise.all([
    getCurrentUserId(),
    db
      .from('profiles')
      .select('id, display_name, is_admin')
      .overrideTypes<{ id: string; display_name: string; is_admin: boolean }[], { merge: false }>()
      .throwOnError(),
  ])
  return {
    people: data
      .map((row) => ({ id: row.id, name: row.display_name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'nl')),
    currentPersonId,
    isAdmin: data.find((row) => row.id === currentPersonId)?.is_admin ?? false,
  }
}
