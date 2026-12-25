import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { addTrip, isTooManyTrips, lists } from '../../data/expenses'
import { GroupForm } from '../groups/GroupForm'
import { LockButton } from '../groups/LockButton'
import { maxOpenTrips } from './types'

export function NewTripPage() {
  const navigate = useNavigate()
  const { data, failed } = useStore(lists)
  const [locked, setLocked] = useState(false)

  return (
    <Page
      title="Nieuwe lijst"
      back="/expenses"
      action={<LockButton locked={locked} onLock={setLocked} />}
      loading={!data && !failed}
    >
      {failed && <p>Je vrienden konden niet worden geladen.</p>}
      {data && (
        <GroupForm
          noun="lijst"
          people={data.people}
          currentPersonId={data.currentPersonId}
          isAdmin={data.isAdmin}
          isLocked={locked}
          onSave={async (name, memberIds) => {
            const tripId = await addTrip(name, memberIds, locked)
            navigate(`/expenses/${tripId}`, { replace: true })
          }}
          describeError={(error) =>
            isTooManyTrips(error)
              ? `Je hebt al ${maxOpenTrips} open lijsten gemaakt. Verreken er eerst een.`
              : undefined
          }
        />
      )}
    </Page>
  )
}
