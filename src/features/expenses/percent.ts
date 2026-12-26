import { drawLots } from './balances'

// Percentages are whole hundredths, such as 3334 for 33,34%, so they add up exactly.

export const wholePercent = 100 * 100

/** Such as "50%" or "33,34%". */
export function formatPercent(hundredths: number): string {
  return `${percentToInput(hundredths)}%`
}

/** As the user would type it, such as "33,5". */
export function percentToInput(hundredths: number): string {
  return String(hundredths / 100).replace('.', ',')
}

/** Reads "25", "33,3" or "33.33". Nothing counts as zero. Returns null if it is not a percentage. */
export function parsePercent(text: string): number | null {
  const trimmed = text.replace('%', '').trim()
  if (!trimmed) return 0
  const match = /^(\d{1,3})(?:[.,](\d{0,2}))?$/.exec(trimmed)
  if (!match) return null
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

/**
 * The percentages that belong to how many times each person counts, by person, as the user would
 * type them. Once, twice and not at all becomes 33,33, 66,67 and nothing.
 */
export function percentsFromTimes(
  personIds: string[],
  times: Record<string, number>,
  random = Math.random,
): Record<string, string> {
  const sharing = personIds.filter((id) => (times[id] ?? 0) > 0)
  const total = sharing.reduce((sum, id) => sum + times[id]!, 0)
  const exact = sharing.map((id) => (wholePercent * times[id]!) / total)
  const percents = exact.map(Math.floor)
  // What is left goes to those who lost most by rounding down, so it adds up exactly.
  const left = wholePercent - percents.reduce((sum, percent) => sum + percent, 0)
  const lost = (index: number) => exact[index]! - percents[index]!
  // Who lost equally much is in a random order, so it is not always the same person.
  const shuffled = [...drawLots(percents.length, percents.length, random)]
  const byLost = shuffled.sort((a, b) => lost(b) - lost(a))
  for (const index of byLost.slice(0, left)) percents[index]! += 1

  return Object.fromEntries(sharing.map((id, index) => [id, percentToInput(percents[index]!)]))
}
