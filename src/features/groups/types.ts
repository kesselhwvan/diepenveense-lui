export interface Person {
  id: string
  name: string
}

/** What a list and a date poll have in common: a name, people, a lock and the trash. */
export interface Group {
  id: string
  name: string
  members: Person[]
  /** Nobody can join or leave a locked group, and its name cannot change. */
  locked: boolean
  /** In the trash ("prullenbak"). Cannot be changed until it is put back. */
  deleted: boolean
  /** Whether the current person is an admin, who may see, change and delete everything. */
  canManage: boolean
  /** Who made it. Empty if that person no longer exists. */
  createdById: string | null
}

export function memberIds(group: Group): string[] {
  return group.members.map((member) => member.id)
}

export function isMember(group: Group, personId: string): boolean {
  return group.members.some((member) => member.id === personId)
}

/** Whether this person may see what is in the group and change it. */
export function canOpen(group: Group, personId: string): boolean {
  return group.canManage || isMember(group, personId)
}
