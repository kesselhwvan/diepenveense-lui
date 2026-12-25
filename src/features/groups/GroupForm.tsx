import { useState, type FormEvent, type ReactNode } from 'react'
import { ErrorText } from '../../components/ErrorText'
import { memberIds, type Group, type Person } from './types'

interface GroupFormProps {
  /** What the user calls it, such as "lijst". */
  noun: string
  people: Person[]
  currentPersonId: string
  /** What to edit. Leave out for something new. */
  group?: Group
  /** Keeps the name and the people as they are. The page shows the button for it. */
  isLocked: boolean
  /** These people cannot be removed. */
  fixedIds?: Set<string>
  /** Something to know before changing the people, in one sentence. */
  hint?: string
  /** Only an admin can make something without being on it. */
  isAdmin?: boolean
  /** Extra fields, below the people. */
  children?: ReactNode
  /** Returns what is still missing in the extra fields. */
  findMissing?: () => string | undefined
  /** The people are those chosen, and those who were on it when the form opened. */
  onSave: (name: string, chosenIds: string[], idsBefore: string[]) => Promise<void>
  /** What to say if saving fails, if there is something special to say. */
  describeError?: (error: unknown) => string | undefined
}

// Keep in step with `.people` in app.css.
const columns = 3
// Longer names get smaller letters, so they stay on one line.
const longName = 9

/** The name and the people of a list or a date poll. */
export function GroupForm({
  noun,
  people,
  currentPersonId,
  group,
  isLocked,
  fixedIds,
  hint,
  isAdmin = false,
  children,
  findMissing,
  onSave,
  describeError,
}: GroupFormProps) {
  const [name, setName] = useState(group?.name ?? '')
  // Compared with when the form opened, so someone who joins in the meantime stays.
  const [idsBefore] = useState(group ? memberIds(group) : [currentPersonId])
  const [chosenIds, setChosenIds] = useState(idsBefore)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  // What is not saved yet does not count while it is locked, but comes back after unlocking.
  const shownName = isLocked && group ? group.name : name
  const shownIds = isLocked && group ? memberIds(group) : chosenIds

  function togglePerson(id: string) {
    setError('')
    setChosenIds(
      chosenIds.includes(id) ? chosenIds.filter((other) => other !== id) : [...chosenIds, id],
    )
  }

  function isFixed(id: string): boolean {
    const mustBeOnNew = id === currentPersonId && !group && !isAdmin
    return isLocked || mustBeOnNew || (fixedIds?.has(id) ?? false)
  }

  const shownHint = hint ?? (!group && isAdmin ? 'Als admin kun je jezelf uitvinken.' : undefined)
  const everyone = people.every((person) => chosenIds.includes(person.id))

  /** Ticks everyone, or everyone but you off again. */
  function toggleEveryone() {
    setError('')
    setChosenIds(
      people
        .map((person) => person.id)
        .filter((id) => !everyone || id === currentPersonId || isFixed(id)),
    )
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return setError('Vul een naam in.')
    if (chosenIds.length === 0) return setError('Kies wie er meedoen.')
    const missing = findMissing?.()
    if (missing) return setError(missing)

    setSaving(true)
    try {
      await onSave(name.trim(), chosenIds, idsBefore)
    } catch (failure) {
      setError(
        describeError?.(failure) ??
          `De ${noun} kon niet worden opgeslagen. Probeer het opnieuw.`,
      )
      setSaving(false)
    }
  }

  return (
    <form className="form" onSubmit={save} noValidate>
      {isLocked && (
        <p>De {noun} is gesloten. Tik op het slotje om de naam of deelnemers te wijzigen.</p>
      )}
      <label>
        Naam (verplicht)
        <input
          autoFocus={!group}
          autoComplete="off"
          maxLength={60}
          disabled={isLocked}
          value={shownName}
          onChange={(event) => {
            setName(event.target.value)
            setError('')
          }}
        />
      </label>
      <fieldset className="choose-people">
        <legend>Wie doen er mee?</legend>
        {!isLocked && (
          <label className="checkbox everyone">
            <input type="checkbox" checked={everyone} onChange={toggleEveryone} />
            <strong>Iedereen</strong>
          </label>
        )}
        {shownHint && !isLocked && <p className="hint">{shownHint}</p>}
        <div
          className="people"
          style={{ gridTemplateRows: `repeat(${Math.ceil(people.length / columns)}, auto)` }}
        >
          {people.map(({ id, name }) => {
            const isYou = id === currentPersonId
            return (
              <label key={id} className="checkbox">
                <input
                  type="checkbox"
                  checked={shownIds.includes(id)}
                  disabled={isFixed(id)}
                  onChange={() => togglePerson(id)}
                />
                <span className={name.length > longName ? 'long-name' : undefined}>
                  {name}
                  {isYou && ' (jij)'}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
      {children}
      <ErrorText text={error} />
      {(!isLocked || !group) && (
        <button className="button" type="submit" disabled={saving}>
          Opslaan
        </button>
      )}
    </form>
  )
}
