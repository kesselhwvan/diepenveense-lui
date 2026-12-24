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

/** Divides 100% equally. Leftover hundredths go one each to the first people. */
export function equalPercents(count: number): number[] {
  const each = Math.floor(wholePercent / count)
  const leftover = wholePercent - each * count
  return Array.from({ length: count }, (_, index) => each + (index < leftover ? 1 : 0))
}
