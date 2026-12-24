/**
 * For text fields: asks the phone not to suggest words or saved details above
 * the keyboard. The bar with arrows on an iPhone cannot be turned off.
 */
export const plainKeyboard = {
  autoComplete: 'off',
  autoCorrect: 'off',
  spellCheck: false,
} as const
