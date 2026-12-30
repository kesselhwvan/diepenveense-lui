/**
 * Keeps a page that fits on the screen in its place. An iPhone stretches such a
 * page when someone drags it, also with the `overscroll-behavior` in app.css,
 * which does work for longer pages.
 */
export function stopOverscroll() {
  document.addEventListener(
    'touchmove',
    (event) => {
      // Two fingers zoom in, and a finger in a text field moves the cursor.
      const isScrolling = event.touches.length === 1 && !(event.target as Element).closest('input')
      if (isScrolling && event.cancelable && !canScroll(event.target as Element)) {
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
