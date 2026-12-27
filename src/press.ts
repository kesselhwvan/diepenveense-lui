/**
 * Makes the app respond while a finger is still down, in two ways:
 *
 * - Everything that can be tapped gets `data-pressed` for a moment. See app.css.
 * - Buttons with `data-press-now` already work on touch, not only on release. Use
 *   it for icon buttons that can be undone, not for wide buttons and rows: people
 *   also touch those to scroll.
 *
 * A link goes back to normal just before it opens. The phone takes a picture of
 * the page at that moment, and shows it when someone swipes back.
 */

const tappable = 'a, button, summary, .checkbox'
// Long enough to see the button light up, and to notice that someone is scrolling.
const delay = 60
const shortestFlash = 150

export function startPressFeedback() {
  let pressed: HTMLElement | null = null
  let shownAt = 0
  let timer: number | undefined
  // Whether the click that follows on release has already been handled.
  let handled = false

  function show() {
    if (!pressed) return
    pressed.dataset.pressed = ''
    shownAt = Date.now()
  }

  function release() {
    const element = pressed
    pressed = null
    if (!element) return
    window.setTimeout(
      () => delete element.dataset.pressed,
      Math.max(0, shownAt + shortestFlash - Date.now()),
    )
  }

  /** Opens a link once the screen shows it without `data-pressed`. */
  function open(link: HTMLElement) {
    link.style.transition = 'none'
    delete link.dataset.pressed
    // The first frame draws it, so by the second it is on the screen.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        link.style.transition = ''
        link.click()
      }),
    )
  }

  function onDown(event: PointerEvent) {
    window.clearTimeout(timer)
    release()
    handled = false
    if (!event.isPrimary || event.button !== 0) return
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return

    const element = (event.target as Element).closest<HTMLElement>(tappable)
    if (!element || element.matches(':disabled') || element.querySelector(':disabled')) return
    pressed = element

    if ('pressNow' in element.dataset) {
      show()
      timer = window.setTimeout(() => {
        handled = true
        if (element.matches('a')) open(element)
        else element.click()
      }, delay)
    } else {
      timer = window.setTimeout(show, delay)
    }
  }

  function onUp() {
    // Released within the delay: the click that follows does the work.
    window.clearTimeout(timer)
    // A link opens right away, which is enough to see.
    if (pressed && !('pressed' in pressed.dataset) && !pressed.matches('a')) show()
    release()
    // That click comes at once, or not at all if the finger moved away.
    timer = window.setTimeout(() => (handled = false), 350)
  }

  // The browser cancels a touch when it turns out to be scrolling.
  function onCancel() {
    window.clearTimeout(timer)
    handled = false
    if (pressed) delete pressed.dataset.pressed
    pressed = null
  }

  function onClick(event: MouseEvent) {
    const byFinger = event.isTrusted && event.detail > 0
    if (!byFinger) return
    const link = (event.target as Element).closest<HTMLElement>('a[data-pressed]')
    // Another page can be under the finger by now, which must not get this click.
    if (!handled && !link) return
    event.preventDefault()
    event.stopPropagation()
    if (!handled && link) open(link)
    handled = false
  }

  // Keeps the text field of a page that has just opened from losing its cursor.
  function onMouseDown(event: MouseEvent) {
    if (handled) event.preventDefault()
  }

  window.addEventListener('pointerdown', onDown, true)
  window.addEventListener('pointerup', onUp, true)
  window.addEventListener('pointercancel', onCancel, true)
  window.addEventListener('mousedown', onMouseDown, true)
  window.addEventListener('click', onClick, true)
}
