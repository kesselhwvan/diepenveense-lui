import { ActionButton } from '../../components/ActionButton'
import { useGoBack } from '../../components/useGoBack'

interface DeleteGroupButtonProps {
  /** What the user calls it, such as "lijst". */
  noun: string
  back: string
  onDelete: () => Promise<void>
}

/** Moves a list or date poll to the trash. Only for admins. */
export function DeleteGroupButton({ noun, back, onDelete }: DeleteGroupButtonProps) {
  const goBack = useGoBack(back)
  return (
    <ActionButton
      label={`${noun[0]!.toUpperCase()}${noun.slice(1)} verwijderen (admin)`}
      look="danger"
      question={`Deze ${noun} naar de prullenbak verplaatsen?`}
      action={async () => {
        await onDelete()
        goBack()
      }}
      errorText={`De ${noun} kon niet worden verwijderd. Probeer het opnieuw.`}
    />
  )
}
