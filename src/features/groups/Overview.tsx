import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ActionButton } from '../../components/ActionButton'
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
  /** On the right, only for your own. */
  aside?: (group: G) => ReactNode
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
  aside,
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
          <GroupList people={people} groups={mine} path={path} detail={detail} aside={aside} showLock />
        </details>
        {!fullText && (
          <Link
            className="round-button"
            to={`${path}/new`}
            aria-label={`Nieuwe ${noun}`}
            data-press-now
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </Link>
        )}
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
  aside?: (group: G) => ReactNode
  showLock?: boolean
}

export function GroupList<G extends Group>({
  groups,
  people,
  path,
  detail,
  aside,
  showLock,
}: GroupListProps<G>) {
  if (groups.length === 0) return null
  return (
    <ul className="list">
      {groups.map((group) => (
        <li key={group.id}>
          <Link className="list-row" to={`${path}/${group.id}`}>
            <span className="list-row-text">
              <strong>{group.name}</strong>
              <small>{participants(group, people)}</small>
              {detail?.(group) && <small>{detail(group)}</small>}
            </span>
            {aside?.(group)}
            {showLock && <LockIcon locked={group.locked} />}
            <span aria-hidden="true">›</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
