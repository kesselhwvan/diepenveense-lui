import type { ReactNode } from 'react'
import { ActionButton } from '../../components/ActionButton'
import { LinkList } from '../../components/LinkList'
import { NewButton } from '../../components/NewButton'
import { LockIcon } from './LockIcon'
import { participants } from './personName'
import { isMember, type Group, type Person } from './types'

interface OverviewProps<G extends Group> {
  /** What the user calls them, such as "lijst" and "lijsten". */
  noun: string
  plural: string
  /** Address of the overview. Each group has its own page below it. */
  path: string
  /** Everything that is not in the trash and not in `children`. */
  open: G[]
  deleted: G[]
  /** Everyone who uses the app. */
  people: Person[]
  currentPersonId: string
  /** Only an admin sees the trash. */
  isAdmin: boolean
  /** Why nothing new can be made right now. */
  fullText?: string
  /** A second line below the people. */
  detail?: (group: G) => string | undefined
  /** More sections, above the trash. */
  children?: ReactNode
  onErase: (ids: string[]) => Promise<void>
}

/** All lists or date polls: yours, the others, and for an admin the trash. */
export function Overview<G extends Group>({
  noun,
  plural,
  path,
  open,
  deleted,
  people,
  currentPersonId,
  isAdmin,
  fullText,
  detail,
  children,
  onErase,
}: OverviewProps<G>) {
  const mine = open.filter((group) => isMember(group, currentPersonId))
  const others = open.filter((group) => !isMember(group, currentPersonId))

  return (
    <>
      <div className="with-new-button">
        <details className="archive" open>
          <summary>
            Mijn {plural} ({mine.length})
          </summary>
          {fullText && <p>{fullText}</p>}
          {mine.length === 0 && !fullText && <p>Start een {noun} met de plusknop.</p>}
          <GroupList people={people} groups={mine} path={path} detail={detail} showLock />
        </details>
        {!fullText && <NewButton to={`${path}/new`} label={`Nieuwe ${noun}`} />}
      </div>
      {others.length > 0 && (
        <details className="archive">
          <summary>
            Andere {plural} ({others.length})
          </summary>
          <GroupList people={people} groups={others} path={path} detail={detail} showLock />
        </details>
      )}
      {children}
      {isAdmin && (
        <details className="archive">
          <summary>Prullenbak ({deleted.length}) (admin)</summary>
          {deleted.length === 0 && <p>Hier komt wat je verwijdert.</p>}
          <GroupList people={people} groups={deleted} path={path} />
          {deleted.length > 0 && (
            <ActionButton
              label="Prullenbak leegmaken (admin)"
              look="danger"
              question={`Voor altijd verwijderen: ${deleted.map((group) => group.name).join(', ')}? Dit kun je niet ongedaan maken.`}
              action={() => onErase(deleted.map((group) => group.id))}
              errorText="De prullenbak kon niet worden geleegd. Probeer het opnieuw."
            />
          )}
        </details>
      )}
    </>
  )
}

interface GroupListProps<G extends Group> {
  groups: G[]
  /** Everyone who uses the app. */
  people: Person[]
  path: string
  detail?: (group: G) => string | undefined
  showLock?: boolean
}

export function GroupList<G extends Group>({
  groups,
  people,
  path,
  detail,
  showLock,
}: GroupListProps<G>) {
  if (groups.length === 0) return null
  return (
    <LinkList
      items={groups.map((group) => ({
        to: `${path}/${group.id}`,
        title: group.name,
        subtitle: participants(group, people),
        detail: detail?.(group),
        icon: showLock && <LockIcon locked={group.locked} />,
      }))}
    />
  )
}
