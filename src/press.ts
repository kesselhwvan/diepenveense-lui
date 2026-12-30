/**
 * Makes the app respond while a finger is still down, in two ways:
 *
 * - Buttons and other things that can be tapped get `data-pressed` for a moment. See app.css.
 * - Buttons with `data-press-now` already work on touch, not only on release. Use
 *   it for icon buttons that can be undone, not for wide buttons and rows: people
 *   also touch those to scroll.
 *
 * A button that is on or off changes color itself, at once, so it does not light up either.
 *
 * Links do not light up. A phone takes a picture of the page when a link opens,
 * and shows it when someone swipes back, with the link still lit up in it. An icon
 * in the yellow bar lights up on the page that it opens instead.
 */

const tappable = 'a, button, summary, .checkbox'
// Long enough to see the button light up, and to notice that someone is scrolling.
const delay = 60
const shortestFlash = 150
// In pixels. A finger that moves further is dragging, not tapping.
const longestMove = 10

/** Lights up an icon in the yellow bar, once the page that it opens is there. */
function lightUpAfterOpening(icon: HTMLElement) {
  const label = icon.getAttribute('aria-label')
  const giveUpAt = Date.now() + 1000
  function look() {
    if (icon.isConnected) {
      if (Date.now() < giveUpAt) requestAnimationFrame(look)
      return
    }
    const same = document.querySelector<HTMLElement>(`.app-bar a[aria-label="${label}"]`)
    if (same) flash(same)
  }
  requestAnimationFrame(look)
}

function flash(element: HTMLElement) {
  element.dataset.pressed = ''
  window.setTimeout(() => delete element.dataset.pressed, shortestFlash)
}

export function startPressFeedback() {
  let pressed: HTMLElement | null = null
  let shownAt = 0
  let start = { x: 0, y: 0 }
  let timer: number | undefined
  // Whether the click that follows on release has already been handled.
  let handled = false

  function show() {
    if (!pressed || pressed.matches('a, [aria-pressed]')) return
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

  function onDown(event: PointerEvent) {
    window.clearTimeout(timer)
    release()
    handled = false
    if (!event.isPrimary || event.button !== 0) return
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return

    const element = (event.target as Element).closest<HTMLElement>(tappable)
    if (!element || element.matches(':disabled') || element.querySelector(':disabled')) return
    pressed = element
    start = { x: event.clientX, y: event.clientY }

    if ('pressNow' in element.dataset) {
      show()
      timer = window.setTimeout(() => {
        handled = true
        if (element.matches('.app-bar a')) lightUpAfterOpening(element)
        element.click()
      }, delay)
    } else {
      timer = window.setTimeout(show, delay)
    }
  }

  function onUp() {
    // Released within the delay: the click that follows does the work.
    window.clearTimeout(timer)
    if (pressed && !('pressed' in pressed.dataset)) show()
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

  // A page that fits on the screen does not scroll, so there the browser does not cancel.
  function onMove(event: PointerEvent) {
    if (!pressed || handled || event.pointerType !== 'touch') return
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y)
    if (moved > longestMove) onCancel()
  }

  // Another page can be under the finger by now, which must not get this click.
  function onClick(event: MouseEvent) {
    const byFinger = event.isTrusted && event.detail > 0
    if (!byFinger) return
    if (!handled) {
      const icon = (event.target as Element).closest<HTMLElement>('.app-bar a')
      if (icon) lightUpAfterOpening(icon)
      return
    }
    event.preventDefault()
    event.stopPropagation()
    handled = false
  }

  // Keeps the text field of a page that has just opened from losing its cursor.
  function onMouseDown(event: MouseEvent) {
    if (handled) event.preventDefault()
  }

  window.addEventListener('pointerdown', onDown, true)
  window.addEventListener('pointermove', onMove, true)
  window.addEventListener('pointerup', onUp, true)
  window.addEventListener('pointercancel', onCancel, true)
  window.addEventListener('mousedown', onMouseDown, true)
  window.addEventListener('click', onClick, true)
}
