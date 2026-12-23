import { useNavigate } from 'react-router'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { addTrip, getCurrentPersonId, listPeople } from '../../data/expenses'
import { TripForm } from './TripForm'

export function NewTripPage() {
  const navigate = useNavigate()
  const loaded = useLoad(() => Promise.all([listPeople(), getCurrentPersonId()]), 'people')

  return (
    <Page
      title="Nieuwe lijst"
      back={{ to: '/expenses', label: 'Wie betaalt wat' }}
      loading={loaded.status === 'loading'}
    >
      {loaded.status === 'error' && <p>Je vrienden konden niet worden geladen.</p>}
      {loaded.status === 'ready' && (
        <TripForm
          people={loaded.data[0]}
          currentPersonId={loaded.data[1]}
          submitLabel="Opslaan"
          onSave={async (name, memberIds) => {
            const tripId = await addTrip(name, memberIds)
            navigate(`/expenses/${tripId}`, { replace: true })
          }}
        />
      )}
    </Page>
  )
}
