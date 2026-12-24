import { useNavigate } from 'react-router'
import { Page } from '../../components/Page'
import { useStore } from '../../components/useStore'
import { addTrip, lists } from '../../data/expenses'
import { TripForm } from './TripForm'

export function NewTripPage() {
  const navigate = useNavigate()
  const { data, failed } = useStore(lists)

  return (
    <Page title="Nieuwe lijst" back="/expenses" loading={!data && !failed}>
      {failed && <p>Je vrienden konden niet worden geladen.</p>}
      {data && (
        <TripForm
          people={data.people}
          currentPersonId={data.currentPersonId}
          isAdmin={data.isAdmin}
          onSave={async (name, memberIds) => {
            const tripId = await addTrip(name, memberIds)
            navigate(`/expenses/${tripId}`, { replace: true })
          }}
        />
      )}
    </Page>
  )
}
