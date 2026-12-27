import type { Person } from '../features/groups/types'
import { isAsMember } from './asMember'
import { getCurrentUserId } from './auth'
import { createStore } from './store'
import { call, db } from './supabase'

export interface People {
  /** Everyone who can use the app, by name. */
  people: Person[]
  currentPersonId: string
  /** Admins can change everything. The database checks this again for every change. */
  isAdmin: boolean
}

/** What an admin can turn on and off. The services are the paths in src/services.ts. */
export type Right = 'admin' | ServicePath
export type ServicePath = 'expenses' | 'dates'

export interface PersonAccess extends Person {
  rights: Record<Right, boolean>
  /** Always has every right, which nobody can take away. */
  isOwner: boolean
}

export interface Access {
  /** Everyone, by name. */
  people: PersonAccess[]
  /** The current person. An admin who uses the app as a regular user has no admin rights here. */
  you?: PersonAccess
  /** Whether the current person is an admin, also while using the app as a regular user. */
  isReallyAdmin: boolean
  /** The services that are on. The others are off for everyone but the owner. */
  enabled: ServicePath[]
}

/** Whether the current person can use a service. Unknown counts as yes, like for almost everyone. */
export function canUse(data: Access | undefined, service: ServicePath): boolean {
  if (!data?.you) return true
  return data.you.isOwner || (data.you.rights[service] && data.enabled.includes(service))
}

interface ProfileRow {
  id: string
  display_name: string
  is_admin: boolean
  is_owner: boolean
  can_use_expenses: boolean
  can_use_dates: boolean
}

let busy: Promise<ProfileRow[]> | undefined

/** Several pages and stores need this at the same moment, so they share one request. */
function loadProfiles(): Promise<ProfileRow[]> {
  if (busy) return busy
  const loading = readProfiles().finally(() => {
    if (busy === loading) busy = undefined
  })
  return (busy = loading)
}

async function readProfiles(): Promise<ProfileRow[]> {
  const { data } = await db
    .from('profiles')
    .select('id, display_name, is_admin, is_owner, can_use_expenses, can_use_dates')
    .overrideTypes<ProfileRow[], { merge: false }>()
    .throwOnError()
  return data.sort((a, b) => a.display_name.localeCompare(b.display_name, 'nl'))
}

export async function loadPeople(): Promise<People> {
  const [currentPersonId, rows] = await Promise.all([getCurrentUserId(), loadProfiles()])
  return {
    people: rows.map((row) => ({ id: row.id, name: row.display_name })),
    currentPersonId,
    isAdmin: !isAsMember() && (rows.find((row) => row.id === currentPersonId)?.is_admin ?? false),
  }
}

export const access = createStore<Access>('access', async () => {
  const [currentPersonId, rows, { data: services }] = await Promise.all([
    getCurrentUserId(),
    loadProfiles(),
    db
      .from('services')
      .select('name')
      .eq('enabled', true)
      .overrideTypes<{ name: ServicePath }[], { merge: false }>()
      .throwOnError(),
  ])
  const people = rows.map((row) => ({
    id: row.id,
    name: row.display_name,
    isOwner: row.is_owner,
    rights: { admin: row.is_admin, expenses: row.can_use_expenses, dates: row.can_use_dates },
  }))
  const you = people.find((person) => person.id === currentPersonId)
  return {
    people,
    you: you && isAsMember() ? withoutAdmin(you) : you,
    isReallyAdmin: you?.rights.admin ?? false,
    enabled: services.map((service) => service.name),
  }
})

function withoutAdmin(person: PersonAccess): PersonAccess {
  return { ...person, isOwner: false, rights: { ...person.rights, admin: false } }
}

/** Admins only. Only the owner can make someone an admin. */
export function setAccess(personId: string, right: Right, allowed: boolean): Promise<void> {
  return access.changeAtOnce(
    async () => {
      await call('set_access', { p_user_id: personId, p_right: right, p_allowed: allowed })
      // An answer that is still on its way can be from before this change.
      busy = undefined
    },
    (data) => {
      const people = data.people.map((person) =>
        person.id === personId
          ? { ...person, rights: { ...person.rights, [right]: allowed } }
          : person,
      )
      return { ...data, people, you: people.find((person) => person.id === data.you?.id) }
    },
  )
}

/** Admins only. Turns a service on or off for everyone but the owner. */
export function setServiceEnabled(service: ServicePath, enabled: boolean): Promise<void> {
  return access.changeAtOnce(
    () => call('set_service_enabled', { p_service: service, p_enabled: enabled }),
    (data) => {
      const others = data.enabled.filter((other) => other !== service)
      return { ...data, enabled: enabled ? [...others, service] : others }
    },
  )
}

/** Only what the user changed, so others who joined or left in the meantime are not undone. */
export function changedPeople(chosenIds: string[], idsBefore: string[]) {
  return {
    p_add_ids: chosenIds.filter((id) => !idsBefore.includes(id)),
    p_remove_ids: idsBefore.filter((id) => !chosenIds.includes(id)),
  }
}
