import { ActionButton } from '../../components/ActionButton'
import { Page } from '../../components/Page'
import { participants } from './personName'
import type { Group } from './types'

interface JoinPageProps {
  group: Group
  /** What the user calls it, such as "lijst". */
  noun: string
  back: string
  /** Why nobody can join anymore, if that is so. */
  closedText?: string
  /** What someone gets by joining. */
  invitation: string
  onJoin: () => Promise<void>
}

/** For someone who is not on a list or date poll. */
export function JoinPage({ group, noun, back, closedText, invitation, onJoin }: JoinPageProps) {
  const refusal = group.deleted
    ? `Deze ${noun} staat in de prullenbak.`
    : (closedText ??
      (group.locked
        ? `Deze ${noun} is gesloten. Wil je meedoen? Vraag een deelnemer om de ${noun} te openen.`
        : undefined))

  return (
    <Page title={group.name} subtitle={participants(group)} back={back}>
      <p>{refusal ?? invitation}</p>
      {!refusal && (
        <ActionButton
          label="Meedoen"
          action={onJoin}
          errorText="Meedoen is niet gelukt. Probeer het opnieuw."
        />
      )}
    </Page>
  )
}
