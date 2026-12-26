// Alerts carry no order details, so nothing private shows on a locked phone.
self.addEventListener("push", (event) => {
  event.waitUntil(self.registration.showNotification("Nukkora", {
    body: "You have an order update. Tap to see it.",
    icon: "/icon-192.png",
    tag: "order",
    renotify: true,
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/notifications"));
});
