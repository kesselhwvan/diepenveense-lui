const euros = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' })

/** Such as "€1.234,50", without the usual space, which leaves more room on a phone. */
export function formatCents(cents: number): string {
  return euros.format(cents / 100).replace(/\s/g, '')
}

/** Such as "+€12,50" or "-€12,50", without a sign if the amount is zero. */
export function formatBalance(cents: number): string {
  const sign = cents > 0 ? '+' : cents < 0 ? '-' : ''
  return sign + formatCents(Math.abs(cents))
}

/** Whole cents as the user would type them, such as "12,50". */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',')
}

/** For one expense. Keep in step with `expenses_cents_limit` in the database. */
export const maxExpenseCents = 10_000 * 100

/**
 * Reads "12", "12,5", "12.50" or "1.234,50" as whole cents. Returns null if it
 * is not a valid amount. Does not check the maximum.
 */
export function parseCents(text: string): number | null {
  const trimmed = text.trim()
  // A dot before exactly three digits separates thousands; "12.50" has decimals.
  const hasThousands = /^\d{1,3}(?:\.\d{3})+(?:,\d{0,2})?$/.test(trimmed)
  const match = /^(\d+)(?:[.,](\d{0,2}))?$/.exec(hasThousands ? trimmed.replaceAll('.', '') : trimmed)
  if (!match) return null
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return cents > 0 ? cents : null
}
