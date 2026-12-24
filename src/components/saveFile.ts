/**
 * Gives the user a text file. A phone shows its share menu, which can save the
 * file or send it to someone; a computer downloads it.
 */
export async function saveTextFile(name: string, text: string): Promise<void> {
  // The mark at the start makes every phone and computer read "€" and "é" correctly.
  const file = new File(['\uFEFF', text], name, { type: 'text/plain' })
  const isPhone = window.matchMedia('(pointer: coarse)').matches
  if (isPhone && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] })
    } catch (error) {
      // Closing the share menu is not a problem. For anything else, download it.
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }

  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // The browser needs the file a moment longer.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
