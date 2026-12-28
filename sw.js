/* إيقاف الـservice worker القديم (v242 — تنظيف كاش المتصفحات)
   الملف القديم كان بيخدم الملفات من الكاش قبل الشبكة، فأي جهاز فتح البرنامج
   قبل كده بيفضل شايف نسخة قديمة. الملف ده بيمسح كل الكاشات وبيشيل نفسه،
   فكل جهاز بينضف أول مرة يفتح البرنامج — من غير أي حاجة في DevTools. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (k) { return caches.delete(k); }));
    await self.registration.unregister();
  })());
});
