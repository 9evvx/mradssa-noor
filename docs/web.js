/* ============================================================
   ميقاتنا — نسخة الويب (PWA)
   طبقة المتصفح فوق نفس واجهة وحساب تطبيق أندرويد:
   أذان كامل كي تكون الصفحة محلولة، إشعارات وهي محلولة/في الخلفية،
   تثبيت على الشاشة الرئيسية، وخدمة بلا إنترنت بعد أول زيارة.
   بصراحة: إذا تسكّرت الصفحة تمامًا على iPhone، ما فماش أذان كامل
   ولا إشعار من النسخة هذي — هذاكا يحتاج خادم إشعارات (مرحلة ثانية).
   ============================================================ */
(function(){
"use strict";
var WEB_VERSION = "1.14";
var isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
            (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
var isStandalone = window.matchMedia("(display-mode: standalone)").matches ||
                   window.navigator.standalone === true;

/* ---------- تنبيه صغير داخل الصفحة (بديل Toast الأندرويد) ---------- */
var toastEl = null, toastTimer = null;
window.toast = function(msg){
  if(!toastEl){
    toastEl = document.createElement("div");
    toastEl.className = "web-toast";
    toastEl.setAttribute("role", "status");
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ toastEl.classList.remove("show"); }, 3600);
};

/* ---------- ترحيل البلاصة المحفوظة: مواقيتها على مرجع ولايتها ----------
   زائر النسخة القديمة عندو بلاصة محفوظة بمرجع معتمديتها؛ من توّا
   مواقيت كل قرية على مرجع ولايتها كيف الجوامع. */
try{
  if(typeof S !== "undefined" && S.custom && typeof GOV_REF !== "undefined" && GOV_REF[S.custom.g]){
    var _r = GOV_REF[S.custom.g];
    if(S.custom.pla !== _r.la || S.custom.plo !== _r.lo || S.custom.el !== _r.el){
      S.custom.pla = _r.la; S.custom.plo = _r.lo; S.custom.el = _r.el;
      if(typeof save === "function") save();
    }
  }
}catch(e){}

/* ---------- الصوت: عنصر واحد، يُفتح بأول لمسة (قاعدة Safari) ---------- */
var SHORT_MS = {tunisia:15200, makkah:17500, alafasy:20000,
                nafees:18700, zahrani:14000, ozcan:21800};
var audio = null, audioUnlocked = false, shortTimer = null, fadeTimer = null;
var nowPlayingLabel = "";
function getAudio(){
  if(!audio){
    audio = new Audio();
    audio.preload = "auto";
    audio.setAttribute("playsinline", "");
    audio.addEventListener("ended", stopBanner);
    audio.addEventListener("error", function(){
      stopBanner();
      toast("ما نجّمناش نشغّلوا الصوت. تأكّد من الإنترنت أول مرة، وعاود.");
    });
  }
  return audio;
}
function unlockAudio(){
  if(audioUnlocked) return;
  audioUnlocked = true;
  try{
    var a = getAudio();
    /* صمت قصير جدًا داخل لمسة المستخدم حتى يسمح Safari بالصوت بعدها */
    a.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
    var p = a.play();
    if(p && p.catch) p.catch(function(){});
    setTimeout(function(){ if(!nowPlayingLabel){ a.pause(); a.removeAttribute("src"); } }, 60);
  }catch(e){}
}
document.addEventListener("pointerdown", unlockAudio, {once:true});

/* شريط الأذان الجاري مع زر إيقاف */
var bannerEl = null;
function showBanner(label){
  if(!bannerEl){
    bannerEl = document.createElement("div");
    bannerEl.className = "web-adhan-bar";
    bannerEl.innerHTML = '<span class="web-adhan-txt"></span>' +
      '<button type="button" class="web-adhan-stop">إيقاف</button>';
    bannerEl.querySelector(".web-adhan-stop").addEventListener("click", function(){
      window.__webStop();
      try{ if(typeof stopPreview === "function") stopPreview(); }catch(e){}
    });
    document.body.appendChild(bannerEl);
  }
  bannerEl.querySelector(".web-adhan-txt").textContent = label;
  bannerEl.classList.add("show");
}
function stopBanner(){
  nowPlayingLabel = "";
  if(bannerEl) bannerEl.classList.remove("show");
}
function clearAudioTimers(){
  if(shortTimer){ clearTimeout(shortTimer); shortTimer = null; }
  if(fadeTimer){ clearInterval(fadeTimer); fadeTimer = null; }
}
function playFile(file, label, stopAfterMs){
  var a = getAudio();
  clearAudioTimers();
  a.pause();
  a.volume = 1;
  a.src = file;
  nowPlayingLabel = label;
  showBanner(label);
  var p = a.play();
  if(p && p.catch) p.catch(function(){
    stopBanner();
    toast("المتصفح منع الصوت. المس الشاشة مرة وعاود، وإلا شغّل المعاينة من الإعدادات.");
  });
  if(stopAfterMs){
    shortTimer = setTimeout(function(){
      var fade = 1200, step = 60, t = 0;
      fadeTimer = setInterval(function(){
        t += step;
        a.volume = Math.max(0, 1 - t / fade);
        if(t >= fade){ clearInterval(fadeTimer); fadeTimer = null; a.pause(); stopBanner(); }
      }, step);
    }, Math.max(0, stopAfterMs - 1200));
  }
  try{
    if("mediaSession" in navigator){
      navigator.mediaSession.metadata = new MediaMetadata({
        title: label, artist: "ميقاتنا", album: "مواقيت الصلاة",
        artwork: [{src:"icon-192.png", sizes:"192x192", type:"image/png"}]
      });
      navigator.mediaSession.setActionHandler("pause", function(){ window.__webStop(); });
      navigator.mediaSession.setActionHandler("stop", function(){ window.__webStop(); });
    }
  }catch(e){}
}
/* معاينة المؤذّن من الإعدادات */
window.__webPreview = function(voice, mode){
  if(mode === "chime"){ playFile("chime.m4a", "تنبيه صوتي قصير", 0); return true; }
  var label = "معاينة الأذان";
  try{
    var v = VOICES.find(function(x){ return x.id === voice; });
    if(v) label = "معاينة: " + v.label;
  }catch(e){}
  playFile("adhan_" + voice + ".m4a", label,
           mode === "short" ? (SHORT_MS[voice] || 17000) : 0);
  return true;
};
window.__webStop = function(){
  clearAudioTimers();
  if(audio){ audio.pause(); }
  stopBanner();
};

/* ---------- الإشعارات (الصفحة محلولة أو في الخلفية) ---------- */
function notifSupported(){ return "Notification" in window; }
window.__webAskNotif = function(){
  if(!notifSupported()){
    if(isIOS && !isStandalone)
      toast("باش توصلك الإشعارات على iPhone، ثبّت التطبيق على الشاشة الرئيسية أولًا (زر المشاركة ← إضافة إلى الشاشة الرئيسية)، وبعدها فعّل الإشعارات من الإعدادات.");
    else
      toast("المتصفح هذا ما يدعمش الإشعارات.");
    return;
  }
  if(Notification.permission === "granted"){
    toast("الإشعارات مفعّلة. توصلك وانت فاتح التطبيق، والأذان الكامل يأذّن وهو محلول قدامك.");
    return;
  }
  if(Notification.permission === "denied"){
    toast("الإشعارات مرفوضة في إعدادات المتصفح/الهاتف. فعّلها من غادي إذا تحب توصلك.");
    return;
  }
  try{
    var r = Notification.requestPermission(function(p){
      if(p === "granted") toast("الإشعارات تفعّلت. الأذان الكامل يأذّن والتطبيق محلول، والإشعار يوصلك وهو في الخلفية.");
      else toast("بلا إذن إشعارات، يأذّن التطبيق كان وهو محلول قدامك.");
    });
    if(r && r.catch) r.catch(function(){});
  }catch(e){}
};
function showNotif(title, body){
  if(!notifSupported() || Notification.permission !== "granted") return;
  var opts = {body: body, icon: "icon-192.png", badge: "icon-192.png",
              dir: "rtl", lang: "ar", tag: "mradssa-" + title};
  try{
    if(navigator.serviceWorker && navigator.serviceWorker.ready){
      navigator.serviceWorker.ready.then(function(reg){
        if(reg && reg.showNotification) reg.showNotification(title, opts);
        else new Notification(title, opts);
      }).catch(function(){ try{ new Notification(title, opts); }catch(e){} });
    }else{
      new Notification(title, opts);
    }
  }catch(e){}
}
window.__webTestNotif = function(){
  if(!notifSupported() || Notification.permission !== "granted"){
    window.__webAskNotif();
    return;
  }
  showNotif("ميقاتنا", "هذي تجربة إشعار. في وقت الصلاة يوصلك إشعار كيف هكا، والأذان الكامل يأذّن والتطبيق محلول.");
  toast("بعثنا إشعار تجربة.");
};

/* ---------- جدولة الأذان داخل الصفحة ---------- */
var schedTimer = null, firedKeys = {};
function fireAlarm(al){
  var name = "";
  try{ name = PRAYER_NAME[al.p] || al.p; }catch(e){ name = al.p; }
  var lateMs = Date.now() - al.t;
  /* نفس حارس النسخة الأندرويد: متأخّر أكثر من 5 دقائق (تذكير: دقيقتين) = سكوت */
  if(lateMs > (al.kind === "pre" ? 2 : (al.kind === "kahf" || al.kind === "salawat") ? 60 : 5) * 60000) return;
  if(al.kind === "kahf"){
    showNotif("سورة الكهف", "جمعة مباركة. لا تنسَ قراءة سورة الكهف، فهي نورٌ ما بين الجمعتين.");
  }else if(al.kind === "salawat"){
    showNotif("الصلاة على النبي ﷺ", "أكثروا من الصلاة على النبي ﷺ يوم الجمعة، وعدّادها في الصفحة الرئيسية.");
  }else if(al.kind === "pre"){
    showNotif("قريب وقت " + name, "باقي " + (al.preMin || "") + " دقائق على أذان " + name + " في " + al.city + ".");
    if(al.mode !== "silent") playFile("chime.m4a", "تذكير: قريب وقت " + name, 0);
  }else{
    showNotif("حان وقت " + name, "أذان " + name + " في " + al.city + " — ميقاتنا");
    if(al.mode === "full")
      playFile("adhan_" + al.voice + ".m4a", "أذان " + name + " — " + al.city, 0);
    else if(al.mode === "short")
      playFile("adhan_" + al.voice + ".m4a", "أذان " + name + " — " + al.city,
               SHORT_MS[al.voice] || 17000);
    else if(al.mode === "chime")
      playFile("chime.m4a", "حان وقت " + name, 0);
    /* silent: إشعار فقط */
  }
  try{ if(al.vibrate && navigator.vibrate) navigator.vibrate([200, 100, 200]); }catch(e){}
}
window.__webSchedule = function(){
  if(schedTimer){ clearTimeout(schedTimer); schedTimer = null; }
  var alarms = [];
  try{ if(typeof S !== "undefined") alarms = buildAlarms(); }catch(e){}
  if(!alarms.length) return;
  var now = Date.now();
  var next = null;
  for(var i = 0; i < alarms.length; i++){
    var key = alarms[i].t + "|" + alarms[i].p + "|" + alarms[i].kind;
    if(firedKeys[key]) continue;
    if(alarms[i].t > now - 30000){ next = alarms[i]; next._key = key; break; }
  }
  if(!next) return;
  var delay = Math.min(Math.max(next.t - now, 0), 2147483000);
  schedTimer = setTimeout(function(){
    firedKeys[next._key] = 1;
    fireAlarm(next);
    window.__webSchedule();
  }, delay);
};
/* المؤقّتات تنام في الخلفية: عاود الجدولة عند الرجوع وكل دقيقة */
setInterval(function(){ window.__webSchedule(); }, 60000);
document.addEventListener("visibilitychange", function(){
  if(document.visibilityState === "visible") window.__webSchedule();
});

/* ---------- أول زيارة: ورقة ترحيب بالموقع ----------
   الزائر الجديد يلقى «موقعي بالضبط» والمواقيت على صفاقس: نعرضولو يحدّد
   بلاصتو بالضبط وإلا يختارها وحدو، ونتذكّروا اختيارو فما نعاودوش
   نزعجوه. اللي عندو بلاصة محفوظة يمشي لها طول. */
var PLACE_KEY = "mradssa_web_place_v1";
var welcomeOpen = false;
function placeChoice(){
  try{ return localStorage.getItem(PLACE_KEY); }catch(e){ return null; }
}
function markPlace(v){
  try{ localStorage.setItem(PLACE_KEY, v); }catch(e){}
}
/* اختيار يدوي من قائمة البلايص في أي وقت = اختيار محفوظ */
document.addEventListener("click", function(e){
  if(e.target && e.target.closest &&
     e.target.closest("[data-city],[data-hplace],[data-hselgov],[data-hseldeleg]"))
    markPlace("manual");
});
function needsWelcome(){
  if(placeChoice()) return false;
  try{
    if(typeof S !== "undefined" && S && (S.cityId !== "sfax" || S.custom)){
      markPlace("saved");
      return false;
    }
  }catch(e){}
  return true;
}
function showWelcome(){
  if(welcomeOpen || !needsWelcome()) return;
  welcomeOpen = true;
  var back = document.createElement("div");
  back.className = "backdrop web-welcome-back";
  back.id = "webWelcomeBack";
  var sheet = document.createElement("div");
  sheet.className = "sheet web-welcome";
  sheet.id = "webWelcome";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-label", "مرحبًا بيك في ميقاتنا");
  sheet.innerHTML =
    '<div class="grab"></div>' +
    '<h3 style="margin:4px 0 8px;font-size:19px">مرحبًا بيك في ميقاتنا</h3>' +
    '<p class="desc" style="line-height:1.95">اختر مكانك أو حدّده عبر الموقع للحصول على مواقيت منطقتك.</p>' +
    '<p class="upd-status" id="webWelcomeStatus" role="status"></p>' +
    '<button type="button" class="big-btn" id="webWelcomeLoc">حدّد موقعي</button>' +
    '<button type="button" class="big-btn plain" id="webWelcomeManual" style="margin-top:10px">اختيار المكان يدويًا</button>' +
    '<button type="button" class="web-welcome-skip" id="webWelcomeSkip">تخطّي</button>';
  document.body.appendChild(back);
  document.body.appendChild(sheet);
  requestAnimationFrame(function(){
    back.classList.add("show");
    sheet.classList.add("show");
  });
  var statusEl = sheet.querySelector("#webWelcomeStatus");
  var locBtn = sheet.querySelector("#webWelcomeLoc");
  var manBtn = sheet.querySelector("#webWelcomeManual");
  var skipBtn = sheet.querySelector("#webWelcomeSkip");
  function setStatus(msg){ statusEl.textContent = msg || ""; }
  function setBusy(busy){
    locBtn.disabled = busy;
    manBtn.disabled = busy;
    skipBtn.disabled = busy;
    locBtn.textContent = busy ? "نلوّجو على موقعك…" : "حدّد موقعي";
  }
  function closeWelcome(){
    welcomeOpen = false;
    back.classList.remove("show");
    sheet.classList.remove("show");
    setTimeout(function(){ back.remove(); sheet.remove(); }, 360);
  }
  function goManual(){
    markPlace("manual");
    closeWelcome();
    try{
      goTab("settings");
      setTimeout(function(){
        var g = document.getElementById("grp-city");
        if(g) g.scrollIntoView({behavior:"smooth", block:"start"});
        var s = document.getElementById("citySearch");
        if(s) s.focus({preventScroll:true});
      }, 80);
    }catch(e){}
  }
  function failWelcome(msg, remember){
    if(remember) markPlace(remember);
    setBusy(false);
    setStatus(msg);
  }
  function applyWelcomeLocation(lat, lon){
    loadDelegations().then(function(pair){
      var list = pair[0], places = pair[1];
      var d = findDelegation(lat, lon, list);
      if(!d){
        failWelcome("يظهر موقعك خارج تونس، فما بدّلنا حتى شيء. اختر بلاصتك يدويًا من القائمة.", "outside");
        return;
      }
      var loc = (typeof findLocality === "function") ? findLocality(lat, lon, places) : null;
      var name = loc ? loc.n : d.n;
      var rr = d.r || [d.c[0], d.c[1], d.e || 0];
      S.custom = {id:"__loc", n:name, delegName:d.n, g:d.g, la:lat, lo:lon,
        pla:rr[0], plo:rr[1], el:rr[2] || 0, deleg:true, refDeleg:true};
      S.cityId = "__loc"; S.placeChosen = true;
      markPlace("location");
      closeWelcome();
      commit(true);
      toast("موقعك: " + placeContext(S.custom).replace(" — ", "، "));
      try{ goTab("home"); }catch(e){}
    }).catch(function(){
      failWelcome("ما نجّمناش نقراو بيانات البلايص. عاود جرّب، وإلا اختر بلاصتك يدويًا.", null);
    });
  }
  locBtn.addEventListener("click", function(){
    if(!window.isSecureContext || !navigator.geolocation){
      failWelcome("الموقع ما يخدمش في هذا المتصفح. اختر بلاصتك يدويًا من القائمة.", "unavailable");
      return;
    }
    setBusy(true);
    setStatus("نطلبو إذن الموقع من المتصفح…");
    navigator.geolocation.getCurrentPosition(
      function(pos){
        setStatus("لقينا موقعك، نثبّتو في بلاصتك…");
        applyWelcomeLocation(pos.coords.latitude, pos.coords.longitude);
      },
      function(err){
        if(err && err.code === 1)
          failWelcome("ما عطيتش إذن الموقع، فما بدّلنا حتى شيء. تنجّم تختار بلاصتك يدويًا، وإلا تسمح بالموقع من إعدادات المتصفح وتعاود بزرار «موقعي».", "denied");
        else if(err && err.code === 3)
          failWelcome("طوّل الموقع وما جاوبش. قرّب من بلاصة مفتوحة وعاود، وإلا اختر بلاصتك يدويًا.", "unavailable");
        else
          failWelcome("ما نجّمناش نلقاو موقعك توّا، يمكن الـGPS مسكّر. شغّلو وعاود، وإلا اختر بلاصتك يدويًا.", "unavailable");
      },
      {enableHighAccuracy:true, timeout:20000, maximumAge:60000});
  });
  manBtn.addEventListener("click", goManual);
  skipBtn.addEventListener("click", function(){
    markPlace("skip");
    closeWelcome();
    toast("يمكنك اختيار مكانك في أي وقت من الإعدادات.");
  });
  back.addEventListener("click", function(){
    markPlace("skip");
    closeWelcome();
  });
  sheet.addEventListener("keydown", function(e){
    if(e.key === "Escape"){ markPlace("skip"); closeWelcome(); }
  });
  setTimeout(function(){ try{ locBtn.focus({preventScroll:true}); }catch(e){} }, 380);
}
/* نعرضوها بعد حركة الإطلاق، موش فوقها */
(function welcomeAfterSplash(){
  if(!needsWelcome()) return;
  var tries = 0;
  var iv = setInterval(function(){
    tries++;
    var sp = document.getElementById("splash");
    if(!sp || sp.classList.contains("bye") || tries > 40){
      clearInterval(iv);
      setTimeout(showWelcome, sp ? 420 : 250);
    }
  }, 100);
})();

/* ---------- التثبيت على الشاشة الرئيسية ---------- */
var deferredPrompt = null;
window.addEventListener("beforeinstallprompt", function(e){
  e.preventDefault();
  deferredPrompt = e;
});
function installHelpText(){
  if(isIOS)
    return "على iPhone: اضغط زر المشاركة في Safari (المربّع والسهم)، وبعدها «إضافة إلى الشاشة الرئيسية»، وبعدها «إضافة». يولّي عندك أيقونة كيف التطبيق، ويخدم بلا إنترنت بعد أول مرة.";
  return "من قائمة المتصفح اختر «تثبيت التطبيق» وإلا «إضافة إلى الشاشة الرئيسية». يولّي عندك أيقونة كيف التطبيق، ويخدم بلا إنترنت بعد أول مرة.";
}
window.__webInstall = function(){
  if(isStandalone){ toast("التطبيق مثبّت ديجا على شاشتك الرئيسية."); return; }
  if(deferredPrompt){
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function(c){
      if(c && c.outcome === "accepted") toast("تثبّت التطبيق. تلقاه على شاشتك الرئيسية.");
      deferredPrompt = null;
    }).catch(function(){});
    return;
  }
  toast(installHelpText());
};
/* شريط صغير لجماعة iPhone في Safari، مرة وحدة ويتسكّر */
function maybeIosBanner(){
  if(!isIOS || isStandalone) return;
  if(welcomeOpen || needsWelcome()){ setTimeout(maybeIosBanner, 4000); return; }
  try{ if(localStorage.getItem("mradssa_web_ios_banner")) return; }catch(e){}
  var bar = document.createElement("div");
  bar.className = "web-install-bar";
  bar.innerHTML =
    '<span>ثبّت «ميقاتنا» على شاشتك: زر المشاركة ← «إضافة إلى الشاشة الرئيسية».</span>' +
    '<button type="button" class="web-install-x" aria-label="إغلاق">✕</button>';
  bar.querySelector(".web-install-x").addEventListener("click", function(){
    bar.remove();
    try{ localStorage.setItem("mradssa_web_ios_banner", "1"); }catch(e){}
  });
  document.body.appendChild(bar);
}
setTimeout(maybeIosBanner, 2600);

/* ---------- البوصلة على iOS: إذن بلمسة على بطاقة القبلة ---------- */
function maybeCompassButton(){
  if(typeof DeviceOrientationEvent === "undefined") return;
  if(typeof DeviceOrientationEvent.requestPermission !== "function") return;
  var hint = document.getElementById("qiblaHint");
  if(!hint || document.getElementById("webCompassBtn")) return;
  var btn = document.createElement("button");
  btn.id = "webCompassBtn";
  btn.type = "button";
  btn.className = "big-btn plain";
  btn.style.marginTop = "10px";
  btn.textContent = "فعّل البوصلة";
  btn.addEventListener("click", function(){
    DeviceOrientationEvent.requestPermission().then(function(r){
      if(r === "granted"){
        btn.remove();
        try{ if(typeof initCompass === "function") initCompass(); }catch(e){}
        toast("البوصلة تفعّلت. حرّك الهاتف شوية باش تستقر.");
      }else{
        toast("ما عطيتش إذن البوصلة. اتجاه القبلة بالدرجات يبقى باين فوق.");
      }
    }).catch(function(){ toast("ما نجّمناش نفعّلوا البوصلة في هذا المتصفح."); });
  });
  hint.parentNode.appendChild(btn);
}
setTimeout(maybeCompassButton, 900);

/* ---------- خدمة بلا إنترنت + تحديثات ---------- */
if("serviceWorker" in navigator){
  window.addEventListener("load", function(){
    navigator.serviceWorker.register("sw.js").then(function(reg){
      /* رصد سريع للنسخة الجديدة: عند الفتح وعند كل رجوع للصفحة،
         بمهلة خمس دقائق ضد التكرار المتلاحق */
      var lastUpdCheck = 0;
      function checkWebUpdate(){
        var now = Date.now();
        if(now - lastUpdCheck < 5 * 60 * 1000) return;
        lastUpdCheck = now;
        try{ reg.update(); }catch(e){}
      }
      checkWebUpdate();
      document.addEventListener("visibilitychange", function(){
        if(document.visibilityState === "visible") checkWebUpdate();
      });
      reg.addEventListener("updatefound", function(){
        var nw = reg.installing;
        if(!nw) return;
        nw.addEventListener("statechange", function(){
          if(nw.state === "installed" && navigator.serviceWorker.controller){
            toast("فما نسخة جديدة من التطبيق. سكّر وعاود افتح باش تتفعّل.");
          }
        });
      });
    }).catch(function(){});
  });
}
/* حفظ أثبت للإعدادات على الجهاز (أحسن جهد، بلا وعود) */
try{
  if(navigator.storage && navigator.storage.persist){
    document.addEventListener("pointerdown", function once(){
      navigator.storage.persist().catch(function(){});
    }, {once:true});
  }
}catch(e){}

window.__webVersion = WEB_VERSION;
})();
