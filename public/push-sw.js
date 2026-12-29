// Part of the service worker: shows push notifications and opens the right page.
// See supabase/functions/push for what is in a message.

self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data.json()
  } catch {
    // An iPhone stops push notifications for an app that does not show each one.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'Diepenveense Lui', {
      body: message.body || 'Er is iets nieuws.',
      icon: 'logo-192.png',
      data: { path: message.path || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { path } = event.notification.data
  event.waitUntil(
    (async () => {
      const [app] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      if (!app) return self.clients.openWindow(`${self.registration.scope}#${path}`)
      app.postMessage({ open: path })
      return app.focus()
    })(),
  )
})
