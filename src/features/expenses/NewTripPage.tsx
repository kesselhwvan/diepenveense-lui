import { useNavigate } from 'react-router'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { addTrip, isTooManyTrips, lists } from '../../data/expenses'
import { GroupForm } from '../groups/GroupForm'
import { maxOpenTrips } from './types'

export function NewTripPage() {
  const navigate = useNavigate()
  const { data, failed } = useStore(lists)

  return (
    <Page title="Nieuwe lijst" back="/expenses" loading={!data && !failed}>
      {failed && <p>Je vrienden konden niet worden geladen.</p>}
      {data && (
        <GroupForm
          noun="lijst"
          people={data.people}
          currentPersonId={data.currentPersonId}
          isAdmin={data.isAdmin}
          onSave={async (name, memberIds) => {
            const tripId = await addTrip(name, memberIds)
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
