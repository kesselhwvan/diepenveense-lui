import { VersionCard } from './VersionCard'

const builtAt = new Date(__BUILT_AT__).toLocaleString('nl-NL', {
  dateStyle: 'long',
  timeStyle: 'short',
})

/** The version, who made the app, and what it keeps where. */
export function AppInfo() {
  return (
    <>
      <VersionCard />
      <Facts
        facts={[
          ['Uitgebracht', builtAt],
          ['Auteur(s)', 'Hugo met Claude Code'],
        ]}
      />
      <h2 className="small-heading">Persoonlijke informatie</h2>
      <Facts
        facts={[
          // With a hyphen that does not break the line.
          ['Jouw gegevens', 'Voornaam en e\u2011mailadres'],
          ['Wat je zelf invult', 'Uitgaven en datums'],
        ]}
      />
      <h2 className="small-heading">Diensten</h2>
      <Facts
        facts={[
          ['Database', 'Supabase (Frankfurt, EU)'],
          ['E\u2011mail met inlogcode', 'Brevo (EU)'],
          ['Website', 'GitHub Pages'],
          ['Pushmeldingen', 'Apple of Google'],
        ]}
      />
    </>
  )
}

function Facts({ facts }: { facts: [name: string, value: string][] }) {
  return (
    <dl className="facts">
      {facts.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
