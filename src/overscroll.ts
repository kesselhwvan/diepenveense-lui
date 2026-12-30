// In pixels. Where a phone looks for a swipe to the previous page.
const edge = 30

/**
 * Keeps a page that fits on the screen in its place. An iPhone stretches such a
 * page when someone drags it, also with the `overscroll-behavior-y` in app.css,
 * which does work for longer pages.
 *
 * Only up and down: a swipe from the edge of the screen goes to the previous page.
 */
export function stopOverscroll() {
  let start = { x: 0, y: 0 }
  // Decided by the first movement, and the same until the finger is gone.
  let isVertical: boolean | undefined

  document.addEventListener(
    'touchstart',
    ({ touches }) => {
      start = { x: touches[0]!.clientX, y: touches[0]!.clientY }
      isVertical = undefined
    },
    { passive: true },
  )

  document.addEventListener(
    'touchmove',
    (event) => {
      const { clientX, clientY } = event.touches[0]!
      // A swipe from the left edge can start a bit crooked.
      const steepness = start.x < edge ? 2 : 1
      isVertical ??= Math.abs(clientY - start.y) >= steepness * Math.abs(clientX - start.x)
      // Two fingers zoom in, and a finger in a text field moves the cursor.
      const isDragging = event.touches.length === 1 && !(event.target as Element).closest('input')
      if (isVertical && isDragging && event.cancelable && !canScroll(event.target as Element)) {
        event.preventDefault()
      }
    },
    { passive: false },
  )
}

function canScroll(target: Element): boolean {
  // Less than the whole screen while zoomed in or with the keyboard open.
  const visible = window.visualViewport?.height ?? window.innerHeight
  if (document.documentElement.scrollHeight > visible + 1) return true
  const menu = target.closest('.bar-menu')
  return menu !== null && menu.scrollHeight > menu.clientHeight
}
