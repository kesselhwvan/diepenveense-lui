/**
 * Makes every tap count on what people tap quickly after each other, such as the
 * names of a new list. A phone makes no click of a tap that starts before another
 * finger is up, so here every finger counts by itself, as soon as it is up.
 */
const quick = '.checkbox, .stepper button, [aria-pressed]:not([data-press-now])'
// In pixels. A finger that moves further is dragging, not tapping.
const longestMove = 10
// In milliseconds. The click of the phone itself comes within this time.
const clickWithin = 700

export function countQuickTaps() {
  const fingers = new Map<number, { element: HTMLElement; x: number; y: number }>()
  const tappedAt = new WeakMap<HTMLElement, number>()

  const find = (event: Event) => (event.target as Element).closest<HTMLElement>(quick)

  window.addEventListener('pointerdown', (event) => {
    const element = find(event)
    if (!element) return
    if (event.pointerType !== 'touch') tappedAt.delete(element)
    else fingers.set(event.pointerId, { element, x: event.clientX, y: event.clientY })
  })

  window.addEventListener('pointermove', ({ pointerId, clientX, clientY }) => {
    const finger = fingers.get(pointerId)
    if (finger && Math.hypot(clientX - finger.x, clientY - finger.y) > longestMove) {
      fingers.delete(pointerId)
    }
  })

  // The browser cancels a touch when it turns out to be scrolling.
  window.addEventListener('pointercancel', ({ pointerId }) => fingers.delete(pointerId))

  window.addEventListener('pointerup', ({ pointerId }) => {
    const finger = fingers.get(pointerId)
    fingers.delete(pointerId)
    if (!finger) return
    tappedAt.set(finger.element, Date.now())
    finger.element.click()
  })

  // The phone can still make a click of the same tap, which must not count twice.
  window.addEventListener(
    'click',
    (event) => {
      const byFinger = event.isTrusted && event.detail > 0
      const element = byFinger && find(event)
      if (!element || Date.now() - (tappedAt.get(element) ?? 0) > clickWithin) return
      event.preventDefault()
      event.stopPropagation()
    },
    true,
  )
}
