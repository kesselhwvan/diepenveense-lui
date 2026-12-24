/** Says what went wrong, if anything. */
export function ErrorText({ text }: { text: string }) {
  if (!text) return null
  return (
    <p className="error" role="alert">
      {text}
    </p>
  )
}
