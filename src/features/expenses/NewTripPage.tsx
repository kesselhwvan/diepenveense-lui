import { useNavigate } from 'react-router'
import { Page } from '../../components/Page'
import { useLoad } from '../../components/useLoad'
import { addTrip, getCurrentPerson, listPeople } from '../../data/expenses'
import { NewTripForm } from './NewTripForm'
import { listTrail } from './trail'

export function NewTripPage() {
  const navigate = useNavigate()
  const loaded = useLoad(() => Promise.all([listPeople(), getCurrentPerson()]), 'people')

  return (
    <Page title="Nieuwe lijst" trail={listTrail}>
      {loaded.status === 'error' && <p>Je vrienden konden niet worden geladen.</p>}
      {loaded.status === 'ready' && (
        <NewTripForm
          people={loaded.data[0]}
          currentPerson={loaded.data[1]}
          onSave={async (name, members) => {
            const trip = await addTrip(name, members)
            navigate(`/expenses/${trip.id}`, { replace: true })
          }}
        />
      )}
    </Page>
  )
}
