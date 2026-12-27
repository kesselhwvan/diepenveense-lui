import { ActionButton } from '../../components/ActionButton'
import { useGoBack } from '../../components/useGoBack'
import type { Group } from './types'

interface DeleteGroupButtonProps {
  group: Group
  /** What the user calls it, such as "lijst". */
  noun: string
  /** Whether nobody has filled in anything yet. */
  isEmpty: boolean
  currentPersonId: string
  /** Address of the overview, where you go afterwards. */
  overview: string
  /** How many pages back that is. */
  steps: number
  onDelete: () => Promise<void>
}

/** Moves a list or date poll to the trash: for who made it while it is empty and open, and for admins. */
export function DeleteGroupButton({
  group,
  noun,
  isEmpty,
  currentPersonId,
  overview,
  steps,
  onDelete,
}: DeleteGroupButtonProps) {
  const goBack = useGoBack(overview, steps)
  const isOwn = isEmpty && !group.locked && group.createdById === currentPersonId
  if (!isOwn && !group.canManage) return null

  const label = `${noun[0]!.toUpperCase()}${noun.slice(1)} verwijderen`
  return (
    <ActionButton
      label={isOwn ? label : `${label} (admin)`}
      look="danger"
      question={isOwn ? `Deze ${noun} verwijderen?` : `Deze ${noun} naar de prullenbak verplaatsen?`}
      action={async () => {
        await onDelete()
        goBack()
      }}
      errorText={`De ${noun} kon niet worden verwijderd. Probeer het opnieuw.`}
    />
  )
}
