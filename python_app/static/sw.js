self.addEventListener("push", function (event) {
  var payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (error) {
    payload = { body: event.data ? event.data.text() : "" };
  }

  var destination;
  try {
    destination = new URL(payload.url || "/dashboard", self.location.origin);
    if (destination.origin !== self.location.origin) {
      destination = new URL("/dashboard", self.location.origin);
    }
  } catch (error) {
    destination = new URL("/dashboard", self.location.origin);
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || "Yoni Car Ekub", {
      body: String(payload.body || "").slice(0, 120),
      icon: payload.icon || "/static/images/yoni-car-raffle-logo.png",
      data: { url: destination.pathname + destination.search + destination.hash }
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var destination;
  try {
    destination = new URL(
      event.notification.data && event.notification.data.url
        ? event.notification.data.url
        : "/dashboard",
      self.location.origin
    );
    if (destination.origin !== self.location.origin) {
      destination = new URL("/dashboard", self.location.origin);
    }
  } catch (error) {
    destination = new URL("/dashboard", self.location.origin);
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (windows) {
      for (var index = 0; index < windows.length; index += 1) {
        var client = windows[index];
        if (new URL(client.url).origin === self.location.origin) {
          if (typeof client.navigate === "function") {
            return client.navigate(destination.href).then(function (navigated) {
              return (navigated || client).focus();
            }).catch(function () {
              return self.clients.openWindow(destination.href);
            });
          }
          return client.focus();
        }
      }
      return self.clients.openWindow(destination.href);
    })
  );
});
