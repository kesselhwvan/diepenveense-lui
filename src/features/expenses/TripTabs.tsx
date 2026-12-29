import { Tabs } from '../../components/Tabs'

/** The three parts of a list. */
export function TripTabs({ tripId, current }: { tripId: string; current?: string }) {
  const path = `/expenses/${tripId}`
  return (
    <Tabs
      tabs={[
        { name: 'Transacties', path },
        { name: 'Balans', path: `${path}/balance` },
        { name: 'Verrekening', path: `${path}/settlement` },
      ]}
      current={current ? `${path}/${current}` : path}
    />
  )
}
