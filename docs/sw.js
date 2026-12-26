/* ميقاتنا — عامل الخدمة (نسخة الويب)
   - الصفحة الرئيسية: الشبكة أولًا (تحديثات توصل بالخف)، والذاكرة عند غياب الإنترنت.
   - الصور/الخط/الصوت: الذاكرة أولًا (سرعة وتوفير بيانات).
   - بقية الملفات: الذاكرة مع تحديث في الخلفية.
   كل إصدار جديد: بدّل رقم النسخة تحت، والذاكرات القديمة تتمسح وحدها. */
"use strict";
var VERSION = "miqatna-web-v18";
var SHELL = [
  "./", "index.html", "web.js", "manifest.webmanifest",
  "fontone.woff2", "mihrab.webp", "logo-miqatna.webp",
  "icon-facebook.png", "icon-github.png",
  "icon-192.png", "apple-touch-icon.png",
  "delegations.js", "localities.js", "kahf.js"
];

self.addEventListener("install", function(e){
  e.waitUntil(
    caches.open(VERSION)
      .then(function(c){ return c.addAll(SHELL); })
      .then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        return k === VERSION ? null : caches.delete(k);
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

function isMedia(url){
  return /\.(m4a|mp3|woff2|webp|png|jpg|jpeg|svg|ico)$/i.test(url.pathname);
}

self.addEventListener("fetch", function(e){
  var req = e.request;
  if(req.method !== "GET") return;
  var url;
  try{ url = new URL(req.url); }catch(err){ return; }
  if(url.origin !== self.location.origin) return; /* الروابط الخارجية عادية */

  if(req.mode === "navigate"){
    e.respondWith(
      fetch(req).then(function(res){
        var copy = res.clone();
        caches.open(VERSION).then(function(c){ c.put("index.html", copy); });
        return res;
      }).catch(function(){
        return caches.match("index.html").then(function(hit){
          return hit || caches.match("./");
        });
      })
    );
    return;
  }

  if(isMedia(url)){
    e.respondWith(
      caches.match(req).then(function(hit){
        if(hit) return hit;
        return fetch(req).then(function(res){
          if(res && res.ok){
            var copy = res.clone();
            caches.open(VERSION).then(function(c){ c.put(req, copy); });
          }
          return res;
        });
      })
    );
    return;
  }

  /* بقية الملفات: الذاكرة أولًا مع تحديث في الخلفية */
  e.respondWith(
    caches.match(req).then(function(hit){
      var net = fetch(req).then(function(res){
        if(res && res.ok){
          var copy = res.clone();
          caches.open(VERSION).then(function(c){ c.put(req, copy); });
        }
        return res;
      }).catch(function(){ return hit; });
      return hit || net;
    })
  );
});

/* الضغط على الإشعار يفتح التطبيق */
self.addEventListener("notificationclick", function(e){
  e.notification.close();
  e.waitUntil(
    clients.matchAll({type: "window", includeUncontrolled: true}).then(function(list){
      for(var i = 0; i < list.length; i++){
        if("focus" in list[i]) return list[i].focus();
      }
      if(clients.openWindow) return clients.openWindow("./");
    })
  );
});

/* مرحلة ثانية (خادم إشعارات): هنا يتزاد مستقبلًا مستمع push
   يعرض إشعار وقت الصلاة حتى والتطبيق مسكّر. توّا بلا خادم،
   ما فماش push — وما نوعدوش بيه في الواجهة. */
