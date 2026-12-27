"use strict";

const CACHE_NAME = "jarvis-hud-v198";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll([
        "/",
        "/style.css?v=209",
        "/app.js?v=194",
        "/voice-capture-worklet.js",
        "/icon.svg?v=3",
        "/icon-192.png",
        "/icon-512.png",
        "/dg-labs-logo.jpg?v=1",
        "/manifest.webmanifest",
      ])
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("jarvis-hud-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (!["/", "/style.css", "/app.js", "/voice-capture-worklet.js", "/icon.svg", "/icon-192.png", "/icon-512.png", "/dg-labs-logo.jpg", "/manifest.webmanifest"].includes(url.pathname)) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && url.pathname.startsWith("/")) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(async (error) => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        throw error;
      })
  );
});
