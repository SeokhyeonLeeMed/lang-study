// 외국어 공부 — 화면
(function () {
  "use strict";
  var LANGS = window.FL_LANGS || [];
  var BANK = window.FL_BANK || [];
  var FL = window.FL;
  var $app = document.getElementById("app");
  var LBY = {}; LANGS.forEach(function (l) { LBY[l.id] = l; });

  // ---------- 저장 ----------
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var SET = load("fl_set", {});
  SET.helper = SET.helper || {}; LANGS.forEach(function (l) { if (SET.helper[l.id] == null) SET.helper[l.id] = l.helper.def; });
  if (!SET.speed) SET.speed = 1;
  if (SET.tr == null) SET.tr = true;
  function saveSet() { save("fl_set", SET); }
  var PROG = load("fl_prog", {});
  function prog(lang, day) { var k = lang + "-" + day; return PROG[k] || (PROG[k] = {}); }
  function saveProg() { save("fl_prog", PROG); syncDirty(); nextUpSave(); }
  var WRONG = load("fl_wrong", {});
  function wrongOf(lang) { return WRONG[lang] || (WRONG[lang] = {}); }
  function saveWrong() { save("fl_wrong", WRONG); syncDirty(); }

  // ---------- 도움 ----------
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a, n) { return shuffle(a).slice(0, n); }
  function days(lang) { return BANK.filter(function (d) { return d.lang === lang; }).sort(function (a, b) { return a.day - b.day; }); }
  function dayOf(lang, n) { return BANK.find(function (d) { return d.lang === lang && d.day === n; }); }
  function wkey(day, w) { return day + ":" + FL.plain(w.w); }

  // ---------- 글 그리기 ----------
  // helper: 읽기 도움 단계(0=끔). 시험에서는 0을 넘긴다.
  function segs(text) {
    var t = String(text == null ? "" : text), out = [], last = 0, m, re = /\{([^{}|]+)\|([^{}]+)\}/g;
    while ((m = re.exec(t))) { if (m.index > last) out.push({ b: t.slice(last, m.index) }); out.push({ b: m[1], r: m[2] }); last = re.lastIndex; }
    if (last < t.length) out.push({ b: t.slice(last) });
    return out;
  }
  function rubyHTML(b, r) { return "<ruby>" + esc(b) + "<rt>" + esc(r) + "</rt></ruby>"; }
  var ACUTE = "́";
  function renderBody(text, lang, helper) {
    var html = "";
    segs(text).forEach(function (s) {
      if (lang === "ja") {
        html += s.r && helper ? rubyHTML(s.b, s.r) : esc(s.b);
      } else if (lang === "zh") {
        if (!helper) { html += esc(s.b); return; }
        if (s.r) {
          var chars = Array.from(s.b), sy = s.r.trim().split(/\s+/);
          if (sy.length === chars.length) chars.forEach(function (c, i) { html += rubyHTML(c, sy[i]); });
          else html += rubyHTML(s.b, s.r);
          return;
        }
        // 한자 구간만 병음
        s.b.split(/([㐀-鿿]+)/).forEach(function (part, i) {
          if (!part) return;
          if (i % 2 === 0) { html += esc(part); return; }
          FL.zhPinyin(part).forEach(function (x) { html += x.p ? rubyHTML(x.c, x.p) : esc(x.c); });
        });
      } else if (lang === "ru") {
        var b = helper >= 1 ? s.b : s.b.split(ACUTE).join("");
        if (helper >= 2) {
          if (s.r) { html += rubyHTML(b, s.r); return; }
          html += b.split(/([А-Яа-яЁё́]+(?:-[А-Яа-яЁё́]+)*)/).map(function (part, i) {
            if (i % 2 === 0) return esc(part);
            return rubyHTML(part, FL.ruRomanWord(part));
          }).join("");
        } else html += esc(b);
      } else html += esc(s.b);
    });
    return html.replace(/\n/g, "<br>");
  }
  // 대상 언어 글
  // helper를 안 주면 설정을 따르는 글: 원문을 data-hs에 두어 설정이 바뀔 때 그 자리에서 글자만 바꾼다(applyHelper)
  function hsAttr(text, auto) { return auto ? ' data-hs="' + esc(text) + '"' : ""; }
  function T(text, lang, helper) {
    var L = LBY[lang], auto = helper == null, h = auto ? SET.helper[lang] : helper;
    return '<span lang="' + L.tag + '" class="tl' + (h ? " rb" : "") + '"' + hsAttr(text, auto) + ">" + renderBody(text, lang, h) + "</span>";
  }
  function applyHelper(lang, root) {
    var h = SET.helper[lang];
    (root || document).querySelectorAll("[data-hs]").forEach(function (el) {
      el.innerHTML = renderBody(el.getAttribute("data-hs"), lang, h);
      el.classList.toggle("rb", !!h);
    });
  }
  // 한국어 설명 속에 섞인 대상 언어 글자에 lang을 붙인다
  var RUNS = { ja: /([぀-ヿ㐀-鿿々〆〜ー「」『』（）・]+(?:[぀-ヿ㐀-鿿々〆〜ー「」『』（）・\s]*[぀-ヿ㐀-鿿々〆〜ー」』）])?)/,
    zh: /([㐀-鿿，。？！、“”：；]+)/, ru: /([А-Яа-яЁё́]+(?:[\s,.!?—-]+[А-Яа-яЁё́]+)*[.!?]?)/ };
  function K(text, lang, helper) {
    if (!lang) return esc(text).replace(/\n/g, "<br>");
    var L = LBY[lang], auto = helper == null, h = auto ? SET.helper[lang] : helper;
    var out = "";
    segs(text).forEach(function (s) {
      if (s.r) { var src = "{" + s.b + "|" + s.r + "}"; out += '<span lang="' + L.tag + '" class="tl' + (h ? " rb" : "") + '"' + hsAttr(src, auto) + ">" + renderBody(src, lang, h) + "</span>"; return; }
      s.b.split(new RegExp(RUNS[lang].source, "g")).forEach(function (p, i) {
        if (!p) return;
        if (i % 2 === 0) out += esc(p).replace(/\n/g, "<br>");
        else out += '<span lang="' + L.tag + '" class="tl' + (h ? " rb" : "") + '"' + hsAttr(p, auto) + ">" + renderBody(p, lang, h) + "</span>";
      });
    });
    // 강세 끔이면 설명 속 강세도 지운다
    return out;
  }

  // ---------- 음성 ----------
  var AU = new Audio(); AU.preload = "auto";
  var seqId = 0, curBtn = null;
  function voiceName(lang, v) { var L = LBY[lang]; return L.voices[v] || L.voices.F; }
  function audioPath(lang, v, text) { return "audio/" + lang + "/" + FL.sayKey(voiceName(lang, v), text) + ".mp3"; }
  function webSpeak(text, lang, v, rate) {
    return new Promise(function (res) {
      if (!window.speechSynthesis) return res();
      var u = new SpeechSynthesisUtterance(FL.speech(text)); u.lang = LBY[lang].tag; u.rate = rate || SET.speed;
      var vs = speechSynthesis.getVoices().filter(function (x) { return x.lang && x.lang.toLowerCase().indexOf(lang) === 0; });
      if (vs.length) u.voice = vs[(v || "").charAt(0) === "M" && vs.length > 1 ? 1 : 0];
      u.onend = u.onerror = function () { res(); };
      speechSynthesis.speak(u);
    });
  }
  function playOne(text, lang, v, rate) {
    return new Promise(function (res) {
      var path = audioPath(lang, v, text);
      var get = window.FL_AUDIO_URL ? window.FL_AUDIO_URL(path) : Promise.resolve(path);
      get.then(function (url) {
        if (!url) throw new Error("no audio");
        var done = false;
        AU.onended = function () { if (!done) { done = true; res(); } };
        AU.onerror = function () { if (!done) { done = true; webSpeak(text, lang, v, rate).then(res); } };
        AU.src = url; AU.playbackRate = rate || SET.speed;
        var p = AU.play(); if (p && p.catch) p.catch(function () { if (!done) { done = true; res(); } });
      }).catch(function () { webSpeak(text, lang, v, rate).then(res); });
    });
  }
  function hush() { try { AU.pause(); } catch (e) {} if (window.speechSynthesis) speechSynthesis.cancel(); }
  function stopAudio() { seqId++; hush(); markPlaying(null); plClose(); }
  function markPlaying(el) {
    if (curBtn) curBtn.classList.remove("playing");
    curBtn = el; if (el) el.classList.add("playing");
  }

  // ---------- 이어 듣기 (전체 듣기 플레이어) ----------
  // 대화·독해·단어의 '전체 듣기'. 아래에 뜨는 막대로 이전/다시/멈춤/다음을 고르고,
  // 대화 말풍선·독해 단락을 누르면 그 줄부터 끝까지 이어서 읽는다(2026-11-20 사용자 요청).
  // items: [{t, v, el, who?}], start: 시작 줄 번호
  var PL = null;
  function playSeq(items, lang, start) {
    stopAudio();
    PL = { items: items, lang: lang, i: Math.max(0, Math.min(start || 0, items.length - 1)), my: ++seqId, paused: false, waiting: false };
    document.body.classList.add("pl-on");
    plStep();
  }
  function plStep() {
    var P = PL; if (!P) return;
    if (P.i >= P.items.length) { markPlaying(null); plClose(); return; }
    var it = P.items[P.i], my = P.my;
    P.waiting = false; P.paused = false;
    markPlaying(it.el || null);
    plUI();
    plFollow(it.el);
    playOne(it.t, P.lang, it.v).then(function () {
      if (PL !== P || P.my !== my) return;
      setTimeout(function () {
        if (PL !== P || P.my !== my) return;
        if (P.paused) { P.waiting = true; return; }   // 줄 사이에서 멈춘 경우: 다시 누르면 다음 줄로
        P.i++; plStep();
      }, 380);
    });
  }
  // 읽는 줄을 위 고정 막대와 아래 재생 막대 사이로 데려온다.
  // 기기마다 다른 부드러운 scrollIntoView에 맡기지 않고 직접 계산해 옮긴다(2026-11-24, iPad에서 안 따라옴).
  var followId = 0;
  function plFollow(el) {
    if (!el) return;
    var my = ++followId, calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    function gap() {
      var r = el.getBoundingClientRect(), vv = window.visualViewport, bar = document.getElementById("plBar");
      var top = stickBottom() + 8, bottom = (vv ? vv.offsetTop + vv.height : window.innerHeight) - 8;
      if (bar && !bar.hidden) bottom = Math.min(bottom, bar.getBoundingClientRect().top - 8);
      if (r.top < top || r.height > bottom - top) return r.top - top;
      return r.bottom > bottom ? r.bottom - bottom : 0;
    }
    function land() { if (my === followId && el.isConnected) { var d = gap(); if (Math.abs(d) >= 1) window.scrollBy(0, d); } }
    var d0 = gap(); if (Math.abs(d0) < 1) return;
    if (calm) return land();
    var y0 = window.pageYOffset, t0 = performance.now(), MS = 240;
    (function step(now) {
      if (my !== followId || !el.isConnected) return;
      var k = Math.min(1, ((now || performance.now()) - t0) / MS);
      window.scrollTo(0, y0 + d0 * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    })();
    // 화면 갱신이 느리거나(저전력 모드) 관성 스크롤에 밀려도 반드시 제자리에 도착하게 한다
    setTimeout(land, MS + 60); setTimeout(land, MS + 360);
  }
  ["touchstart", "wheel"].forEach(function (t) { window.addEventListener(t, function () { followId++; }, { passive: true }); });
  // j번 줄부터 다시(같은 줄을 누르면 그 줄을 한 번 더)
  function plJump(j) {
    var P = PL; if (!P) return;
    hush(); P.my = ++seqId;
    P.i = Math.max(0, Math.min(j, P.items.length - 1));
    plStep();
  }
  function plToggle() {
    var P = PL; if (!P) return;
    if (!P.paused) {
      P.paused = true;
      try { AU.pause(); } catch (e) {}
      if (window.speechSynthesis && speechSynthesis.speaking) speechSynthesis.pause();
    } else {
      P.paused = false;
      if (P.waiting) { P.i++; P.my = ++seqId; plStep(); return; }
      if (window.speechSynthesis && speechSynthesis.paused) speechSynthesis.resume();
      else if (AU.src && AU.paused && !AU.ended) { var p = AU.play(); if (p && p.catch) p.catch(function () { plJump(P.i); }); }
      else plJump(P.i);
    }
    plUI();
  }
  function plClose() {
    PL = null; document.body.classList.remove("pl-on");
    var bar = document.getElementById("plBar"); if (bar) bar.hidden = true;
  }
  // 목록에서 누른 요소가 플레이어의 몇 번째 줄인지
  function plIndexOf(el) {
    if (!PL) return -1;
    for (var i = 0; i < PL.items.length; i++) if (PL.items[i].el === el) return i;
    return -1;
  }
  function plUI() {
    var P = PL, bar = document.getElementById("plBar");
    if (!bar) {
      bar = document.createElement("div"); bar.id = "plBar"; bar.className = "pl-bar"; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "이어 듣기");
      bar.innerHTML = '<div class="pl-info"><span class="pl-eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="pl-who"></span><span class="pl-n"></span></div>' +
        '<div class="pl-btns"><button type="button" data-pl="prev" title="이전 줄 (←)" aria-label="이전 줄">' + ICON.prev + '</button>' +
        '<button type="button" data-pl="again" title="이 줄 다시 (R)" aria-label="이 줄 다시">' + ICON.again + '</button>' +
        '<button type="button" data-pl="toggle" class="pl-main" title="멈춤/계속 (Space)" aria-label="멈춤/계속"></button>' +
        '<button type="button" data-pl="next" title="다음 줄 (→)" aria-label="다음 줄">' + ICON.next + '</button>' +
        '<button type="button" data-pl="close" title="끄기 (Esc)" aria-label="끄기">' + ICON.close + "</button></div>" +
        '<div class="pl-prog"><i></i></div>';
      document.body.appendChild(bar);
      bar.addEventListener("click", function (e) {
        var b = e.target.closest("[data-pl]"); if (!b || !PL) return;
        var a = b.getAttribute("data-pl");
        if (a === "prev") plJump(PL.i - 1);
        else if (a === "next") { if (PL.i + 1 >= PL.items.length) stopAudio(); else plJump(PL.i + 1); }
        else if (a === "again") plJump(PL.i);
        else if (a === "toggle") plToggle();
        else if (a === "close") stopAudio();
      });
    }
    if (!P) { bar.hidden = true; return; }
    bar.hidden = false;
    var it = P.items[P.i] || {};
    bar.classList.toggle("paused", !!P.paused);
    bar.querySelector(".pl-who").textContent = it.who || "";
    bar.querySelector(".pl-n").textContent = (P.i + 1) + " / " + P.items.length;
    bar.querySelector(".pl-main").innerHTML = P.paused ? ICON.play : ICON.pause;
    bar.querySelector('[data-pl="prev"]').disabled = P.i === 0;
    bar.querySelector(".pl-prog i").style.width = Math.round((P.i + 1) / P.items.length * 100) + "%";
  }
  document.addEventListener("keydown", function (e) {
    if (!PL || QZ || e.altKey || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    var k = e.key;
    if (k === " " || k === "Spacebar") { e.preventDefault(); plToggle(); }
    else if (k === "ArrowLeft") { e.preventDefault(); plJump(PL.i - 1); }
    else if (k === "ArrowRight") { e.preventDefault(); if (PL.i + 1 >= PL.items.length) stopAudio(); else plJump(PL.i + 1); }
    else if (k === "r" || k === "R") { e.preventDefault(); plJump(PL.i); }
    else if (k === "Escape") stopAudio();
  });
  // 글을 끌어 고르는 중이면 누름으로 치지 않는다
  function selecting() { var s = window.getSelection && window.getSelection(); return !!(s && String(s).length); }
  var SAY = []; // 버튼 → {t, v, lang}
  function spk(text, lang, v, cls) {
    SAY.push({ t: text, v: v || "F", lang: lang });
    return '<button type="button" class="spk ' + (cls || "") + '" data-say="' + (SAY.length - 1) + '" aria-label="듣기" title="듣기">' + ICON.spk + "</button>";
  }
  var ICON = {
    spk: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 10v4a1 1 0 0 0 1 1h3l4 4V5L7 9H4a1 1 0 0 0-1 1zm13.5 2a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M6 6h12v12H6z"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M6 5h2v14H6zM9.5 12 19 5v14z"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M16 5h2v14h-2zM14.5 12 5 19V5z"/></svg>',
    again: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
  };

  document.addEventListener("click", function (e) {
    var tb = e.target.closest("[data-talk]");
    if (tb) {   // 듣기 이해: 대화 전체를 화자별 목소리로 이어서 읽는다
      var tk = SAY[+tb.getAttribute("data-talk")]; if (!tk) return;
      stopAudio(); var tmy = ++seqId; markPlaying(tb);
      (function next(i) {
        if (tmy !== seqId) return;
        if (i >= tk.lines.length) { markPlaying(null); return; }
        playOne(tk.lines[i].t, tk.lang, tk.lines[i].v).then(function () { if (tmy === seqId) setTimeout(function () { next(i + 1); }, 320); });
      })(0);
      return;
    }
    var b = e.target.closest("[data-say]");
    if (b) { var s = SAY[+b.getAttribute("data-say")]; if (s) { stopAudio(); var my = ++seqId; markPlaying(b); playOne(s.t, s.lang, s.v).then(function () { if (my === seqId) markPlaying(null); }); } }
  });

  // ---------- 상단 ----------
  var ROUTE = { lang: null, day: null, tab: null };
  function topControls() {
    var box = document.getElementById("topCtl");
    var h = "";
    if (ROUTE.lang) {
      var L = LBY[ROUTE.lang];
      h += '<button type="button" class="chip" id="helperBtn" title="읽기 도움 바꾸기">' + esc(L.helper.label) + " · " + esc(L.helper.modes[SET.helper[L.id]]) + "</button>";
    }
    h += '<button type="button" class="chip" id="speedBtn" title="음성 빠르기">' + SET.speed + "×</button>";
    if (SY.cfg) h += '<span class="chip sync" id="syncChip" hidden></span>';
    if (window.FL_LOGOUT) h += '<button type="button" class="chip" id="lockBtn" title="이 기기에서 로그아웃">로그아웃</button>';
    box.innerHTML = h;
    var sc = document.getElementById("syncChip"); if (sc) chipSync(sc);
    var lb = document.getElementById("lockBtn"); if (lb) lb.onclick = function () { if (confirm("로그아웃할까요? 기록은 서버에 남습니다.")) (SYMETA.dirty ? syncPush() : Promise.resolve()).then(function () { window.FL_LOGOUT(); }); };
    var hb = document.getElementById("helperBtn");
    if (hb) hb.onclick = function () {
      var L = LBY[ROUTE.lang]; SET.helper[L.id] = (SET.helper[L.id] + 1) % L.helper.modes.length; saveSet();
      holdView(function () { applyHelper(L.id); hb.textContent = L.helper.label + " · " + L.helper.modes[SET.helper[L.id]]; });
    };
    document.getElementById("speedBtn").onclick = function () { var sp = [1, 0.85, 0.7]; SET.speed = sp[(sp.indexOf(SET.speed) + 1) % sp.length]; saveSet(); AU.playbackRate = SET.speed; topControls(); };
  }
  (function theme() {
    var b = document.getElementById("themeBtn");
    function apply() { var t = load("fl_theme", "auto"); if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t); b.title = "화면: " + ({ auto: "자동", light: "밝게", dark: "어둡게" })[t]; }
    b.onclick = function () { var o = ["auto", "light", "dark"]; save("fl_theme", o[(o.indexOf(load("fl_theme", "auto")) + 1) % 3]); apply(); };
    apply();
  })();

  // ---------- 보던 자리 유지 ----------
  // 글 높이가 바뀌는 조작(읽기 도움·뜻 가리기·예문·해석) 전후로, 화면 40% 높이에 있던 글자가 같은 자리에 남도록 스크롤을 맞춘다.
  var BLOCKS = ".word,.line,.para,.gcard,.rqi,.quiz,.passage,.notes,.dlg-hd";
  function stickBottom() {
    var b = 0;
    [".topbar", ".tabs", ".toolbar"].forEach(function (s) {
      var el = document.querySelector(s); if (!el) return;
      var r = el.getBoundingClientRect(); if (r.top <= b + 1 && r.bottom > b) b = r.bottom;
    });
    return b;
  }
  function measureStick() {
    var q = function (s) { var el = document.querySelector(s); return el ? el.offsetHeight : 0; }, st = document.documentElement.style;
    var a = q(".topbar"), b = a + q(".tabs"), c = b + q(".toolbar");
    st.setProperty("--stick-tabs", a + "px"); st.setProperty("--stick-tool", b + "px"); st.setProperty("--stick-all", c + "px");
  }
  // 루비(rt)를 뺀 바탕 글자만 센다. 러시아어 강세 표시는 켜고 끌 때 있다 없다 하므로 세지 않는다
  function baseNodes(el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.parentNode.closest("rt") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } }), out = [], n;
    while ((n = w.nextNode())) out.push(n);
    return out;
  }
  function charMid(range, node, i) {
    range.setStart(node, i); range.setEnd(node, i + 1);
    var r = range.getClientRects()[0];
    return r && r.height ? (r.top + r.bottom) / 2 : null;
  }
  function charIndexAt(el, y) {
    var range = document.createRange(), idx = 0, best = 0, bd = Infinity;
    baseNodes(el).forEach(function (n) {
      for (var i = 0; i < n.data.length; i++) {
        if (n.data.charAt(i) === ACUTE) continue;
        var m = charMid(range, n, i);
        if (m != null && Math.abs(m - y) < bd) { bd = Math.abs(m - y); best = idx; }
        idx++;
      }
    });
    return best;
  }
  function charYAt(el, target) {
    var range = document.createRange(), nodes = baseNodes(el), idx = 0, last = null;
    for (var k = 0; k < nodes.length; k++) {
      var n = nodes[k];
      for (var i = 0; i < n.data.length; i++) {
        if (n.data.charAt(i) === ACUTE) continue;
        var m = charMid(range, n, i);
        if (m != null) last = m;
        if (idx >= target && m != null) return m;
        idx++;
      }
    }
    return last;
  }
  function viewAnchor() {
    var top = stickBottom(), bar = PL && document.getElementById("plBar"), bot = window.innerHeight - (bar ? bar.offsetHeight + 16 : 0), y = top + (bot - top) * 0.4;
    var best = null, bd = Infinity;
    $app.querySelectorAll(".tl").forEach(function (el) {
      if (el.closest(".tabs,.toolbar,.crumb")) return;
      var r = el.getBoundingClientRect();
      if (!r.height || r.bottom < top || r.top > bot) return;
      var d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      if (d < bd) { bd = d; best = el; }
    });
    var hit = best || document.elementFromPoint(window.innerWidth / 2, y), block = hit && hit.closest ? hit.closest(BLOCKS) : null, a = { block: block, blockTop: block ? block.getBoundingClientRect().top : 0 };
    if (best) { a.el = best; a.idx = charIndexAt(best, y); a.y = charYAt(best, a.idx); }
    return best || block ? a : null;
  }
  function holdView(change) {
    var a = viewAnchor();
    change();
    measureStick();
    if (a) {
      var now = null, was = a.y;
      if (a.el && a.el.getClientRects().length) now = charYAt(a.el, a.idx);
      if (now == null && a.block && a.block.getClientRects().length) { now = a.block.getBoundingClientRect().top; was = a.blockTop; }
      if (now != null && Math.abs(now - was) > 0.5) window.scrollBy(0, now - was);
    }
    playLabel();
  }
  // 지금 화면에 보이는 첫 줄(전체 듣기를 아래에서 눌러도 맨 위로 끌려가지 않게 그 줄부터 읽는다)
  function viewIndex(sel) {
    var els = $app.querySelectorAll(sel), top = stickBottom();
    for (var i = 0; i < els.length; i++) { var r = els[i].getBoundingClientRect(); if ((r.top + r.bottom) / 2 >= top) return i; }
    return 0;
  }
  function playLabel() {
    var b = document.getElementById("playAll"); if (!b) return;
    var s = b.querySelector(".pa-l"), t = viewIndex(b.getAttribute("data-list")) > 0 ? "여기부터 듣기" : b.getAttribute("data-all");
    if (s.textContent !== t) s.textContent = t;
  }
  var labelTick = false;
  window.addEventListener("scroll", function () {
    if (labelTick) return; labelTick = true;
    requestAnimationFrame(function () { labelTick = false; playLabel(); });
  }, { passive: true });
  window.addEventListener("resize", function () { measureStick(); playLabel(); });

  // ---------- 길 ----------
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  window.addEventListener("hashchange", route);
  var keepScroll = false;
  function rerender() { keepScroll = true; route(); }
  var TABS = [["words", "단어"], ["wtest", "단어 테스트"], ["grammar", "문법"], ["dialogue", "대화"], ["reading", "독해"], ["review", "정리 테스트"]];
  function route() {
    stopAudio(); SAY = []; QZ = null; CARD = null;
    var p = location.hash.replace(/^#\/?/, "").split("/");
    ROUTE.lang = LBY[p[0]] ? p[0] : null;
    ROUTE.day = ROUTE.lang && p[1] && /^\d+$/.test(p[1]) ? +p[1] : null;
    ROUTE.check = !!(ROUTE.lang && p[1] === "check");
    ROUTE.report = !!(ROUTE.lang && p[1] === "report");
    ROUTE.sound = !!(ROUTE.lang && p[1] === "sound");
    ROUTE.cases = !!(ROUTE.lang && p[1] === "cases");
    ROUTE.verbs = !!(ROUTE.lang && p[1] === "verbs");
    ROUTE.tab = ROUTE.day ? (TABS.some(function (t) { return t[0] === p[2]; }) ? p[2] : "words") : null;
    ROUTE.basic = !!(ROUTE.lang && (p[1] === "srs" || (p[1] === "b" && courseOf(ROUTE.lang))));
    var sy = window.scrollY;
    document.body.setAttribute("data-lang", ROUTE.lang || "");
    topControls();
    if (!ROUTE.lang) viewHome();
    else if (p[1] === "wrong") viewWrong(ROUTE.lang);
    else if (ROUTE.basic) { if (p[1] === "srs") viewSrs(ROUTE.lang); else viewLesson(ROUTE.lang, +p[2], p[3]); }
    else if (p[1] === "print") viewPrint(ROUTE.lang);
    else if (ROUTE.check) viewCheck(ROUTE.lang, +p[2]);
    else if (ROUTE.report) viewReport(ROUTE.lang, +p[2]);
    else if (ROUTE.sound) viewSound(ROUTE.lang);
    else if (ROUTE.cases) viewCases(ROUTE.lang);
    else if (ROUTE.verbs) viewVerbs(ROUTE.lang, p[2]);
    else if (!ROUTE.day) viewLang(ROUTE.lang);
    else viewDay(ROUTE.lang, ROUTE.day, ROUTE.tab);
    measureStick();
    if (keepScroll) window.scrollTo(0, sy); else window.scrollTo(0, 0);
    keepScroll = false;
    playLabel();
    nextUpSave();
  }

  // ---------- 첫 화면 ----------
  function dayDone(lang, d) {
    var g = prog(lang, d.day), n = 0;
    ["words", "grammar", "dialogue"].forEach(function (k) { if (g[k]) n++; });
    ["wtest", "reading", "review"].forEach(function (k) { if (g[k]) n++; });
    return n;
  }
  var GLYPH = { ja: "あ", zh: "中", ru: "Я" };
  function viewHome() {
    var h = '<h1 class="home-h">오늘 할 공부</h1><ul class="langs">';
    LANGS.forEach(function (L) {
      var c = courseOf(L.id), nb = bNext(L.id), nx = nextOf(L.id), due = srsDue(L.id).length;
      var ds = days(L.id), full = ds.filter(function (d) { return dayDone(L.id, d) === 6; }).length;
      var st = nb ? "기초 과정 " + c.lessons.filter(function (l) { return bDone(L.id, l.no); }).length + " / " + c.lessons.length + "과" : "회화 과정 " + full + " / " + ds.length + "일";
      h += '<li class="lang-row" data-l="' + L.id + '"><a class="lang-card" href="#/' + L.id + '"><span class="lang-name">' + esc(L.ko) + '</span><span class="lang-meta">' + st + "</span></a>" +
        '<div class="lang-do">' + (due ? '<a class="btn" href="#/' + L.id + '/srs">복습 ' + due + "장</a>" : "") +
        (nx ? '<a class="btn' + (due ? " ghost" : "") + '" href="' + nextHref(L.id) + '">' + esc(nb ? nb.no + "과 " + nb.t : nx) + "</a>" : '<span class="sub">모두 끝냈습니다</span>') + "</div></li>";
    });
    $app.innerHTML = h + "</ul>" +
      '<section class="device"><h2>설정</h2><div class="dv-row" id="syncRow"></div><div class="dv-row" id="pushRow"></div></section>';
    syncUI();
    pushUI();
  }

  // ---------- 기록 저장 (서버) ----------
  // 공개판에서만 켜진다. boot.js가 로그인한 Supabase 세션(FL_SB·FL_USER)과 설정(FL_SYNC)을 넘긴다.
  // user_files(본인만 읽고 쓰는 표)의 한 줄(path)에 {prog, wrong, upd}를 둔다. ver로 동시 저장을 막는다.
  // 이 기기의 localStorage는 사본(오프라인일 때·불러오기 전)일 뿐이고, 서버가 원본이다.
  var SY = { cfg: window.FL_SYNC || null, sb: window.FL_SB || null, user: window.FL_USER || null, ver: null, st: "off", last: 0, timer: null, busy: false, again: false, err: "" };
  var SYMETA = load("fl_sync", {});   // { uid: 마지막으로 맞춘 계정, dirty: 서버에 아직 안 올린 변경이 있음, t: 그 변경 시각 }
  function syncState(s, err) { SY.st = s; SY.err = err || ""; var c = document.getElementById("syncChip"); if (c) chipSync(c); syncUI(); }
  function chipSync(c) {
    var m = { saved: "저장됨 " + hhmm(SY.last), saving: "저장 중…", error: "저장 안 됨", loading: "불러오는 중…" }[SY.st];
    c.hidden = !m; c.textContent = m || ""; c.classList.toggle("bad", SY.st === "error"); c.classList.toggle("ok", SY.st === "saved");
    c.title = SY.st === "error" ? "서버에 저장하지 못했습니다. 연결되면 다시 저장합니다." + (SY.err ? " (" + SY.err + ")" : "") : "기록은 서버에 저장됩니다.";
  }
  function hhmm(t) { var d = new Date(t); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function syncDirty() {
    SYMETA.dirty = true; SYMETA.t = Date.now(); save("fl_sync", SYMETA);
    if (!SY.user) return;
    clearTimeout(SY.timer); SY.timer = setTimeout(syncPush, 1500);
  }
  function syncInit() {
    if (!SY.cfg || !SY.user) return;
    syncPull();
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") { if (SYMETA.dirty) { clearTimeout(SY.timer); syncPush(); } }
      else if (!SY.busy) syncPull();   // 다른 기기에서 공부한 것 받아 오기
    });
    window.addEventListener("online", function () { syncPull(); });
  }
  // 두 기록 합치기: 공부 표시·테스트 점수는 합집합(같은 칸이면 늦게 한 쪽), 오답 노트는 최근에 바꾼 쪽을 바탕으로 다른 쪽에만 있는 단어를 더한다
  function syncMerge(loc, rem, locNewer) {
    var prog = JSON.parse(JSON.stringify(rem.prog || {}));
    Object.keys(loc.prog || {}).forEach(function (k) {
      var a = loc.prog[k] || {}, b = prog[k] || (prog[k] = {});
      Object.keys(a).forEach(function (t) {
        var x = a[t], y = b[t];
        if (y == null) b[t] = x;
        else if (x && typeof x === "object" && (!y || typeof y !== "object" || (x.t || 0) > (y.t || 0))) b[t] = x;
      });
    });
    var base = locNewer ? loc.wrong : rem.wrong, other = locNewer ? rem.wrong : loc.wrong;
    var wrong = JSON.parse(JSON.stringify(base || {}));
    Object.keys(other || {}).forEach(function (l) { var w = wrong[l] || (wrong[l] = {}); Object.keys(other[l] || {}).forEach(function (k) { if (!w[k]) w[k] = other[l][k]; }); });
    return { prog: prog, wrong: wrong };
  }
  function syncApply(doc) {
    var changed = JSON.stringify(doc.prog) !== JSON.stringify(PROG) || JSON.stringify(doc.wrong) !== JSON.stringify(WRONG);
    PROG = doc.prog || {}; WRONG = doc.wrong || {};
    save("fl_prog", PROG); save("fl_wrong", WRONG);
    if (changed && !ROUTE.day && !ROUTE.check && !ROUTE.basic) rerender();   // Day·종합 점검 화면(테스트 중일 수 있음)은 건드리지 않는다
    nextUpSave();
  }
  function syncPull() {
    if (!SY.user) return Promise.resolve();
    SY.busy = true; if (SY.st !== "saved") syncState("loading");
    return SY.sb.from("user_files").select("data,ver").eq("user_id", SY.user.id).eq("path", SY.cfg.path).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var row = r.data, local = { prog: PROG, wrong: WRONG };
      SY.ver = row ? row.ver : null;
      var first = SYMETA.uid !== SY.user.id;   // 이 기기에서 이 계정으로 처음 맞춤 → 이 기기 기록도 합친다
      var need = false;
      if (!row) need = true;
      else if (first || SYMETA.dirty) {
        var m = syncMerge(local, row.data || {}, (SYMETA.t || 0) > ((row.data && row.data.upd) || 0));
        syncApply(m); need = JSON.stringify(m) !== JSON.stringify({ prog: (row.data || {}).prog || {}, wrong: (row.data || {}).wrong || {} });
      } else syncApply(row.data || {});
      SYMETA.uid = SY.user.id; if (!need) SYMETA.dirty = false; save("fl_sync", SYMETA);
      SY.busy = false;
      if (need) { SYMETA.dirty = true; return syncPush(); }
      SY.last = row && row.data && row.data.upd || Date.now(); syncState("saved");
    }).catch(function (e) { SY.busy = false; syncState("error", e.message || String(e)); });
  }
  function syncPush() {
    if (!SY.user) return Promise.resolve();
    if (SY.busy) { SY.again = true; return Promise.resolve(); }
    SY.busy = true; syncState("saving");
    var t0 = SYMETA.t, doc = { prog: PROG, wrong: WRONG, upd: Date.now() };
    var q = SY.ver == null
      ? SY.sb.from("user_files").insert({ user_id: SY.user.id, path: SY.cfg.path, data: doc, ver: 1 }).select("ver")
      : SY.sb.from("user_files").update({ data: doc, ver: SY.ver + 1 }).eq("user_id", SY.user.id).eq("path", SY.cfg.path).eq("ver", SY.ver).select("ver");
    return q.then(function (r) {
      SY.busy = false;
      var conflict = (r.error && /duplicate|23505/.test(r.error.message + r.error.code)) || (!r.error && (!r.data || !r.data.length));
      if (conflict) { SYMETA.dirty = true; save("fl_sync", SYMETA); return syncPull(); }   // 다른 기기가 먼저 저장 → 받아서 합친 뒤 다시 올린다
      if (r.error) throw r.error;
      SY.ver = r.data[0].ver; SY.last = doc.upd;
      if (SYMETA.t === t0) { SYMETA.dirty = false; save("fl_sync", SYMETA); }
      syncState("saved");
      if (SY.again || SYMETA.dirty) { SY.again = false; return syncPush(); }
    }).catch(function (e) { SY.busy = false; syncState("error", e.message || String(e)); });
  }
  function syncUI() {
    var el = document.getElementById("syncRow"); if (!el) return;
    var h = '<div class="dv-title">기록 저장</div>';
    if (!SY.cfg || !SY.user) { el.innerHTML = h + '<p class="sub">공개 사이트에서만 서버에 저장됩니다. 지금은 이 브라우저에만 남습니다.</p>'; return; }
    var id = SY.user && SY.user.email ? SY.user.email.split("@")[0] : "";
    var msg = { loading: "불러오는 중…", saving: "저장 중…", saved: "저장됨 " + hhmm(SY.last), error: "저장하지 못했습니다. 연결되면 다시 저장합니다." }[SY.st] || "";
    el.innerHTML = h + '<p class="sub">' + (id ? esc(id) + " 계정에 저장합니다. " : "") + esc(msg) + "</p>" +
      (SY.user ? '<div class="row-actions"><button type="button" class="btn sm ghost" id="syNow">지금 불러오기</button><button type="button" class="btn sm ghost" id="syOut">로그아웃</button></div>' : "");
    var o = document.getElementById("syOut"); if (o) o.onclick = function () {
      if (!confirm("로그아웃할까요? 기록은 서버에 남습니다.")) return;
      (SYMETA.dirty ? syncPush() : Promise.resolve()).then(function () { window.FL_LOGOUT(); });
    };
    var n = document.getElementById("syNow"); if (n) n.onclick = function () { (SYMETA.dirty ? syncPush() : syncPull()); };
  }

  // ---------- 매일 알림 (홈 화면 앱) ----------
  // 켜면 이 기기의 구독 정보를 서버(user_files의 pushPath 줄)에 넣는다. GitHub Actions(remind.yml)가 매일 그 목록으로 보낸다.
  var PUSH_KEY = "BKGoDJ-MhE2Hg8w-ktyEPvRyIrKcK-2ppzZbYrkeqJgg1jbzwKrYLCiqdOlyUR-qP21qq5PoLOtkTyXPTTGs3Sc";
  var STANDALONE = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var SWREG = ("serviceWorker" in navigator && /^https?:$/.test(location.protocol))
    ? navigator.serviceWorker.register("sw.js").catch(function () { return null; }) : null;
  function b64uBytes(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  // 서버의 구독 목록에 이 기기를 넣거나(remove=false) 뺀다. 이미 맞으면 아무것도 하지 않는다
  function pushSave(sub, remove) {
    if (!SY.user || !SY.cfg || !SY.cfg.pushPath) return Promise.reject(new Error("로그인 필요"));
    var j = sub.toJSON ? sub.toJSON() : sub, P = SY.cfg.pushPath;
    return SY.sb.from("user_files").select("data,ver").eq("user_id", SY.user.id).eq("path", P).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var list = (r.data && r.data.data && r.data.data.subs) || [];
      var had = list.some(function (x) { return x.endpoint === j.endpoint; });
      if (remove ? !had : had) return;
      list = list.filter(function (x) { return x.endpoint !== j.endpoint; });
      if (!remove) list.push({ endpoint: j.endpoint, keys: j.keys, ua: navigator.userAgent.slice(0, 140), t: Date.now() });
      var q = r.data
        ? SY.sb.from("user_files").update({ data: { subs: list }, ver: r.data.ver + 1 }).eq("user_id", SY.user.id).eq("path", P).eq("ver", r.data.ver)
        : SY.sb.from("user_files").insert({ user_id: SY.user.id, path: P, data: { subs: list }, ver: 1 });
      return q.then(function (w) { if (w.error) throw w.error; });
    });
  }
  function pushUI() {
    var el = document.getElementById("pushRow"); if (!el) return;
    function put(h) { el.innerHTML = '<div class="dv-title">매일 알림</div>' + h; }
    if (!SWREG || !("PushManager" in window) || !("Notification" in window)) {
      put('<p class="sub">' + (location.protocol === "file:" ? "공개 사이트에서만 켤 수 있습니다." : IOS && !STANDALONE ? "홈 화면에 추가한 앱으로 열면 켤 수 있습니다." : "이 브라우저에서는 알림을 쓸 수 없습니다.") + "</p>");
      return;
    }
    put('<p class="sub">확인하는 중…</p>');
    SWREG.then(function (reg) {
      if (!reg) { put('<p class="sub">알림을 준비하지 못했습니다.</p>'); return; }
      return reg.pushManager.getSubscription().then(function (sub) {
        if (Notification.permission === "denied") {
          put('<p class="sub">알림이 막혀 있습니다. 설정 → 알림 → 외국어에서 허용해 주십시오.</p>');
        } else if (sub && Notification.permission === "granted") {
          put('<p class="sub" id="pushMsg">켜져 있습니다. 매일 저녁 8시 무렵에 옵니다.</p>' +
            '<div class="row-actions"><button type="button" class="btn sm ghost" id="subOff">끄기</button></div>');
          pushSave(sub).catch(function () { var m = document.getElementById("pushMsg"); if (m) m.textContent = "켜져 있지만 서버에 등록하지 못했습니다. 연결되면 이 화면을 다시 열어 주십시오."; });
          document.getElementById("subOff").onclick = function () {
            if (!confirm("매일 알림을 끌까요?")) return;
            pushSave(sub, true).catch(function () {}).then(function () { return sub.unsubscribe(); }).then(pushUI, pushUI);
          };
        } else {
          put('<p class="sub">매일 저녁 공부할 시간을 알려 드립니다.</p><div class="row-actions"><button type="button" class="btn sm" id="subOn">알림 켜기</button></div>');
          document.getElementById("subOn").onclick = function () {
            Notification.requestPermission().then(function (p) {
              if (p !== "granted") return pushUI();
              return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(PUSH_KEY) }).then(pushUI);
            }).catch(function (e) { put('<p class="sub">켜지 못했습니다: ' + esc(String(e && e.message || e)) + "</p>"); });
          };
        }
      });
    });
  }

  // ---------- 언어 화면 ----------
  function viewLang(lang) {
    var L = LBY[lang], ds = days(lang), nw = Object.keys(wrongOf(lang)).length, c = courseOf(lang), nb = bNext(lang), due = srsDue(lang).length;
    var h = '<nav class="crumb"><a href="#/">처음</a> / <span>' + esc(L.ko) + '</span></nav><section class="hero small"><h1>' + esc(L.ko) + '</h1><p class="sub">목표 ' + esc(L.goal) + "</p></section>";
    if (due || nb) h += '<div class="row-actions">' + (due ? '<a class="btn" href="#/' + lang + '/srs">복습 ' + due + "장</a>" : "") + (nb ? '<a class="btn' + (due ? " ghost" : "") + '" href="#/' + lang + "/b/" + nb.no + '">' + nb.no + "과 " + esc(nb.t) + "</a>" : "") + "</div>";
    h += '<nav class="tools"><a href="#/' + lang + '/wrong">오답 노트' + (nw ? " (" + nw + ")" : "") + "</a>" + (soundPack(lang) ? '<a href="#/' + lang + '/sound">발음 연습</a>' : "") + (L.casebook ? '<a href="#/' + lang + '/cases">격 변화</a>' : "") + (L.verbbook ? '<a href="#/' + lang + '/verbs">동사 활용</a>' : "") + '<a href="#/' + lang + '/print">인쇄물 (PDF)</a></nav>';
    if (c) {
      h += '<h2 class="part">기초 과정</h2><ol class="toc">' + c.lessons.map(function (l) {
        var r = bRec(lang, l.no), st = bSteps(l), n = st.filter(function (k) { return r[k]; }).length;
        return '<li><a href="#/' + lang + "/b/" + l.no + '"' + (nb && nb.no === l.no ? ' class="now"' : "") + '><span class="toc-n">' + l.no + '</span><span class="toc-t">' + esc(l.t) + '</span><span class="toc-c">' + T(l.c, lang, 0) + '</span><span class="toc-s">' + (r.done ? "마침" : n ? n + " / " + st.length : "") + "</span></a></li>";
      }).join("") + '</ol><h2 class="part">회화 과정</h2><p class="hint">기초 과정을 마친 뒤 이어서 합니다.</p>';
    }
    h += '<div class="day-list">';
    ds.forEach(function (d) {
      var g = prog(lang, d.day);
      var st = TABS.map(function (t) {
        var v = g[t[0]], on = !!v, sc = v && v.n ? " " + v.s + "/" + v.n : "";
        return '<span class="pill' + (on ? " on" : "") + '">' + (on ? ICON.check : "") + esc(t[1]) + esc(sc) + "</span>";
      }).join("");
      var dn = dayDone(lang, d);
      h += '<a class="day-card' + (dn === 6 ? " all-done" : "") + '" href="#/' + lang + "/" + d.day + '"><div class="day-head"><span class="day-no">Day ' + d.day + '</span><span class="day-title">' + K(d.title, lang, 0) + "</span>" +
        '<span class="day-count" title="끝낸 단계">' + (dn === 6 ? ICON.check + " 완료" : dn + " / 6") + "</span></div>" +
        (d.theme ? '<div class="day-theme">' + K(d.theme, lang, 0) + "</div>" : "") + '<div class="pills">' + st + "</div></a>";
      checksOf(lang).forEach(function (c) { if (c.to === d.day) h += checkCard(lang, c); });
      reportsOf(lang).forEach(function (r) { if (r.to === d.day) h += reportLink(lang, r); });
    });
    $app.innerHTML = h + "</div>";
  }

  // ---------- Day ----------
  function viewDay(lang, n, tab) {
    var L = LBY[lang], d = dayOf(lang, n);
    if (!d) { $app.innerHTML = '<p class="sub">없는 날입니다. <a href="#/' + lang + '">돌아가기</a></p>'; return; }
    var ds = days(lang), idx = ds.indexOf(d);
    var h = '<nav class="crumb"><a href="#/">처음</a> / <a href="#/' + lang + '">' + esc(L.ko) + "</a> / <span>Day " + n + "</span></nav>";
    h += '<header class="day-hd"><div><div class="day-no">Day ' + n + '</div><h1>' + K(d.title, lang, 0) + "</h1>" + (d.theme ? '<p class="sub">' + K(d.theme, lang, 0) + "</p>" : "") + "</div>" +
      '<div class="day-nav">' + (idx > 0 ? '<a class="btn ghost sm" href="#/' + lang + "/" + ds[idx - 1].day + "/" + tab + '">Day ' + ds[idx - 1].day + "</a>" : "") +
      (idx < ds.length - 1 ? '<a class="btn ghost sm" href="#/' + lang + "/" + ds[idx + 1].day + "/" + tab + '">Day ' + ds[idx + 1].day + "</a>" : "") + "</div></header>";
    var g = prog(lang, n);
    h += '<nav class="tabs">' + TABS.map(function (t) {
      return '<a class="tab' + (t[0] === tab ? " on" : "") + (g[t[0]] ? " done" : "") + '" href="#/' + lang + "/" + n + "/" + t[0] + '">' + esc(t[1]) + "</a>";
    }).join("") + "</nav>";
    h += '<div id="pane"></div>';
    $app.innerHTML = h;
    var pane = document.getElementById("pane");
    ({ words: paneWords, wtest: paneWTest, grammar: paneGrammar, dialogue: paneDialogue, reading: paneReading, review: paneReview })[tab](pane, d, L);
  }
  function doneBtn(lang, day, key, label) {
    var on = !!prog(lang, day)[key];
    return '<div class="done-row"><button type="button" class="btn ' + (on ? "ghost" : "") + '" data-done="' + key + '">' + (on ? ICON.check + " 학습 완료" : esc(label || "학습 완료로 표시")) + "</button></div>";
  }
  function wireDone(pane, lang, day) {
    pane.querySelectorAll("[data-done]").forEach(function (b) {
      b.onclick = function () { var g = prog(lang, day), k = b.getAttribute("data-done"); if (g[k]) delete g[k]; else g[k] = 1; saveProg(); rerender(); };
    });
  }

  // ----- 단어 -----
  function paneWords(pane, d, L) {
    var lang = L.id, hideM = !!SET.hideMean;
    var h = '<div class="toolbar"><button type="button" class="btn sm" id="playAll" data-list=".word" data-all="전체 듣기">' + ICON.play + ' <span class="pa-l">전체 듣기</span></button>' +
      '<button type="button" class="btn sm ghost" id="stopAll" aria-label="멈춤" title="멈춤">' + ICON.stop + ' <span class="st-l">멈춤</span></button>' +
      '<label class="tgl"><input type="checkbox" id="hideMean"' + (hideM ? " checked" : "") + '> 뜻 가리기</label>' +
      '<label class="tgl"><input type="checkbox" id="showEx"' + (SET.hideEx ? "" : " checked") + '> 예문</label>' +
      '<span class="count">' + d.words.length + "개</span></div>";
    h += '<ol class="words' + (hideM ? " hide-m" : "") + (SET.hideEx ? " hide-ex" : "") + '">';
    d.words.forEach(function (w, i) {
      h += '<li class="word" id="w' + i + '"><div class="w-main"><span class="w-no">' + (i + 1) + "</span>" +
        '<span class="w-word">' + T(w.w, lang) + "</span>" + spk(w.say || w.w, lang, "F", "w-spk") +
        (w.pos ? '<span class="w-pos">' + esc(w.pos) + "</span>" : "") + "</div>" +
        '<div class="w-mean" tabindex="0">' + K(w.m, lang) + "</div>" +
        (w.note ? '<div class="w-note">' + K(w.note, lang) + "</div>" : "") +
        declRow(L, w.w, d.day) + conjRow(L, w.w, d.day) +
        (w.ex ? '<div class="w-ex"><div class="ex-t">' + T(w.ex, lang) + spk(w.ex, lang, "M") + '</div><div class="ex-k">' + K(w.exk, lang) + "</div></div>" : "") +
        "</li>";
    });
    h += "</ol>" + doneBtn(L.id, d.day, "words");
    pane.innerHTML = h;
    pane.querySelector("#hideMean").onchange = function (e) { SET.hideMean = e.target.checked; saveSet(); holdView(function () { pane.querySelector(".words").classList.toggle("hide-m", SET.hideMean); }); };
    pane.querySelector("#showEx").onchange = function (e) { SET.hideEx = !e.target.checked; saveSet(); holdView(function () { pane.querySelector(".words").classList.toggle("hide-ex", SET.hideEx); }); };
    pane.querySelectorAll(".w-mean").forEach(function (m) { m.onclick = function () { m.classList.toggle("peek"); }; });
    pane.querySelector("#playAll").onclick = function () {
      var items = [];
      d.words.forEach(function (w, i) {
        var el = document.getElementById("w" + i);
        items.push({ t: w.say || w.w, v: "F", el: el, who: (i + 1) + ". " + FL.plain(w.w) });
        if (w.ex && !SET.hideEx) items.push({ t: w.ex, v: "M", el: el, who: (i + 1) + ". 예문" });
      });
      var at = document.getElementById("w" + viewIndex(".word")), start = 0;
      for (var k = 0; k < items.length; k++) if (items[k].el === at) { start = k; break; }
      playSeq(items, lang, start);
    };
    // 전체 듣기 중에 단어 칸을 누르면 그 단어부터 이어서
    pane.querySelector(".words").addEventListener("click", function (e) {
      var li = e.target.closest(".word"); if (!li || !PL || e.target.closest("[data-say], .w-mean") || selecting()) return;
      var j = plIndexOf(li); if (j >= 0) plJump(j);
    });
    pane.querySelector("#stopAll").onclick = stopAudio;
    wireDone(pane, lang, d.day);
  }

  // ----- 문제 만들기 -----
  function jaReading(w) { return segs(w).map(function (s) { return s.r || s.b; }).join(""); }
  function hasRuby(w) { return /\{[^{}|]+\|/.test(w); }
  var DAKU = { "か": "が", "き": "ぎ", "く": "ぐ", "け": "げ", "こ": "ご", "さ": "ざ", "し": "じ", "す": "ず", "せ": "ぜ", "そ": "ぞ", "た": "だ", "ち": "ぢ", "つ": "づ", "て": "で", "と": "ど", "は": "ば", "ひ": "び", "ふ": "ぶ", "へ": "べ", "ほ": "ぼ" };
  var UNDAKU = {}; Object.keys(DAKU).forEach(function (k) { UNDAKU[DAKU[k]] = k; });
  function jaVariants(r) {
    var out = {}, a = Array.from(r);
    function add(x) { if (x && x !== r) out[x] = 1; }
    // 장음 넣고 빼기
    for (var i = 0; i < a.length; i++) {
      if ((a[i] === "う" || a[i] === "い") && i > 0 && "おこそとのほもよろごぞどぼぽょうくすつぬふむゆるぐずづぶぷゅえけせてねへめれげぜでべぺ".indexOf(a[i - 1]) >= 0) add(a.slice(0, i).concat(a.slice(i + 1)).join(""));
      if ("こそとのほもよろごぞどぼょ".indexOf(a[i]) >= 0 && a[i + 1] !== "う" && i < a.length - 1) add(a.slice(0, i + 1).concat(["う"], a.slice(i + 1)).join(""));
      if (a[i] === "っ") add(a.slice(0, i).concat(a.slice(i + 1)).join(""));
      if (i > 0 && i < a.length && "かきくけこさしすせそたちつてとぱぴぷぺぽ".indexOf(a[i]) >= 0 && a[i - 1] !== "っ" && i >= 1) add(a.slice(0, i).concat(["っ"], a.slice(i)).join(""));
      if (DAKU[a[i]]) { var b = a.slice(); b[i] = DAKU[a[i]]; add(b.join("")); }
      if (UNDAKU[a[i]]) { var c = a.slice(); c[i] = UNDAKU[a[i]]; add(c.join("")); }
      if ("ゃゅょ".indexOf(a[i]) >= 0) add(a.slice(0, i).concat(a.slice(i + 1)).join(""));
    }
    return Object.keys(out);
  }
  var TONES = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", "ü": "ǖǘǚǜ" };
  function zhSyl(w) { return segs(w).map(function (s) { return s.r ? s.r.trim().split(/\s+/) : FL.zhPinyin(s.b).filter(function (x) { return x.p; }).map(function (x) { return x.p; }); }).reduce(function (a, b) { return a.concat(b); }, []); }
  function retone(syl, t) { // t: 0~3
    for (var v in TONES) { var m = TONES[v]; for (var k = 0; k < 4; k++) { var ch = m.charAt(k); if (syl.indexOf(ch) >= 0) return syl.replace(ch, m.charAt(t)); } }
    // 경성 → 주모음에 성조
    var order = ["a", "e", "ou", "o", "iu", "ui", "i", "u", "ü"];
    for (var j = 0; j < order.length; j++) {
      var p = syl.indexOf(order[j]); if (p >= 0) { var vv = order[j].length === 2 ? order[j].charAt(1) : order[j]; var pos = order[j].length === 2 ? p + 1 : p; return syl.slice(0, pos) + TONES[vv].charAt(t) + syl.slice(pos + 1); }
    }
    return syl;
  }
  function toneOf(syl) { for (var v in TONES) for (var k = 0; k < 4; k++) if (syl.indexOf(TONES[v].charAt(k)) >= 0) return k; return -1; }
  function zhVariants(sy) {
    var out = {}, base = sy.join(" ");
    for (var tries = 0; tries < 40 && Object.keys(out).length < 6; tries++) {
      var s = sy.slice(), n = Math.random() < 0.5 && s.length > 1 ? 2 : 1;
      for (var k = 0; k < n; k++) { var i = Math.floor(Math.random() * s.length), t = toneOf(s[i]), nt; do { nt = Math.floor(Math.random() * 4); } while (nt === t); s[i] = retone(s[i], nt); }
      var j = s.join(" "); if (j !== base) out[j] = 1;
    }
    return Object.keys(out);
  }
  function allWords(lang, uptoDay) {
    var r = [];
    days(lang).forEach(function (d) { if (uptoDay == null || d.day <= uptoDay) d.words.forEach(function (w) { r.push({ w: w, day: d.day }); }); });
    return r;
  }
  function distract(correct, cands, n) {
    var seen = {}; seen[correct] = 1; var out = [];
    shuffle(cands).forEach(function (c) { if (out.length < n && c && !seen[c]) { seen[c] = 1; out.push(c); } });
    return out;
  }
  // 단어 듣기 오답: 소리가 비슷하고 품사가 같은 단어의 뜻을 앞세운다(2026-11-24 사용자 지시)
  function soundOf(w, lang) {
    if (lang === "ja") return jaReading(w.w);
    if (lang === "zh") return zhSyl(w.w).join("").normalize("NFD").replace(/[̀-ͯ\d\s]/g, "").toLowerCase();
    return FL.plain(w.say || w.w).split(ACUTE).join("").toLowerCase();
  }
  function soundSim(a, b) {
    function bi(s) { var c = Array.from(s), o = {}; if (c.length < 2) o[s] = 1; for (var i = 0; i < c.length - 1; i++) o[c[i] + c[i + 1]] = 1; return o; }
    var x = bi(a), y = bi(b), n = 0, kx = Object.keys(x), ky = Object.keys(y);
    kx.forEach(function (k) { if (y[k]) n++; });
    var head = Array.from(a)[0] === Array.from(b)[0] ? 0.25 : 0, tail = Array.from(a).pop() === Array.from(b).pop() ? 0.15 : 0;
    return 2 * n / (kx.length + ky.length || 1) + head + tail;
  }
  function listenWrongs(w, lang, pool) {
    function parts(m) { return String(m).split(/[,，·;；\/]\s*/).map(function (s) { return s.trim(); }).filter(Boolean); }
    var mine = parts(w.m), snd = soundOf(w, lang), seen = {};
    var scored = pool.filter(function (x) {
      if (x.w === w || !x.w.m || seen[x.w.m]) return false;
      seen[x.w.m] = 1;
      return !parts(x.w.m).some(function (p) { return mine.indexOf(p) >= 0; });   // 뜻이 겹치면 정답이 둘이 된다
    }).map(function (x) {
      return { m: x.w.m, s: soundSim(snd, soundOf(x.w, lang)) * 6 + ((x.w.pos || "") === (w.pos || "") ? 2 : 0) + (Math.abs(String(x.w.m).length - String(w.m).length) <= 3 ? 0.5 : 0) + Math.random() * 0.6 };
    }).sort(function (a, b) { return b.s - a.s; });
    return shuffle(scored.slice(0, 7)).slice(0, 3).map(function (x) { return x.m; });
  }
  function wordQ(item, lang, type) {
    var L = LBY[lang], w = item.w, pool = allWords(lang);
    var near = pool.filter(function (x) { return x.w !== w && (x.w.pos || "") === (w.pos || ""); });
    var other = pool.filter(function (x) { return x.w !== w; });
    var after = '<div class="qa-word">' + T(w.w, lang, L.helper.modes.length - 1) + spk(w.say || w.w, lang, "F") + (w.pos ? '<span class="w-pos">' + esc(w.pos) + "</span>" : "") + '<div class="qa-mean">' + K(w.m, lang) + "</div>" +
      (w.ex ? '<div class="w-ex"><div class="ex-t">' + T(w.ex, lang, L.helper.modes.length - 1) + spk(w.ex, lang, "M") + '</div><div class="ex-k">' + K(w.exk, lang) + "</div></div>" : "") + "</div>";
    var q = { wk: wkey(item.day, w), lang: lang, after: after, autoSay: { t: w.say || w.w, v: "F" } };
    function mOpts(list) { return distract(w.m, near.map(function (x) { return x.w.m; }), 3).concat(distract(w.m, other.map(function (x) { return x.w.m; }), 3)); }
    if (type === "rev") {
      var cands = distract(FL.plain(w.w), near.map(function (x) { return FL.plain(x.w.w); }).concat(other.map(function (x) { return FL.plain(x.w.w); })), 3);
      q.instr = L.instr.wordRev; q.prompt = '<div class="q-mean">' + K(w.m, lang, 0) + "</div>";
      q.opts = [FL.plain(w.w)].concat(cands).map(function (x) { return T(x, lang, 0); });
    } else if (type === "read") {
      var right, wrongs;
      if (lang === "ja") { right = jaReading(w.w); wrongs = distract(right, jaVariants(right), 3); if (wrongs.length < 3) wrongs = wrongs.concat(distract(right, other.map(function (x) { return jaReading(x.w.w); }), 3 - wrongs.length)); }
      else { var sy = zhSyl(w.w); right = sy.join(" "); wrongs = distract(right, zhVariants(sy), 3); }
      q.instr = L.instr.wordRead; q.prompt = '<div class="q-word">' + T(w.w, lang, 0) + "</div>";
      q.opts = [right].concat(wrongs).map(function (x) { return '<span lang="' + L.tag + '">' + esc(x) + "</span>"; });
      q.autoSay = null; q.sayAfter = { t: w.say || w.w, v: "F" };
    } else if (type === "listen") {
      q.instr = L.instr.listen; q.listen = { t: w.say || w.w, v: "F" };
      q.prompt = '<div class="q-listen">' + spk(w.say || w.w, lang, "F", "big") + "</div>";
      q.opts = [w.m].concat(listenWrongs(w, lang, pool)).map(function (x) { return K(x, lang, 0); });
      q.autoSay = null;
    } else {
      q.instr = L.instr.word; q.prompt = '<div class="q-word">' + T(w.w, lang, 0) + "</div>";
      q.opts = [w.m].concat(distract(w.m, mOpts(), 3)).map(function (x) { return K(x, lang, 0); });
    }
    q.answer = 0; q.ty = type || "mean";
    return q;
  }
  function wordTypes(lang, w) {
    var t = ["mean", "mean", "rev", "listen"];
    if (lang === "ja" && hasRuby(w.w)) t.push("read", "read");
    if (lang === "zh" && /[㐀-鿿]/.test(w.w)) t.push("read");
    return t;
  }
  function makeWordQs(items, lang) {
    return items.map(function (it) { var ts = wordTypes(lang, it.w), q = wordQ(it, lang, ts[Math.floor(Math.random() * ts.length)]); q.key = "w:" + q.wk; return q; });   // 문항별 기록(2026-11-27): 리포트에서 유형(뜻·단어·듣기·읽기)별로 나눠 본다
  }
  function grammarQ(gq, lang, gp, hp) {
    var L = LBY[lang], idx = gq.o.map(function (_, i) { return i; });
    var order = shuffle(idx);
    return {
      lang: lang, instr: L.instr.grammar, prompt: '<div class="q-sent">' + T(gq.q, lang, 0) + "</div>",
      opts: order.map(function (i) { return T(gq.o[i], lang, hp === "auto" ? null : hp || 0); }), answer: order.indexOf(gq.a),
      after: '<div class="qa-expl"><div class="qa-full">' + T(gq.nb ? gq.o[gq.a] : gq.q.replace(/（\s*）|\(\s*\)|＿+|_{2,}/, gq.o[gq.a]), lang, L.helper.modes.length - 1) + "</div>" +
        (gq.k ? '<div class="ex-k">' + K(gq.k, lang) + "</div>" : "") + '<p class="expl">' + K(gq.e, lang) + "</p>" + (gp ? '<p class="gref">문법: ' + K(gp.p, lang) + " — " + K(gp.m, lang) + "</p>" : "") + "</div>"
    };
  }

  // ----- 문제 풀이 틀 -----
  var QZ = null;
  function runQuiz(box, qs, opt) {
    QZ = { qs: qs, i: 0, score: 0, wrong: [], log: [], opt: opt || {}, box: box, answered: false };
    showQ();
  }
  function showQ() {
    var z = QZ; if (!z) return;
    var q = z.qs[z.i];
    if (!q) return finishQuiz();
    SAY = SAY.slice(0); // 유지
    stopAudio();   // 앞 문제의 대화가 다음 문제까지 이어지지 않게
    z.answered = false;
    var h = '<div class="quiz"><div class="q-top"><span class="q-n">' + (z.i + 1) + " / " + z.qs.length + '</span><span class="q-score">맞음 ' + z.score + '</span></div>' +
      '<div class="q-bar"><i style="width:' + Math.round(z.i / z.qs.length * 100) + '%"></i></div>' +
      (q.tag ? '<div class="q-tag">' + esc(q.tag) + "</div>" : "") +
      '<div class="q-instr" lang="' + (q.ko ? "ko" : LBY[q.lang].tag) + '">' + esc(q.instr) + "</div>" + q.prompt + (q.tiles ? '<div class="tiles"></div>' : "") +
      '<ol class="opts">' + q.opts.map(function (o, i) { return '<li><button type="button" class="opt" data-i="' + i + '"><span class="o-n">' + (i + 1) + '</span><span class="o-t">' + o + "</span></button></li>"; }).join("") + "</ol>" +
      '<div class="q-after" hidden></div><div class="q-next" hidden><button type="button" class="btn" id="nextQ">' + (z.i + 1 < z.qs.length ? "다음" : "결과 보기") + " (Enter)</button></div></div>";
    // 선지 섞기(정답 0으로 만든 것만)
    z.box.innerHTML = h;
    var ol = z.box.querySelector(".opts"), lis = Array.from(ol.children);
    if (!q.fixed) {
      var sh = shuffle(lis); sh.forEach(function (li, k) { ol.appendChild(li); li.querySelector(".o-n").textContent = k + 1; });
    }
    z.box.querySelectorAll(".opt").forEach(function (b) { b.onclick = function () { answer(+b.getAttribute("data-i")); }; });
    if (q.tiles) wireTiles(z, q);
    z.box.querySelector("#nextQ").onclick = function () { z.i++; showQ(); };
    // 자동 재생 예약은 이 문제에서만(빨리 넘기면 앞 문제의 예약이 다음 문제 소리를 한 번 더 틀던 문제)
    var qi = z.i;
    if (q.listen) setTimeout(function () { if (QZ !== z || z.i !== qi) return; var b = z.box.querySelector(".q-listen .spk"); if (b) b.click(); }, 250);
    if (!keepScroll) {
      // 같은 지문의 다음 문제는 지문을 다시 내려가지 않게 문제부터 보인다(위로 올리면 지문이 그대로 있다)
      var pv = z.qs[z.i - 1], sameP = q.passage && pv && pv.passage === q.passage;
      (sameP ? z.box.querySelector(".q-sent") : z.box).scrollIntoView({ block: "start" });
    }
  }
  function answer(i) {
    var z = QZ; if (!z || z.answered) return;
    var q = z.qs[z.i]; z.answered = true;
    var ok = i === q.answer;
    if (ok) z.score++; else z.wrong.push(q);
    if (q.key) z.log.push({ k: q.key, ty: q.ty || "", ok: ok ? 1 : 0 });
    z.box.querySelectorAll(".opt").forEach(function (b) {
      var k = +b.getAttribute("data-i"); b.disabled = true;
      if (k === q.answer) b.classList.add("right"); else if (k === i) b.classList.add("bad");
    });
    if (q.wk) {
      var W = wrongOf(q.lang);
      if (!ok) { var old = W[q.wk] || {}, tys = (old.tys || []).concat([q.ty || ""]).slice(-5); W[q.wk] = { n: (old.n || 0) + 1, t: Date.now(), ty: q.ty || "", tys: tys }; }   // 틀린 유형도 남긴다(2026-11-27)
      else if (z.opt.wrongMode && W[q.wk]) { W[q.wk].ok = (W[q.wk].ok || 0) + 1; if (W[q.wk].ok >= 2) delete W[q.wk]; }
      saveWrong();
    }
    var af = z.box.querySelector(".q-after");
    af.innerHTML = '<div class="verdict ' + (ok ? "ok" : "no") + '">' + (ok ? "정답" : "오답") + "</div>" + (q.after || "");
    applyHelper(q.lang, af);
    af.hidden = false; z.box.querySelector(".q-next").hidden = false;
    var s = q.autoSay || q.sayAfter;
    if (s) { stopAudio(); playOne(s.t, q.lang, s.v); }
  }
  document.addEventListener("keydown", function (e) {
    if (!QZ || e.target.tagName === "INPUT" || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!QZ.answered && /^[1-9]$/.test(e.key)) {
      var b = QZ.box.querySelectorAll(".opt")[+e.key - 1]; if (b) { e.preventDefault(); b.click(); }
    } else if (QZ.answered && e.key === "Enter") { e.preventDefault(); QZ.i++; showQ(); }
  });
  function finishQuiz() {
    var z = QZ, n = z.qs.length, pct = n ? Math.round(z.score / n * 100) : 0;
    if (z.opt.onDone) z.opt.onDone(z.score, n, z.log);
    var h = '<div class="result"><div class="r-score"><b>' + z.score + "</b> / " + n + '<span class="r-pct">' + pct + "%</span></div>" + (z.opt.summary ? z.opt.summary(z.log) : "");
    if (z.wrong.length) {
      h += '<h3>틀린 문제</h3><ol class="r-wrong">' + z.wrong.map(function (q) { return "<li>" + '<div class="q-instr small">' + esc(q.instr) + "</div>" + q.prompt.replace(/<button[^>]*data-say[^>]*>[\s\S]*?<\/button>/, "") + '<div class="r-ans">정답: ' + (q.ans || q.opts[q.answer]) + "</div>" + (q.after || "") + "</li>"; }).join("") + "</ol>";
    }
    h += '<div class="row-actions"><button type="button" class="btn" id="again">다시 풀기</button>' + (z.wrong.length ? '<button type="button" class="btn ghost" id="againWrong">틀린 것만 다시</button>' : "") + "</div></div>";
    z.box.innerHTML = h;
    if (z.qs[0]) applyHelper(z.qs[0].lang, z.box);
    var opt = z.opt, wrong = z.wrong, box = z.box;
    box.querySelector("#again").onclick = function () { runQuiz(box, opt.make(), opt); };
    var aw = box.querySelector("#againWrong");
    if (aw) aw.onclick = function () { runQuiz(box, shuffle(wrong.map(function (q) { return q.remake ? q.remake() : q; })), Object.assign({}, opt, { onDone: null, summary: null })); };
    QZ = null;
    box.scrollIntoView({ block: "start" });
  }

  // ----- 단어 테스트 -----
  function paneWTest(pane, d, L) {
    var lang = L.id;
    function make() { return makeWordQs(shuffle(d.words.map(function (w) { return { w: w, day: d.day }; })), lang).map(function (q, i, all) { return q; }); }
    startScreen(pane, "단어 테스트", d.words.length + "문항 · 뜻 고르기, 단어 고르기, 듣고 고르기" + (lang === "ja" ? ", 읽기 고르기" : lang === "zh" ? ", 병음 고르기" : "") + "가 섞여 나옵니다. 읽기 도움은 보이지 않습니다.", prog(lang, d.day).wtest, function () {
      runQuiz(pane, make(), { make: make, onDone: function (s, n, log) { prog(lang, d.day).wtest = { s: s, n: n, t: Date.now(), log: log }; saveProg(); srsAdd(lang, d.words.map(function (w) { return wCard(w).key; })); log.forEach(function (x) { if (!x.ok) srsGrade(lang, "w:" + x.k.replace(/^w:\d+:/, "").toLowerCase(), false); }); } });
    });
  }
  function startScreen(pane, title, desc, last, start) {
    pane.innerHTML = '<div class="start"><h2>' + esc(title) + '</h2><p class="sub">' + esc(desc) + "</p>" +
      (last ? '<p class="last">지난 기록: ' + last.s + " / " + last.n + "</p>" : "") +
      '<button type="button" class="btn" id="startQ">시작</button></div>';
    pane.querySelector("#startQ").onclick = start;
  }

  // ----- 문법 -----
  // 단어 카드의 격 변화(러시아어 명사·인칭대명사). 그날까지 배운 격은 진하게, 아직 안 배운 격은 흐리게
  function declRow(L, word, day) {
    if (!L.decl || !(word in L.decl)) return "";
    var f = L.decl[word];
    if (!f) return '<div class="w-decl"><span class="dc-l">격 변화</span><span class="dc-none">형태가 바뀌지 않습니다</span></div>';
    var learned = {};
    (L.cases || []).forEach(function (c, i) { if (c.learn.some(function (x) { return x.day <= day; })) learned[i] = 1; });
    return '<div class="w-decl"><span class="dc-l">격 변화</span>' + L.cases.map(function (c, i) {
      return '<span class="dc' + (learned[i] ? "" : " later") + '"><small>' + esc(c.n.replace(/격$/, "")) + "</small>" + T(f[i], L.id) + "</span>";
    }).join("") + "</div>";
  }
  // 단어 카드의 동사 활용(러시아어 동사, data/ru/verbs.js). 현재 6꼴 · 과거 4꼴, 그날까지 안 배운 시제는 흐리게
  function verbDay(L, id) { var t = (L.verbbook.tabs || []).filter(function (x) { return x.id === id; })[0]; return t && t.day; }
  function conjRow(L, word, day) {
    if (!L.conj || !L.verbbook || !(word in L.conj)) return "";
    var e = L.conj[word], VB = L.verbbook;
    if (e.ty === "fixed") return '<div class="w-decl"><span class="dc-l">활용</span><span class="dc-none">' + K(e.card, L.id) + "</span></div>";
    var pd = verbDay(L, "pres1"), qd = verbDay(L, "past");
    var P = ["я", "ты", "он", "мы", "вы", "они́"];
    if (!e.pres || !e.past) return "";
    return '<div class="w-decl"><span class="dc-l">현재</span>' + e.pres.map(function (f, i) {
      return '<span class="dc' + (pd && pd <= day ? "" : " later") + '"><small lang="ru">' + esc(P[i]) + "</small>" + T(f, L.id) + "</span>";
    }).join("") + "</div>" +
      '<div class="w-decl"><span class="dc-l">과거</span>' + e.past.map(function (f, i) {
        return '<span class="dc' + (qd && qd <= day ? "" : " later") + '"><small>' + esc(VB.genders[i].slice(0, 1)) + "</small>" + T(f, L.id) + "</span>";
      }).join("") + "</div>";
  }
  // 격 정리표: 6격 전체를 보이되, 그날까지 배운 줄만 채운다(러시아어 Day 2부터)
  function caseBox(L, day) {
    var lang = L.id;
    return '<details class="cases" open><summary>격 정리 — Day ' + day + "까지</summary>" +
      '<p class="hint">러시아어 명사·대명사는 문장 속 역할에 따라 끝이 바뀝니다. 이것을 격이라 하고 모두 6개입니다. 지금까지 배운 것만 채워 두었습니다.' + (L.casebook ? ' <a href="#/' + lang + '/cases">6격 전체 정리 보기</a>' : '') + '</p><ol class="case-l">' +
      L.cases.map(function (c) {
        var got = c.learn.filter(function (x) { return x.day <= day; });
        return '<li class="case' + (got.length ? "" : " later") + '"><div class="case-h"><b>' + esc(c.n) + '</b><span lang="ru">' + T(c.ru, lang) + '</span><span class="case-q" lang="ru">' + T(c.ask, lang) + "</span></div>" +
          '<div class="case-u">' + K(c.use, lang) + "</div>" +
          (got.length ? got.map(function (x) { return '<div class="case-f"><span class="case-d">Day ' + x.day + "</span>" + K(x.t, lang) + '<div class="ex-t">' + T(x.ex, lang) + spk(x.ex, lang, "F") + "</div></div>"; }).join("") : '<div class="case-f muted">아직 배우지 않았습니다.</div>') + "</li>";
      }).join("") + "</ol></details>";
  }
  function paneGrammar(pane, d, L) {
    var lang = L.id, h = L.cases && d.day >= 2 ? caseBox(L, d.day) : "";
    d.grammar.forEach(function (g, gi) {
      h += '<article class="gcard"><header><span class="g-no">' + (gi + 1) + '</span><h2>' + T(g.p, lang) + '</h2></header><div class="g-mean">' + K(g.m, lang) + "</div>" +
        (g.form ? '<div class="g-form"><span class="lbl">접속</span>' + K(g.form, lang) + "</div>" : "") +
        '<div class="g-expl">' + K(g.e, lang) + "</div>" +
        '<ul class="g-ex">' + (g.ex || []).map(function (x) { return '<li><div class="ex-t">' + T(x.t, lang) + spk(x.t, lang, "F") + '</div><div class="ex-k">' + K(x.k, lang) + "</div></li>"; }).join("") + "</ul>" +
        (L.verbbook && L.verbbook.links[d.day + "." + gi] ? '<p class="hint g-more"><a href="#/' + lang + "/verbs/" + L.verbbook.links[d.day + "." + gi] + '">동사 활용 전체 정리 보기</a></p>' : "") +
        ((g.quiz || []).length ? '<div class="g-quiz" data-g="' + gi + '"></div>' : "") + "</article>";
    });
    h += doneBtn(lang, d.day, "grammar");
    pane.innerHTML = h;
    pane.querySelectorAll(".g-quiz").forEach(function (box) {
      var g = d.grammar[+box.getAttribute("data-g")];
      box.innerHTML = '<div class="gq-h">확인 문제</div>' + g.quiz.map(function (gq, qi) {
        var q = grammarQ(gq, lang, null, "auto");
        return '<div class="gq" data-q="' + qi + '"><div class="gq-q">' + T(gq.q, lang) + '</div><div class="gq-o">' + q.opts.map(function (o, i) { return '<button type="button" class="opt sm" data-i="' + i + '" data-ok="' + (i === q.answer ? 1 : 0) + '">' + o + "</button>"; }).join("") + '</div><div class="gq-a" hidden>' + q.after + "</div></div>";
      }).join("");
      box.querySelectorAll(".gq").forEach(function (qd) {
        qd.querySelectorAll(".opt").forEach(function (b) {
          b.onclick = function () {
            qd.querySelectorAll(".opt").forEach(function (x) { x.disabled = true; if (x.getAttribute("data-ok") === "1") x.classList.add("right"); });
            if (b.getAttribute("data-ok") !== "1") b.classList.add("bad");
            qd.querySelector(".gq-a").hidden = false;
          };
        });
      });
    });
    wireDone(pane, lang, d.day);
  }

  // ----- 대화 -----
  // 대화·독해에 나오는, 단어 목록에 없는 낱말(data/gloss.js)
  function glossBox(d, lang) {
    if (!d.gloss) return "";
    return '<details class="gloss"' + (SET.gloss === false ? "" : " open") + '><summary>대화와 독해의 다른 낱말 ' + d.gloss.length + '개</summary><dl>' + d.gloss.map(function (g) { return "<div><dt>" + T(g[0], lang) + "</dt><dd>" + esc(g[1]) + "</dd></div>"; }).join("") + "</dl></details>";
  }
  document.addEventListener("toggle", function (e) { if (e.target.classList && e.target.classList.contains("gloss")) { SET.gloss = e.target.open; saveSet(); } }, true);
  function paneDialogue(pane, d, L) {
    var lang = L.id, dg = d.dialogue, cast = dg.cast, ids = Object.keys(cast);
    var h = '<div class="dlg-hd"><h2>' + T(dg.title, lang) + "</h2>" + (dg.scene ? '<p class="sub">' + K(dg.scene, lang) + "</p>" : "") +
      '<div class="cast">' + ids.map(function (id, i) { var c = cast[id]; return '<span class="who s' + i + '">' + T(c.name, lang) + '<small>' + esc(c.ko || "") + " · " + (c.voice.charAt(0) === "M" ? "남" : "여") + "</small></span>"; }).join("") + "</div></div>";
    h += glossBox(d, lang);
    h += '<div class="toolbar"><button type="button" class="btn sm" id="playAll" data-list=".line" data-all="대화 듣기">' + ICON.play + ' <span class="pa-l">대화 듣기</span></button><button type="button" class="btn sm ghost" id="stopAll" aria-label="멈춤" title="멈춤">' + ICON.stop + ' <span class="st-l">멈춤</span></button>' +
      '<label class="tgl"><input type="checkbox" id="showTr"' + (SET.tr ? " checked" : "") + "> 해석</label></div>" +
      '<p class="hint">말풍선을 누르면 그 줄부터 이어서 듣습니다(다시 누르면 그 줄을 한 번 더). 스피커 단추는 그 줄만 읽습니다.</p>';
    h += '<ol class="dlg' + (SET.tr ? "" : " no-tr") + '">';
    dg.lines.forEach(function (ln, i) {
      var si = ids.indexOf(ln.s), c = cast[ln.s];
      h += '<li class="line s' + si + (si % 2 ? " right" : "") + '" id="ln' + i + '" data-ln="' + i + '"><div class="av s' + si + '" aria-hidden="true" lang="' + L.tag + '">' + esc(initial(c.name)) + '</div>' +
        '<div class="ln-body"><div class="who-n">' + T(c.name, lang) + '</div><div class="bubble" role="button" tabindex="0" title="여기서부터 이어 듣기"><div class="ln-t">' + T(ln.t, lang) + spk(ln.t, lang, c.voice) + '</div><div class="ln-k">' + K(ln.k, lang) + "</div></div></div></li>";
    });
    h += "</ol>";
    if (dg.notes && dg.notes.length) h += '<section class="notes"><h3>표현 정리</h3><dl>' + dg.notes.map(function (n) { return "<dt>" + T(n.t, lang) + "</dt><dd>" + K(n.k, lang) + "</dd>"; }).join("") + "</dl></section>";
    h += doneBtn(lang, d.day, "dialogue");
    pane.innerHTML = h;
    pane.querySelector("#showTr").onchange = function (e) { SET.tr = e.target.checked; saveSet(); holdView(function () { pane.querySelector(".dlg").classList.toggle("no-tr", !SET.tr); }); };
    function items() { return dg.lines.map(function (ln, i) { return { t: ln.t, v: cast[ln.s].voice, el: document.getElementById("ln" + i), who: FL.plain(cast[ln.s].name).split(ACUTE).join("") }; }); }
    function from(i) {
      var el = document.getElementById("ln" + i), j = plIndexOf(el);
      if (j >= 0) plJump(j); else playSeq(items(), lang, i);
    }
    pane.querySelector("#playAll").onclick = function () { playSeq(items(), lang, viewIndex(".line")); };
    pane.querySelector("#stopAll").onclick = stopAudio;
    var list = pane.querySelector(".dlg");
    list.addEventListener("click", function (e) {
      var li = e.target.closest(".line"); if (!li || e.target.closest("[data-say]") || selecting()) return;
      from(+li.getAttribute("data-ln"));
    });
    list.addEventListener("keydown", function (e) {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("bubble")) { e.preventDefault(); e.stopPropagation(); from(+e.target.closest(".line").getAttribute("data-ln")); }
    });
    wireDone(pane, lang, d.day);
  }
  function initial(name) { return Array.from(FL.plain(name).split(ACUTE).join("").trim())[0] || "?"; }

  // ----- 독해 -----
  function paneReading(pane, d, L) {
    var lang = L.id, h = '<div class="q-instr" lang="' + L.tag + '">' + esc(L.instr.reading) + "</div>" + glossBox(d, lang);
    var ORD = [];
    d.reading.forEach(function (r, ri) {
      var paras = r.text.split(/\n\s*\n/);
      // 제목은 보이지 않는다(글의 요지를 스스로 파악하게, 2026-11-24 사용자 지시)
      h += '<article class="passage"><header>' +
        '<button type="button" class="btn sm" data-pall="' + ri + '">' + ICON.play + ' 전체 듣기</button><button type="button" class="btn sm ghost stopA">' + ICON.stop + "</button>" +
        '<span class="count">' + FL.plain(r.text).replace(/\s/g, "").length + (lang === "ru" ? "자" : "자") + " · " + r.qs.length + "문항</span></header>" +
        paras.map(function (p, pi) { return '<p class="para" id="p' + ri + "_" + pi + '">' + T(p, lang) + spk(p, lang, r.voice || "F", "para-spk") + "</p>"; }).join("") + "</article>";
      h += '<ol class="rq">';
      r.qs.forEach(function (q, qi) {
        var ord = shuffle(q.o.map(function (_, i) { return i; })); ORD.push(ord);
        h += '<li class="rqi" data-r="' + ri + '" data-q="' + qi + '"><div class="rq-q">' + T(q.q, lang) + '</div><div class="rq-o">' +
          ord.map(function (oi, k) { return '<label class="ropt"><input type="radio" name="r' + ri + "_" + qi + '" value="' + oi + '"><span class="o-n">' + (k + 1) + '</span><span class="o-t">' + T(q.o[oi], lang) + "</span></label>"; }).join("") +
          '</div><div class="rq-e" hidden></div></li>';
      });
      h += "</ol>";
      if (r.k) h += '<details class="trans full-text" hidden data-tr="' + ri + '"><summary>전문 해석 (' + esc(L.helper.label) + ")</summary><div>" + fullTrans(r, lang) + "</div></details>";
    });
    var last = prog(lang, d.day).reading;
    h += '<div class="row-actions"><button type="button" class="btn" id="grade">채점하기</button>' + (last ? '<span class="last">지난 기록: ' + last.s + " / " + last.n + "</span>" : "") + "</div>";
    pane.innerHTML = h;
    pane.querySelectorAll("[data-pall]").forEach(function (b) {
      b.onclick = function () {
        var ri = +b.getAttribute("data-pall"), r = d.reading[ri];
        playSeq(paraItems(ri), lang);
      };
    });
    function paraItems(ri) { var r = d.reading[ri], ps = r.text.split(/\n\s*\n/); return ps.map(function (p, pi) { return { t: p, v: r.voice || "F", el: document.getElementById("p" + ri + "_" + pi), who: (d.reading.length > 1 ? "지문 " + (ri + 1) : "독해") + " · " + (pi + 1) + "단락" }; }); }
    // 전체 듣기 중에 단락을 누르면 그 단락부터 이어서
    pane.querySelectorAll(".passage .para").forEach(function (el) {
      el.addEventListener("click", function (e) {
        if (!PL || e.target.closest("[data-say]") || selecting()) return;
        var m = el.id.match(/^p(\d+)_(\d+)$/), j = plIndexOf(el);
        if (j >= 0) plJump(j); else playSeq(paraItems(+m[1]), lang, +m[2]);
      });
    });
    pane.querySelectorAll(".stopA").forEach(function (b) { b.onclick = stopAudio; });
    pane.querySelector("#grade").onclick = function () {
      var s = 0, n = 0, oi = 0;
      pane.querySelectorAll(".rqi").forEach(function (li) {
        var r = d.reading[+li.getAttribute("data-r")], q = r.qs[+li.getAttribute("data-q")]; n++;
        var sel = li.querySelector("input:checked"), v = sel ? +sel.value : -1, ok = v === q.a;
        if (ok) s++;
        li.classList.add(ok ? "ok" : "no");
        li.querySelectorAll(".ropt").forEach(function (lab) {
          var x = +lab.querySelector("input").value; lab.querySelector("input").disabled = true;
          if (x === q.a) lab.classList.add("right"); else if (x === v) lab.classList.add("bad");
        });
        var e = '<div class="verdict ' + (ok ? "ok" : "no") + '">' + (ok ? "정답" : (v < 0 ? "답하지 않음" : "오답")) + "</div>";
        if (q.ev) e += '<blockquote class="ev">' + T(q.ev, lang) + "</blockquote>";
        e += '<div class="expl">' + K(q.e, lang) + "</div>";
        if (q.oe) e += '<ul class="oe">' + ORD[oi].map(function (k, j) { return '<li class="' + (k === q.a ? "right" : "") + '"><span class="o-n">' + (j + 1) + "</span><div>" + T(q.o[k], lang) + '<div class="oe-t">' + K(q.oe[k], lang) + "</div></div></li>"; }).join("") + "</ul>";
        var box = li.querySelector(".rq-e"); box.innerHTML = e; box.hidden = false; oi++;
      });
      pane.querySelectorAll(".trans").forEach(function (t) { t.hidden = false; });
      prog(lang, d.day).reading = { s: s, n: n, t: Date.now() }; saveProg();
      var b = pane.querySelector("#grade"); b.textContent = s + " / " + n + " · 다시 풀기"; b.onclick = function () { rerender(); };
    };
  }

  // 대화 한 줄을 듣고 뜻 고르기
  function dialogQ(d, ln, lang) {
    var L = LBY[lang], lines = d.dialogue.lines, c = d.dialogue.cast[ln.s];
    var opts = [ln.k].concat(distract(ln.k, lines.map(function (l) { return l.k; }), 3));
    return { lang: lang, tag: "대화 듣기", instr: L.instr.dialog, listen: { t: ln.t, v: c.voice }, prompt: '<div class="q-listen">' + spk(ln.t, lang, c.voice, "big") + "</div>",
      opts: opts.map(function (x) { return K(x, lang, 0); }), answer: 0, after: '<div class="qa-expl"><div class="qa-full">' + T(ln.t, lang, L.helper.modes.length - 1) + "</div></div>" };
  }
  // 새 문장 듣고 뜻 고르기(정리 테스트·종합 점검 전용 문장: { t, v, o:[정답, 오답…], a, e })
  function listenQ(x, lang) {
    var L = LBY[lang];
    return { lang: lang, tag: "듣기", instr: L.instr.sent || L.instr.dialog, listen: { t: x.t, v: x.v || "F" }, prompt: '<div class="q-listen">' + spk(x.t, lang, x.v || "F", "big") + "</div>",
      opts: x.o.map(function (o) { return K(o, lang, 0); }), answer: x.a || 0,
      after: '<div class="qa-expl"><div class="qa-full">' + T(x.t, lang, L.helper.modes.length - 1) + "</div>" + (x.e ? '<p class="expl">' + K(x.e, lang) + "</p>" : "") + "</div>" };
  }
  // 듣기 이해: 대화를 듣고 내용을 묻는 문제({ lines:[{v,t,k}], q, o, a, e }). 대본은 답한 뒤에 보인다
  var TALK_INSTR = { ja: "会話を聞いて、問いに対する答えとして最もよいものを選びなさい。", zh: "听对话，回答问题。 (대화를 듣고 답하기)", ru: "Послушайте диалог и ответьте на вопрос. (대화를 듣고 답하기)" };
  function talkQ(x, lang) {
    var L = LBY[lang], hp = L.helper.modes.length - 1, ord = shuffle(x.o.map(function (_, i) { return i; }));
    SAY.push({ lines: x.lines, lang: lang });
    return { lang: lang, tag: "듣기 이해", instr: TALK_INSTR[lang], listen: { lines: x.lines }, fixed: true,
      prompt: '<div class="q-listen"><button type="button" class="spk big" data-talk="' + (SAY.length - 1) + '" aria-label="대화 듣기" title="대화 듣기">' + ICON.spk + '</button></div><div class="q-sent">' + T(x.q, lang, 0) + "</div>",
      opts: ord.map(function (k) { return T(x.o[k], lang, 0); }), answer: ord.indexOf(x.a),
      after: '<div class="qa-expl"><div class="talk-t">' + x.lines.map(function (l) { return '<div class="talk-l"><div class="qa-full">' + T(l.t, lang, hp) + '</div><div class="ex-k">' + K(l.k, lang) + "</div></div>"; }).join("") + '</div><p class="expl">' + K(x.e, lang) + "</p></div>" };
  }
  // 전문 해석: 읽기 도움을 모두 단 원문과 해석을 단락마다 나란히(단락 수가 다르면 원문 전체 뒤에 해석).
  // 학습 독해와 테스트 독해가 함께 쓴다(2026-11-24 테스트, 2026-11-27 학습 독해도 — 사용자 지시)
  function fullTrans(rr, lang) {
    var hp = LBY[lang].helper.modes.length - 1, paras = rr.text.split(/\n\s*\n/), ks = rr.k ? rr.k.split(/\n\s*\n/) : [];
    return paras.length === ks.length
      ? paras.map(function (p, i) { return '<p class="para">' + T(p, lang, hp) + '</p><p class="ft-k">' + K(ks[i], lang) + "</p>"; }).join("")
      : paras.map(function (p) { return '<p class="para">' + T(p, lang, hp) + "</p>"; }).join("") + (rr.k ? '<div class="ft-k">' + K(rr.k, lang) + "</div>" : "");
  }
  // 지문 하나의 독해 문항들(지문을 문제마다 함께 보인다, 읽기 도움 없음)
  function passageQs(rr, lang) {
    var L = LBY[lang], hp = L.helper.modes.length - 1, xh = lang === "ja" ? hp : null;   // 일본어 해설은 설정과 상관없이 후리가나
    var pass = '<div class="passage mini">' + rr.text.split(/\n\s*\n/).map(function (p) { return '<p class="para">' + T(p, lang, 0) + "</p>"; }).join("") + "</div>";
    var paras = rr.text.split(/\n\s*\n/), ks = rr.k ? rr.k.split(/\n\s*\n/) : [];
    var full = lang === "ja" ? paras.map(function (p) { return '<p class="para">' + T(p, lang, hp) + "</p>"; }).join("") : "";
    var both = fullTrans(rr, lang);
    return rr.qs.map(function (rq, qi) {
      var ord = shuffle(rq.o.map(function (_, i) { return i; })), lastQ = qi === rr.qs.length - 1;
      var af = '<div class="qa-expl">' + (rq.ev ? '<blockquote class="ev">' + T(rq.ev, lang, hp) + "</blockquote>" : "") + '<div class="expl">' + K(rq.e, lang, xh) + "</div>" +
        (rq.oe ? '<ul class="oe">' + ord.map(function (k, j) { return '<li class="' + (k === rq.a ? "right" : "") + '"><span class="o-n">' + (j + 1) + "</span><div>" + T(rq.o[k], lang, xh) + '<div class="oe-t">' + K(rq.oe[k], lang, xh) + "</div></div></li>"; }).join("") + "</ul>" : "") +
        // 전문: 마지막 문제에서는 펼치고, 앞 문제에서는 접는다(남은 문제의 후리가나가 미리 보이지 않게)
        (lastQ ? '<details class="trans full-text" open><summary>전문 해석 (' + esc(L.helper.label) + ")</summary><div>" + both + "</div></details>"
          : full ? '<details class="trans full-text"><summary>전문 (후리가나)</summary><div>' + full + "</div></details>" : "") + "</div>";
      return { lang: lang, tag: "독해", passage: rr, instr: L.instr.reading, fixed: true, prompt: pass +'<div class="q-sent">' + T(rq.q, lang, 0) + "</div>",
        opts: ord.map(function (k) { return T(rq.o[k], lang, 0); }), answer: ord.indexOf(rq.a), after: af };
    });
  }

  // ----- 정리 테스트 -----
  function paneReview(pane, d, L) {
    var lang = L.id;
    function make() {
      var today = d.words.map(function (w) { return { w: w, day: d.day }; });
      var before = allWords(lang, d.day - 1);
      var nb = Math.min(before.length, 3), nt = 10 - nb;
      var ws = pick(today, nt).concat(pick(before, nb));
      var qs = makeWordQs(ws, lang).map(function (q) { q.tag = "단어"; return q; });
      var rv = d.review || {};
      if (rv.grammar) rv.grammar.forEach(function (gq) { var q = grammarQ(gq, lang, d.grammar[gq.g]); q.tag = "문법"; q.fixed = true; q.key = "g:" + d.day + "." + gq.g; q.ty = "grammar"; qs.push(q); });
      else d.grammar.forEach(function (g) { (g.quiz || []).forEach(function (gq) { var q = grammarQ(gq, lang, g); q.tag = "문법"; q.fixed = true; qs.push(q); }); });
      if (rv.talk) rv.talk.forEach(function (x, i) { var q = talkQ(x, lang); q.key = "t:" + i; q.ty = "talk"; qs.push(q); });
      if (rv.listen) rv.listen.forEach(function (x, i) { var q = listenQ(x, lang); q.key = "l:" + i; q.ty = "listen-s"; qs.push(q); });
      else pick(d.dialogue.lines.filter(function (l) { return FL.plain(l.t).length > 3; }), 2).forEach(function (ln) { qs.push(dialogQ(d, ln, lang)); });
      qs = shuffle(qs);
      // 독해: 학습용과 다른 지문. 지문을 문제마다 함께 보인다
      if (d.review && d.review.reading) qs = qs.concat(passageQs(d.review.reading, lang).map(function (q, i) { q.key = "r:" + i; q.ty = "reading"; return q; }));
      return qs;
    }
    var rv0 = d.review || {}, nG = rv0.grammar ? rv0.grammar.length : d.grammar.reduce(function (s, g) { return s + (g.quiz || []).length; }, 0), nL = (rv0.listen ? rv0.listen.length : 2) + (rv0.talk ? rv0.talk.length : 0);
    var nR = d.review && d.review.reading ? d.review.reading.qs.length : 0;
    startScreen(pane, "정리 테스트", "단어 10문항(오늘 단어와 지난 날 단어에서 무작위), 문법 " + nG + "문항, 듣기 " + nL + "문항" + (nR ? ", 독해 " + nR + "문항" : "") + ". 문법·듣기·독해는 학습 화면에 나오지 않은 새 문장입니다. 읽기 도움은 보이지 않습니다.", prog(lang, d.day).review, function () {
      runQuiz(pane, make(), { make: make, onDone: function (s, n, log) { prog(lang, d.day).review = { s: s, n: n, t: Date.now(), log: log }; saveProg(); } });
    });
  }

  // ----- 종합 점검 (5일마다) -----
  // 단어(Day마다 고르게 무작위) + 문법(새 문항, 문법 항목마다 하나) + 대화 듣기 3 + 새 지문 독해.
  // 문항마다 맞고 틀림(log)을 남긴다: PROG["<lang>-c<no>"] = { s, n, t, log, first: 첫 응시 }. 다음 5일 난이도는 이 기록으로 정한다(_tools/report.mjs).
  function checksOf(lang) { return (window.FL_CHECKS || []).filter(function (c) { return c.lang === lang; }).sort(function (a, b) { return a.no - b.no; }); }
  function checkRec(lang, no) { return PROG[lang + "-c" + no] || null; }
  // ----- 발음 연습 (중국어·러시아어, data/<lang>/sound.js, 2026-11-27 사용자 지시) -----
  // 듣고 따라 하기(▶ / 느리게 3번), 듣고 구별하기 퀴즈, 배운 단어 묶음(중국어 성조 조합·러시아어 강세 위치), 유튜브 참고 영상. 녹음·피드백은 없다.
  function soundPack(lang) { return (window.FL_SOUNDS || []).filter(function (x) { return x.lang === lang; })[0] || null; }
  var RU_VOW = "аеёиоуыэюяАЕЁИОУЫЭЮЯ";
  function repBtn(t, lang) { SAY.push({ t: t, v: "F", lang: lang }); return '<button type="button" class="snd-rep" data-rep="' + (SAY.length - 1) + '" title="0.7배 속도로 세 번">느리게 3번</button>'; }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-rep]"); if (!b) return;
    var s = SAY[+b.getAttribute("data-rep")]; if (!s) return;
    stopAudio(); var my = ++seqId; markPlaying(b);
    (function next(i) {
      if (my !== seqId) return;
      if (i >= 3) { markPlaying(null); return; }
      playOne(s.t, s.lang, s.v, 0.7).then(function () { if (my === seqId) setTimeout(function () { next(i + 1); }, 700); });
    })(0);
  });
  // 영상: 페이지 안에서 재생(youtube-nocookie 임베드). 처음엔 미리보기 그림만 두고 누르면 iframe을 넣는다. 챕터 단추는 그 시각부터.
  function fmtSec(s) { s = Math.max(0, s | 0); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (x < 10 ? "0" : "") + x; }
  function ytSrc(id, sec) { return "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) + "?start=" + (sec | 0) + "&autoplay=1&rel=0&playsinline=1&modestbranding=1"; }
  function videoBlock(S, list, tab) {
    if (!list || !list.length) return "";
    return '<div class="yt-area" id="yt-' + tab + '"><div class="yt-player" hidden></div><ul class="yt-list">' + list.map(function (v) {
      var m = S.videos[v.id] || { t: v.id, ch: "" };
      return '<li><button type="button" class="yt-thumb" data-yt="' + esc(v.id) + '" data-sec="' + ((v.marks[0] && v.marks[0][0]) || 0) + '" aria-label="재생: ' + esc(m.t) + '"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + encodeURIComponent(v.id) + '/mqdefault.jpg"><span class="yt-play" aria-hidden="true">' + ICON.play + "</span></button>" +
        '<div class="yt-meta"><div class="yt-t">' + esc(m.t) + '</div><div class="yt-ch">' + esc(m.ch) + (m.lang === "en" ? " · 영어" : " · 한국어") + "</div>" +
        (v.marks.length ? '<div class="yt-marks">' + v.marks.map(function (k) { return '<button type="button" data-yt="' + esc(v.id) + '" data-sec="' + k[0] + '">' + esc(k[1]) + " <span>" + fmtSec(k[0]) + "</span></button>"; }).join("") + "</div>" : '<div class="yt-ch">처음부터 재생</div>') +
        "</div></li>";
    }).join("") + "</ul></div>";
  }
  function playVideo(area, id, sec) {
    stopAudio();
    var pl = area.querySelector(".yt-player");
    pl.hidden = false;
    pl.innerHTML = '<iframe src="' + ytSrc(id, sec) + '" title="YouTube 영상" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><button type="button" class="yt-close">영상 닫기</button>';
    pl.querySelector(".yt-close").onclick = function () { pl.innerHTML = ""; pl.hidden = true; };
    pl.scrollIntoView({ block: "center" });
  }
  function toneHead(t) {
    var pts = t.pts.map(function (q) { return (6 + q[0] * 36) + "," + (4 + (5 - q[1]) * 7); }).join(" ");
    var grid = [1, 2, 3, 4, 5].map(function (l) { var y = 4 + (5 - l) * 7; return '<line x1="3" x2="45" y1="' + y + '" y2="' + y + '" class="tg"/>'; }).join("");
    return '<svg viewBox="0 0 48 40" width="48" height="40" aria-hidden="true">' + grid + '<polyline points="' + pts + '" class="tl-line"/></svg>';
  }
  function zhTone(p) {
    if (/[āēīōūǖ]/.test(p)) return 1; if (/[áéíóúǘ]/.test(p)) return 2; if (/[ǎěǐǒǔǚ]/.test(p)) return 3; if (/[àèìòùǜ]/.test(p)) return 4; return 0;
  }
  function toneName(n) { return n ? n + "성" : "경성"; }
  function ruStressIdx(w) {   // 강세 모음이 몇 번째 모음인지(0부터), 모음 수
    var t = String(w), vi = -1, n = 0, at = -1;   // FL.plain은 강세 표시를 지우므로 쓰지 않는다
    for (var i = 0; i < t.length; i++) {
      if (RU_VOW.indexOf(t[i]) >= 0) { if (t[i + 1] === ACUTE || t[i] === "ё" || t[i] === "Ё") at = n; n++; }
    }
    vi = at; return { i: vi, n: n };
  }
  function ruVariant(w, k) {   // k번째 모음에 강세 표시를 둔 꼴(굵게)
    var t = FL.plain(w).split(ACUTE).join(""), n = 0, out = "";
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (RU_VOW.indexOf(c) >= 0) { out += n === k ? "<b>" + esc(c) + ACUTE + "</b>" : esc(c); n++; } else out += esc(c);
    }
    return out;
  }
  function drillData(lang) {
    var ws = []; days(lang).forEach(function (d) { d.words.forEach(function (w) { ws.push({ w: w, day: d.day }); }); });
    var groups = {}, order = [];
    function put(key, label, it) { if (!groups[key]) { groups[key] = { label: label, items: [] }; order.push(key); } groups[key].items.push(it); }
    if (lang === "zh") {
      ws.forEach(function (x) {
        var t = FL.plain(x.w.w); if (!/^[㐀-鿿]{2}$/.test(t)) return;
        var py = FL.zhPinyin(t), a = zhTone(py[0].p), b = zhTone(py[1].p); if (!a) return;
        put(a + "+" + b, toneName(a) + " + " + toneName(b), { w: x.w, day: x.day, py: py.map(function (q) { return q.p; }).join(" "), key: a + "+" + b });
      });
      order.sort(function (p, q) { var A = p.split("+").map(Number), B = q.split("+").map(Number); return A[0] - B[0] || ((A[1] || 5) - (B[1] || 5)); });
    } else {
      ws.forEach(function (x) {
        var t = FL.plain(x.w.w); if (/\s/.test(t)) return;
        var s = ruStressIdx(x.w.w); if (s.n < 2 || s.i < 0) return;
        put(String(s.i), ["첫째", "둘째", "셋째", "넷째", "다섯째"][s.i] + " 음절에 강세", { w: x.w, day: x.day, si: s.i, nv: s.n, hasYo: /[ёЁ]/.test(t) });
      });
      order.sort();
    }
    return { groups: groups, order: order, all: order.reduce(function (a, k) { return a.concat(groups[k].items); }, []) };
  }
  // 발음 화면의 클릭은 한 곳에서 받는다(화면을 다시 그릴 때마다 리스너가 쌓이지 않게). SNDCTX는 지금 그린 발음 화면의 칸·묶음.
  var SNDCTX = null;
  document.addEventListener("click", function (e) { if (SNDCTX && e.target.closest && e.target.closest(".sound")) SNDCTX.handle(e); });
  // 발음 화면: 위 탭(한 번에 한 주제) → 요점(한국어 + English) → 차트(누르면 소리 + 아래 설명) → 영상(페이지 안 재생) → 퀴즈
  function viewSound(lang) {
    var L = LBY[lang], S = soundPack(lang), hp = L.helper.modes.length - 1;
    var h = '<nav class="crumb"><a href="#/">처음</a> / <a href="#/' + lang + '">' + esc(L.ko) + "</a> / <span>발음 연습</span></nav>";
    if (!S) { $app.innerHTML = h + '<p class="empty">이 언어의 발음 연습은 아직 없습니다.</p>'; return; }
    var DR = drillData(lang), CELLS = [], QUIZ = {}, tabs = S.tabs.concat([S.drill]);
    var cur = load("fl_sndtab_" + lang, tabs[0].id); if (!tabs.some(function (t) { return t.id === cur; })) cur = tabs[0].id;
    function cell(c, inner, cls) { CELLS.push(c); return '<button type="button" class="sc' + (cls ? " " + cls : "") + '" data-cell="' + (CELLS.length - 1) + '">' + inner + "</button>"; }
    function word(t) { return lang === "ru" ? T(t, lang) : '<span lang="zh-CN">' + esc(t) + "</span>"; }
    function keyList(tab) {
      return '<ul class="snd-key">' + tab.key.map(function (k) { return '<li><div class="ko">' + K(k.ko, lang) + "</div>" + (k.en ? '<div class="en" lang="en">' + esc(k.en) + "</div>" : "") + "</li>"; }).join("") + "</ul>";
    }
    function chart(tab) {
      var c = tab.chart; if (!c) return "";
      if (c.type === "tone") {
        var t = '<div class="tone-wrap"><table class="tone-t"><thead><tr><th></th>' + c.tones.map(function (x) {
          return "<th>" + cell(Object.assign({ kind: "tone" }, x), toneHead(x) + '<span class="tn">' + esc(x.name) + " " + esc(x.sym) + "</span>", "th") + "</th>";
        }).join("") + "</tr></thead><tbody>" + c.rows.map(function (r) {
          return '<tr><th class="rb">' + esc(r.b) + "</th>" + r.cells.map(function (x, i) {
            return "<td>" + cell(Object.assign({ kind: "char", tone: c.tones[i] }, x), '<span class="sc-t" lang="zh-CN">' + esc(x.t) + '</span><span class="sc-py">' + esc(x.py) + "</span>") + "</td>";
          }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>";
        if (c.neutral) t += '<div class="neutral-row">' + cell(Object.assign({ kind: "tone", sym: "", t: c.neutral.cells[0].t, py: c.neutral.cells[0].py }, c.neutral), '<span class="tn">' + esc(c.neutral.name) + "</span>", "nh") +
          c.neutral.cells.map(function (x) { return cell(Object.assign({ kind: "char", tone: c.neutral }, x), '<span class="sc-t" lang="zh-CN">' + esc(x.t) + '</span><span class="sc-py">' + esc(x.py) + "</span>"); }).join("") + "</div>";
        return t;
      }
      if (c.type === "grid") return c.groups.map(function (g) {
        return '<div class="sg">' + (c.groups.length > 1 ? '<div class="sg-h">' + esc(g.g) + "</div>" : "") + '<div class="sg-cells">' + g.cells.map(function (x) {
          return cell(Object.assign({ kind: "sound" }, x), '<span class="sc-sym" lang="' + L.tag + '">' + esc(x.sym) + '</span><span class="sc-ex" lang="' + L.tag + '">' + esc(FL.plain(x.t)) + (x.py ? " " + esc(x.py) : "") + "</span>");
        }).join("") + "</div></div>";
      }).join("");
      if (c.type === "table") return '<table class="snd-tab"><thead><tr>' + c.head.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>" + c.rows.map(function (r) {
        return '<tr><td class="tw">' + word(r.t) + (r.w ? '<div class="sub">' + esc(r.w) + "</div>" : "") + '</td><td class="ts">' + esc(r.s) + '</td><td class="tk">' + esc(r.k || "") + '</td><td class="tb">' + spk(r.t, lang, "F") + repBtn(r.t, lang) + "</td></tr>";
      }).join("") + "</tbody></table>";
      if (c.type === "pairs") return '<table class="snd-tab pairs"><tbody>' + c.rows.map(function (r) {
        SAY.push({ seq: [r.a.t, r.b.t, r.a.t, r.b.t], lang: lang });
        return "<tr>" + [r.a, r.b].map(function (x) { return '<td class="pw">' + word(x.t) + '<span class="pk">' + esc(x.k) + "</span>" + spk(x.t, lang, "F") + "</td>"; }).join("") +
          '<td class="tb"><button type="button" class="snd-rep" data-alt="' + (SAY.length - 1) + '">번갈아 듣기</button></td></tr>';
      }).join("") + "</tbody></table>";
      return "";
    }
    function drillChart() {
      if (!DR.all.length) return '<p class="empty">아직 묶을 단어가 없습니다.</p>';
      if (lang === "zh") {
        var cols = [1, 2, 3, 4, 0];
        return '<div class="tone-wrap"><table class="drill-m"><thead><tr><th>앞 \\ 뒤</th>' + cols.map(function (b) { return "<th>" + toneName(b) + "</th>"; }).join("") + "</tr></thead><tbody>" +
          [1, 2, 3, 4].map(function (a) {
            return "<tr><th>" + toneName(a) + "</th>" + cols.map(function (b) {
              var g = DR.groups[a + "+" + b];
              return "<td>" + (g ? cell({ kind: "drill", key: a + "+" + b }, '<span class="dn">' + g.items.length + "</span>") : "") + "</td>";
            }).join("") + "</tr>";
          }).join("") + "</tbody></table></div>";
      }
      return '<div class="sg-cells drill-r">' + DR.order.map(function (k) { var g = DR.groups[k]; return cell({ kind: "drill", key: k }, '<span class="sc-sym">' + esc(g.label.replace(" 음절에 강세", "")) + '</span><span class="sc-ex">음절에 강세 · ' + g.items.length + "개</span>"); }).join("") + "</div>";
    }
    function detail(c) {
      var vbtn = c.v ? '<button type="button" class="snd-rep" data-yt="' + esc(c.v[0]) + '" data-sec="' + c.v[1] + '">영상에서 보기 ' + fmtSec(c.v[1]) + "</button>" : "";
      if (c.kind === "drill") {
        var g = DR.groups[c.key];
        return '<div class="sd-head"><b>' + esc(g.label) + '</b><span class="n">' + g.items.length + '개</span><button type="button" class="btn sm ghost" data-drill="' + esc(c.key) + '">' + ICON.play + ' 이어 듣기</button></div><ul class="drill-w">' +
          g.items.map(function (it, wi) {
            return '<li id="dw' + wi + '"><span class="dw-t">' + (lang === "ru" ? T(it.w.w, lang) : '<span lang="zh-CN">' + esc(FL.plain(it.w.w)) + "</span>") + "</span>" + (it.py ? '<span class="sc-py">' + esc(it.py) + "</span>" : "") + '<span class="dw-k">' + K(it.w.m, lang, 0) + '</span><span class="snd-day">D' + it.day + "</span>" + spk(it.w.say || it.w.w, lang, "F") + "</li>";
          }).join("") + "</ul>";
      }
      var tone = c.kind === "char" ? c.tone : null;
      var big = c.kind === "tone" ? toneHead(c.pts ? c : { pts: [[0, 3], [1, 3]] }) + '<span class="sd-sym">' + esc(c.name) + " " + esc(c.sym || "") + "</span>" + (c.ipa ? '<span class="sd-ipa">음높이 ' + esc(c.ipa) + "</span>" : "")
        : c.kind === "char" ? '<span class="sd-sym" lang="zh-CN">' + esc(c.t) + '</span><span class="sd-py">' + esc(c.py) + '</span><span class="sd-ipa">' + esc(c.k || "") + " · " + esc(tone.name) + "</span>"
        : '<span class="sd-sym" lang="' + L.tag + '">' + esc(c.sym) + '</span>' + (c.ipa ? '<span class="sd-ipa">[' + esc(c.ipa) + "]</span>" : "");
      var ko = (tone || c).ko, en = (tone || c).en, vv = c.v || (tone && tone.v);
      if (!c.v && vv) vbtn = '<button type="button" class="snd-rep" data-yt="' + esc(vv[0]) + '" data-sec="' + vv[1] + '">영상에서 보기 ' + fmtSec(vv[1]) + "</button>";
      var ex = c.kind === "char" ? "" : '<div class="sd-ex"><span class="sd-w">' + word(c.t) + "</span>" + (c.py && lang === "zh" ? '<span class="sc-py">' + esc(c.py) + "</span>" : "") + (c.k ? '<span class="dw-k">' + esc(c.k) + "</span>" : "") + "</div>";
      return '<div class="sd-head">' + big + "</div>" + ex +
        '<dl class="sd-tips"><dt>한국어</dt><dd>' + K(ko || "", lang) + '</dd><dt>English</dt><dd lang="en">' + esc(en || "") + "</dd></dl>" +
        '<div class="sd-btns">' + spk(c.t, lang, "F") + repBtn(c.t, lang) + vbtn + "</div>";
    }
    h += '<article class="sound"><h1>' + esc(S.title) + '</h1><p class="sub">' + esc(S.sub) + "</p>" +
      '<nav class="snd-tabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" data-tab="' + t.id + '"' + (t.id === cur ? ' aria-selected="true"' : "") + ">" + esc(t.label) + "</button>"; }).join("") + "</nav>";
    tabs.forEach(function (tab) {
      var isDrill = tab === S.drill;
      h += '<section class="snd-pane" data-pane="' + tab.id + '"' + (tab.id === cur ? "" : " hidden") + ">" + keyList(tab) +
        (isDrill ? drillChart() : chart(tab)) + (tab.note ? '<p class="snd-note">' + K(tab.note, lang) + "</p>" : "") +
        '<div class="snd-detail" data-detail="' + tab.id + '"><p class="hint">' + (isDrill ? "칸을 누르면 그 묶음의 단어가 여기에 나옵니다." : tab.chart && /tone|grid/.test(tab.chart.type) ? "칸을 누르면 소리가 나고, 여기에 설명이 나옵니다." : "▶로 듣고, '느리게 3번'으로 따라 하십시오.") + "</p></div>";
      if (tab.quiz) { QUIZ[tab.id] = tab.quiz; h += '<div class="snd-quiz" data-q="' + tab.id + '"></div>'; }
      if (isDrill && DR.all.length >= 4) { QUIZ.drill = { h: lang === "zh" ? "단어 듣고 성조 조합 고르기" : "단어 듣고 강세 위치 고르기", drill: true, n: 10 }; h += '<div class="snd-quiz" data-q="drill"></div>'; }
      h += videoBlock(S, tab.videos, tab.id) + "</section>";
    });
    h += "</article>";
    $app.innerHTML = h;
    applyHelper(lang, $app);

    function resetQuizzes() { QZ = null; $app.querySelectorAll(".snd-quiz").forEach(idle); }
    $app.querySelectorAll("[data-tab]").forEach(function (b) {
      b.onclick = function () {
        cur = b.getAttribute("data-tab"); save("fl_sndtab_" + lang, cur); stopAudio(); resetQuizzes();
        $app.querySelectorAll("[data-tab]").forEach(function (x) { if (x === b) x.setAttribute("aria-selected", "true"); else x.removeAttribute("aria-selected"); });
        $app.querySelectorAll(".snd-pane").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== cur; });
        $app.querySelectorAll(".yt-player").forEach(function (p) { p.innerHTML = ""; p.hidden = true; });
        var bar = $app.querySelector(".snd-tabs"); if (bar.getBoundingClientRect().top < 0 || window.scrollY > bar.offsetTop) window.scrollTo(0, Math.max(0, bar.offsetTop - stickBottom()));
      };
    });
    SNDCTX = { handle: function (e) {
      var c = e.target.closest("[data-cell]");
      if (c) {
        var d = CELLS[+c.getAttribute("data-cell")], pane = c.closest(".snd-pane"), box = pane.querySelector(".snd-detail");
        pane.querySelectorAll(".sc.on").forEach(function (x) { x.classList.remove("on"); }); c.classList.add("on");
        box.innerHTML = detail(d); applyHelper(lang, box);
        if (d.kind !== "drill") { stopAudio(); var my = ++seqId; markPlaying(c); playOne(d.t, lang, "F").then(function () { if (my === seqId) markPlaying(null); }); }
        var r = box.getBoundingClientRect(); if (r.top > innerHeight - 80) box.scrollIntoView({ block: "nearest" });
        return;
      }
      var y = e.target.closest("[data-yt]");
      if (y) { var area = y.closest(".snd-pane").querySelector(".yt-area"); if (area) playVideo(area, y.getAttribute("data-yt"), +y.getAttribute("data-sec")); return; }
      var a = e.target.closest("[data-alt]");
      if (a) {
        var s = SAY[+a.getAttribute("data-alt")]; stopAudio(); var my2 = ++seqId; markPlaying(a);
        (function next(i) { if (my2 !== seqId) return; if (i >= s.seq.length) { markPlaying(null); return; } playOne(s.seq[i], lang, "F").then(function () { if (my2 === seqId) setTimeout(function () { next(i + 1); }, 450); }); })(0);
        return;
      }
      var dr = e.target.closest("[data-drill]");
      if (dr) {
        var g = DR.groups[dr.getAttribute("data-drill")], list = dr.closest(".snd-detail");
        playSeq(g.items.map(function (it, wi) { return { t: it.w.say || it.w.w, v: "F", el: list.querySelector("#dw" + wi), who: g.label + " · " + FL.plain(it.w.w).split(ACUTE).join("") }; }), lang);
      }
    } };
    function makeQs(id) {
      var qz = QUIZ[id];
      if (qz.drill) {
        var pool = shuffle(DR.all.filter(function (it) { return lang === "zh" || !it.hasYo; })).slice(0, qz.n);
        var labels = DR.order.map(function (k) { return DR.groups[k].label; });
        return pool.map(function (it) {
          var opts, after;
          if (lang === "zh") {
            var right = DR.groups[it.key].label;
            opts = [right].concat(shuffle(labels.filter(function (x) { return x !== right; })).slice(0, 3)).map(esc);
            after = '<div class="qa-expl"><div class="qa-full">' + T(it.w.w, lang, hp) + '</div><p class="expl">' + esc(it.py) + " · " + esc(right) + " · " + K(it.w.m, lang) + "</p></div>";
          } else {
            var others = []; for (var k = 0; k < it.nv; k++) if (k !== it.si) others.push(k);
            opts = [ruVariant(it.w.w, it.si)].concat(shuffle(others).slice(0, 3).map(function (k) { return ruVariant(it.w.w, k); }));
            after = '<div class="qa-expl"><div class="qa-full">' + T(it.w.w, lang, hp) + '</div><p class="expl">' + K(it.w.m, lang) + "</p></div>";
          }
          return { lang: lang, tag: qz.h, instr: "소리를 듣고 알맞은 것을 고르십시오.", listen: { t: it.w.say || it.w.w, v: "F" }, prompt: '<div class="q-listen">' + spk(it.w.say || it.w.w, lang, "F", "big") + "</div>", opts: opts, answer: 0, after: after };
        });
      }
      return shuffle(qz.sets.slice()).slice(0, qz.n).map(function (st) {
        var shown = lang === "ru" ? T(st.t, lang, hp) : esc(st.t) + " " + esc(st.py || st.o[0]);
        return { lang: lang, tag: qz.h, instr: "소리를 듣고 알맞은 것을 고르십시오.", listen: { t: st.t, v: "F" }, prompt: '<div class="q-listen">' + spk(st.t, lang, "F", "big") + "</div>",
          opts: qz.fixed ? qz.o.map(esc) : st.o.map(function (o) { return lang === "ru" ? esc(o).replace(/(.)́/, "<b>$1́</b>") : esc(o); }),
          answer: qz.fixed ? st.a : 0, fixed: !!qz.fixed, after: '<div class="qa-expl"><div class="qa-full">' + shown + "</div></div>" };
      });
    }
    function idle(box) {
      var qz = QUIZ[box.getAttribute("data-q")], n = qz.drill ? Math.min(qz.n, DR.all.length) : Math.min(qz.n, qz.sets.length);
      box.innerHTML = '<div class="snd-qstart"><b>' + esc(qz.h) + '</b><span class="n">' + n + '문항</span><button type="button" class="btn sm">퀴즈 시작</button></div>';
      box.querySelector("button").onclick = function () {
        $app.querySelectorAll(".snd-quiz").forEach(function (o) { if (o !== box) idle(o); });   // 퀴즈는 한 번에 하나
        var id = box.getAttribute("data-q");
        // 문제 틀(runQuiz)은 매 문제 칸을 새로 그리므로, 닫기 단추는 그 칸 바깥에 둔다
        box.innerHTML = '<button type="button" class="btn sm ghost snd-close">퀴즈 닫기</button><div class="snd-qarea"></div>';
        box.querySelector(".snd-close").onclick = function () { QZ = null; stopAudio(); idle(box); };
        runQuiz(box.querySelector(".snd-qarea"), makeQs(id), { make: function () { return makeQs(id); } });
      };
    }
    $app.querySelectorAll(".snd-quiz").forEach(idle);
  }

  // ----- 러시아어 격 변화 정리 (#/ru/cases, data/ru/cases.js, 2026-11-27 사용자 지시) -----
  // 탭: 한눈에 · 6격 · 내 단어 · 연습. 어미는 굵게. 예문은 듣기. 배운 Day는 cases(learn)를 따른다.
  function ruBare(s) { return String(s).split(ACUTE).join("").toLowerCase(); }
  function endMark(base, form) {   // 기본꼴과 같은 앞부분 뒤를 굵게(전치사·괄호는 그대로)
    var m = String(form).match(/^((?:о|об|обо|в|на|у|к|с)\s)?([^\s(]+)(.*)$/);
    if (!m) return esc(form);
    var pre = m[1] || "", w = m[2], rest = m[3] || "", b = ruBare(base), toks = [], i, n = 0;
    for (i = 0; i < w.length; i++) { if (w[i] === ACUTE && toks.length) toks[toks.length - 1] += ACUTE; else toks.push(w[i]); }
    while (n < toks.length && n < b.length && ruBare(toks[n]) === b[n]) n++;
    if (n >= toks.length) return esc(pre + w + rest);
    return esc(pre) + esc(toks.slice(0, n).join("")) + "<b>" + esc(toks.slice(n).join("")) + "</b>" + esc(rest);
  }
  function caseLearnDay(L, i) { var d = (L.cases[i].learn || []).map(function (x) { return x.day; }); return d.length ? Math.min.apply(null, d) : null; }
  function viewCases(lang) {
    var L = LBY[lang], C = L.casebook, hp = L.helper.modes.length - 1;
    var h = '<nav class="crumb"><a href="#/">처음</a> / <a href="#/' + lang + '">' + esc(L.ko) + "</a> / <span>격 변화</span></nav>";
    if (!C) { $app.innerHTML = h + '<p class="empty">이 언어에는 격 변화 정리가 없습니다.</p>'; return; }
    var tabs = [{ id: "all", label: "한눈에" }].concat(C.cases.map(function (c) { return { id: c.id, label: c.n }; }), [{ id: "mine", label: "내 단어" }, { id: "drill", label: "연습" }]);
    var cur = load("fl_casetab_" + lang, "all"); if (!tabs.some(function (t) { return t.id === cur; })) cur = "all";
    function learned(i) { var d = caseLearnDay(L, i); return d ? '<span class="cs-day">Day ' + d + "에서 배움</span>" : '<span class="cs-day later">아직 안 배움</span>'; }
    function keyList(key) { return keyListHtml(key, lang); }
    function paneAll() {
      var t = '<p class="sub">' + esc(C.sub) + "</p>" +
        '<table class="cs-t cs-over"><thead><tr><th>격</th><th>묻는 말</th><th>쓰임</th><th>책상(남)</th><th>엄마(여)</th></tr></thead><tbody>' +
        C.cases.map(function (c, i) {
          return '<tr data-goto-tab="' + c.id + '"><td><b>' + esc(c.n) + '</b><div class="cs-sub">' + esc(c.en) + "</div>" + learned(i) + '</td><td lang="ru">' + esc(c.ask) + "</td><td>" + esc(c.short) + '</td><td lang="ru">' + endMark("стол", c.nouns[0][0]) + '</td><td lang="ru">' + endMark("ма́ма", c.nouns[5][0]) + "</td></tr>";
        }).join("") + "</tbody></table>";
      t += keyList([
        { ko: "г к х ж ш ч щ 뒤에는 ы 대신 и를 씁니다(кни́ги, ру́чки).", en: "Spelling rule: и, not ы, after г к х ж ш ч щ." },
        { ko: "ж ш ч щ ц 뒤의 강세 없는 о는 е로 씁니다(ме́сяцем, хоро́шей).", en: "Unstressed о after ж ш ч щ ц is written е." },
        { ko: "사람·동물(살아 있는 것)인 남성 단수와 모든 복수는 대격이 생격과 같습니다.", en: "Animate masculine singular and all animate plurals: accusative = genitive." }
      ]);
      return t;
    }
    function paneCase(c, i) {
      var t = '<div class="cs-head"><span class="cs-name">' + esc(c.n) + '</span><span lang="ru">' + esc(c.ru) + '</span><span class="cs-sub">' + esc(c.en) + ' · <span lang="ru">' + esc(c.ask) + "</span></span>" + learned(i) + "</div>" + keyList(c.key);
      t += "<h3>명사</h3>" + '<table class="cs-t"><thead><tr><th></th><th>주격(사전형)</th><th>단수</th><th>복수</th></tr></thead><tbody>' +
        C.nounTypes.map(function (nt, j) {
          var nomPl = C.cases[0].nouns[j][1];
          return '<tr><td class="cs-g">' + esc(nt.g) + '</td><td lang="ru">' + esc(nt.w) + ' <span class="cs-sub">' + esc(nt.k) + '</span></td><td lang="ru">' + endMark(nt.w, c.nouns[j][0]) + '</td><td lang="ru">' + endMark(i === 0 ? nt.w : nomPl, c.nouns[j][1]) + "</td></tr>";
        }).join("") + "</tbody></table>";
      if (c.id === "acc") t += '<p class="snd-note">사람·동물 남성은 생격과 같은 꼴: брат → <b lang="ru">бра́та</b>, студе́нт → <b lang="ru">студе́нта</b>. 엄마(ма́ма)의 복수 대격 мам도 생격과 같습니다.</p>';
      t += "<h3>인칭대명사</h3>" + '<table class="cs-t cs-pron"><tbody><tr>' + C.pronouns.map(function (p) { return '<th lang="ru">' + esc(p) + "</th>"; }).join("") + "</tr><tr>" + c.pron.map(function (p) { return '<td lang="ru">' + esc(p) + "</td>"; }).join("") + "</tr></tbody></table>";
      t += "<h3>형용사·소유대명사</h3>" + '<table class="cs-t"><thead><tr><th></th>' + C.adj.head.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        '<tr><td class="cs-g" lang="ru">' + esc(C.adj.base) + "</td>" + c.adj.map(function (x) { return '<td lang="ru">' + esc(x) + "</td>"; }).join("") + "</tr>" +
        '<tr><td class="cs-g" lang="ru">' + esc(C.poss.base) + "</td>" + c.poss.map(function (x) { return '<td lang="ru">' + esc(x) + "</td>"; }).join("") + "</tr></tbody></table>";
      if (c.preps.length) t += "<h3>함께 쓰는 전치사</h3>" + '<dl class="cs-preps">' + c.preps.map(function (p) { return '<div><dt lang="ru">' + esc(p[0]) + "</dt><dd>" + esc(p[1]) + "</dd></div>"; }).join("") + "</dl>";
      t += "<h3>예문</h3>" + '<ul class="cs-ex">' + c.ex.map(function (x) { return '<li><div class="ex-t">' + T(x.t, lang) + spk(x.t, lang, "F") + repBtn(x.t, lang) + '</div><div class="ex-k">' + esc(x.k) + "</div></li>"; }).join("") + "</ul>";
      return t;
    }
    function mineWords() {
      var out = [];
      days(lang).forEach(function (d) { d.words.forEach(function (w) { var f = L.decl && L.decl[w.w]; if (f) out.push({ w: w, day: d.day, f: f }); }); });
      return out;
    }
    function paneMine() {
      var ws = mineWords();
      if (!ws.length) return '<p class="empty">아직 격 변화가 있는 단어를 배우지 않았습니다.</p>';
      return '<p class="sub">Day에서 배운 명사·인칭대명사의 단수 변화입니다. 열 머리의 격 가운데 아직 안 배운 것은 흐리게 보입니다.</p><div class="tone-wrap"><table class="cs-t cs-mine"><thead><tr><th>단어</th>' +
        C.cases.map(function (c, i) { return "<th" + (caseLearnDay(L, i) ? "" : ' class="later"') + ">" + esc(c.n) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        ws.map(function (x) {
          return '<tr><td><span lang="ru">' + esc(FL.plain(x.w.w)) + "</span>" + spk(x.w.say || x.w.w, lang, "F") + '<div class="cs-sub">' + esc(x.w.m) + " · D" + x.day + "</div></td>" +
            (x.f ? x.f.map(function (v, i) { return '<td lang="ru"' + (caseLearnDay(L, i) ? "" : ' class="later"') + ">" + (i ? endMark(x.w.w, v) : esc(v)) + "</td>"; }).join("") : '<td colspan="6" class="cs-sub">형태가 바뀌지 않습니다</td>') + "</tr>";
        }).join("") + "</tbody></table></div>";
    }
    function drillQs() {
      var ws = mineWords().filter(function (x) { return x.f && !/[()]/.test(x.f.join("")) && C.pronouns.indexOf(x.w.w) < 0; });
      var qs = [];
      function strip(f) { return String(f).replace(/^(о|об|обо|в|на)\s/, ""); }
      for (var tries = 0; qs.length < 10 && tries < 200; tries++) {
        var tpl = C.drills[Math.floor(Math.random() * C.drills.length)];
        var pool = ws.filter(function (x) { return tpl.who === "any" || (tpl.who === "person" ? C.persons : C.places).indexOf(x.w.w) >= 0; });
        if (!pool.length) continue;
        var x = pool[Math.floor(Math.random() * pool.length)];
        var forms = x.f.map(strip), right = forms[tpl.c], pre = "";
        if (tpl.withPrep) pre = tpl.about ? (/^[аоуэиАОУЭИ]/.test(right) ? "об " : "о ") : (x.f[5].match(/^(в|на)\s/) || ["", ""])[0];
        var opts = [right];
        shuffle(forms.slice()).forEach(function (f) { if (opts.length < 4 && opts.indexOf(f) < 0) opts.push(f); });
        if (opts.length < 2) continue;
        var sent = tpl.q.replace("___", pre + right), cs = C.cases[tpl.c];
        qs.push({ lang: lang, tag: "격 변화", instr: "빈칸에 알맞은 꼴을 고르십시오. (" + tpl.k + ")", fixed: false,
          prompt: '<div class="q-sent" lang="ru">' + esc(tpl.q.replace("___", pre + "（　）")) + '</div><div class="cs-sub">' + esc(FL.plain(x.w.w)) + " · " + esc(x.w.m) + "</div>",
          opts: opts.map(function (o) { return '<span lang="ru">' + esc(pre + o) + "</span>"; }), answer: 0,
          after: '<div class="qa-expl"><div class="qa-full">' + T(sent, lang, hp) + '</div><p class="expl">' + esc(cs.n) + " (" + esc(cs.short) + ") — " + esc(tpl.k) + "</p></div>" });
      }
      return qs;
    }
    h += '<article class="sound casepage"><h1>' + esc(C.title) + "</h1>" +
      '<nav class="snd-tabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" data-ctab="' + t.id + '"' + (t.id === cur ? ' aria-selected="true"' : "") + ">" + esc(t.label) + "</button>"; }).join("") + "</nav>";
    tabs.forEach(function (t) {
      var body = t.id === "all" ? paneAll() : t.id === "mine" ? paneMine() : t.id === "drill" ? '<p class="sub">배운 단어로 빈칸 문제를 만듭니다. 문장마다 어느 격이 필요한지 생각하며 고르십시오.</p><div class="cs-quiz"></div>' : paneCase(C.cases.filter(function (c) { return c.id === t.id; })[0], C.cases.findIndex(function (c) { return c.id === t.id; }));
      h += '<section class="snd-pane" data-pane="' + t.id + '"' + (t.id === cur ? "" : " hidden") + ">" + body + "</section>";
    });
    h += "</article>";
    $app.innerHTML = h;
    applyHelper(lang, $app);
    function startDrill() {
      var box = $app.querySelector(".cs-quiz");
      box.innerHTML = '<div class="snd-qstart"><b>격 변화 빈칸 고르기</b><span class="n">10문항</span><button type="button" class="btn sm">시작</button></div>';
      box.querySelector("button").onclick = function () { runQuiz(box, drillQs(), { make: drillQs }); };
    }
    function show(id) {
      cur = id; save("fl_casetab_" + lang, id); stopAudio(); QZ = null;
      $app.querySelectorAll("[data-ctab]").forEach(function (x) { if (x.getAttribute("data-ctab") === id) x.setAttribute("aria-selected", "true"); else x.removeAttribute("aria-selected"); });
      $app.querySelectorAll(".snd-pane").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== id; });
      if (id === "drill") startDrill();
      var bar = $app.querySelector(".snd-tabs"); if (window.scrollY > bar.offsetTop) window.scrollTo(0, Math.max(0, bar.offsetTop - stickBottom()));
    }
    $app.querySelectorAll("[data-ctab]").forEach(function (b) { b.onclick = function () { show(b.getAttribute("data-ctab")); }; });
    $app.querySelectorAll("[data-goto-tab]").forEach(function (r) { r.onclick = function () { show(r.getAttribute("data-goto-tab")); }; });
    if (cur === "drill") startDrill();
  }

  // ----- 러시아어 동사 활용 정리 (#/ru/verbs(/탭), data/ru/verbs.js, 2026-11-27 사용자 지시: '격 변화처럼 동사 활용도, 페이지는 따로') -----
  // 탭: 한눈에 · 현재 1식 · 현재 2식 · 불규칙 · 과거 · 미래·상 · 명령형 · 내 동사 · 연습. 칸을 누르면 대명사를 붙여 읽는다(FL.conjSays).
  // 동사 줄(tr[data-vk])을 누르면 그 아래에 모든 꼴 카드가 펼쳐진다. 배운 Day는 verbbook.tabs의 day를 따른다.
  function keyListHtml(key, lang) { return '<ul class="snd-key">' + key.map(function (k) { return '<li><div class="ko">' + K(k.ko, lang) + '</div><div class="en" lang="en">' + esc(k.en) + "</div></li>"; }).join("") + "</ul>"; }
  function sayAt(text, lang) { SAY.push({ t: text, v: "F", lang: lang }); return ' data-say="' + (SAY.length - 1) + '"'; }
  function viewVerbs(lang, want) {
    var L = LBY[lang], VB = L.verbbook, CJ = L.conj, hp = L.helper.modes.length - 1;
    var h = '<nav class="crumb"><a href="#/">처음</a> / <a href="#/' + lang + '">' + esc(L.ko) + "</a> / <span>동사 활용</span></nav>";
    if (!VB) { $app.innerHTML = h + '<p class="empty">이 언어에는 동사 활용 정리가 없습니다.</p>'; return; }
    var tabs = [{ id: "all", label: "한눈에" }].concat(VB.tabs.map(function (t) { return { id: t.id, label: t.label }; }), [{ id: "mine", label: "내 동사" }, { id: "drill", label: "연습" }]);
    function okTab(id) { return tabs.some(function (t) { return t.id === id; }); }
    var cur = okTab(want) ? want : load("fl_verbtab_" + lang, "all"); if (!okTab(cur)) cur = "all";
    save("fl_verbtab_" + lang, cur);
    var maxDay = Math.max.apply(null, [0].concat(days(lang).map(function (d) { return d.day; })));
    var TAB = {}; VB.tabs.forEach(function (t) { TAB[t.id] = t; });
    function on(id) { var d = TAB[id] && TAB[id].day; return !!(d && d <= maxDay); }
    // 배운 동사: Day 단어 가운데 conj에 있는 것(처음 나온 Day와 그날의 뜻)
    var MINE = [], SEEN = {};
    days(lang).forEach(function (d) { d.words.forEach(function (w) { if (CJ[w.w] && !SEEN[w.w]) { SEEN[w.w] = { day: d.day, m: w.m }; MINE.push(w.w); } }); });
    function meanOf(k) { return CJ[k].k || (SEEN[k] && SEEN[k].m) || ""; }
    // 표에 쓰는 짧은 뜻: 직접 적은 k는 괄호를 살리고((걸어서) 가다), Day 단어 뜻은 괄호 설명을 뗀다
    function shortMean(k) { return CJ[k].k ? CJ[k].k.split(",")[0].trim() : String(meanOf(k)).replace(/\s*\(.*?\)\s*/g, " ").split(/[,·/]/)[0].trim(); }
    function learned(day, note) { return day && day <= maxDay ? '<span class="cs-day">Day ' + day + "에서 배움" + (note ? " · " + esc(note) : "") + "</span>" : '<span class="cs-day later">아직 안 배움</span>'; }
    var LATER = ' <span class="cs-day later">아직 안 배움</span>';
    // 어미를 굵게 칠할 기준(어간): 과거·1식·불규칙은 원형에서 -ть(-ти·-чь)를 떼고, 2식 현재·명령은 -ить·-еть·-ать까지 뗀다(говор-и́шь)
    function vstem(e, kind) { var w = ruBare(e.w); return kind !== "past" && e.ty === "2" ? w.replace(/[иеа]ть$/, "") : w.replace(/(ть|ти|чь)$/, ""); }
    // 칸 하나: 누르면 읽는다. bare면 대명사 표시 없이(표의 줄 머리가 대신한다)
    function vcell(e, kind, i, bare, cls) {
      var s = FL.conjSays(e)[kind], f = e[kind][i], say = s && s[i];
      var lab = kind === "past" ? VB.genders[i] : kind === "imp" ? ["ты", "вы"][i] : VB.persons[i];
      return '<button type="button" class="vc' + (bare ? " flat" : "") + (cls ? " " + cls : "") + '"' + (say ? sayAt(say, lang) : ' disabled title="현재형과 강세만 달라 소리를 달지 않았습니다"') + ">" +
        (bare ? "" : "<small" + (kind === "past" ? "" : ' lang="ru"') + ">" + esc(lab) + "</small>") + '<span lang="ru">' + endMark(vstem(e, kind), f) + "</span></button>";
    }
    function wbtn(text) { return '<button type="button" class="vc flat"' + sayAt(text, lang) + '><span lang="ru">' + esc(text) + "</span></button>"; }
    function verbCard(k) {
      var e = CJ[k], mine = SEEN[k], t = '<div class="vb-card">';
      t += '<div class="vb-head"><span class="vb-w" lang="ru">' + T(e.w, lang) + "</span>" + spk(e.w, lang, "F") + '<span class="vb-m">' + K(meanOf(k), lang) + '</span><span class="vb-ty">' + esc(VB.tyName[e.ty]) + "</span>" + (mine ? '<span class="cs-sub">Day ' + mine.day + "</span>" : "") + "</div>";
      if (e.ty === "fixed") t += '<p class="vb-note">' + K(e.note, lang) + "</p>";
      if (e.pres) t += '<div class="vb-h">현재' + (on("pres1") ? "" : LATER) + ' <button type="button" class="snd-rep" data-vall=".vb-now">이어 듣기</button></div><div class="vb-pres vb-now">' + e.pres.map(function (f, i) { return vcell(e, "pres", i); }).join("") + "</div>";
      if (e.fut) t += '<div class="vb-h">미래' + (on("fut") ? "" : LATER) + ' <button type="button" class="snd-rep" data-vall=".vb-fut">이어 듣기</button></div><div class="vb-pres vb-fut">' + e.fut.map(function (f, i) { return vcell(e, "fut", i); }).join("") + "</div>";
      if (e.past) t += '<div class="vb-h">과거' + (on("past") ? "" : LATER) + '</div><div class="vb-past">' + e.past.map(function (f, i) { return vcell(e, "past", i); }).join("") + "</div>";
      if (e.ty !== "fixed") {
        var later = on("imp") ? "" : "later";
        t += '<div class="vb-h">명령형' + (later ? LATER : "") + "</div>" +
          (e.imp ? '<div class="vb-imp">' + e.imp.map(function (f, i) { return vcell(e, "imp", i, false, later); }).join("") + "</div>" : '<p class="cs-sub vb-none">거의 쓰지 않습니다</p>');
        if (e.pf) t += '<div class="vb-h">완료상 짝' + (on("fut") ? "" : LATER) + '</div><div class="vb-pf' + (on("fut") ? "" : " later") + '">' + wbtn(e.pf) + "</div>";
        if (e.note) t += '<p class="vb-note">' + K(e.note, lang) + "</p>";
      }
      return t + "</div>";
    }
    // 동사 목록 표(원형 · я · ты · они́). 줄을 누르면 카드가 펼쳐진다
    function verbTable(rows) {
      return '<div class="tone-wrap"><table class="cs-t vb-t"><thead><tr><th>원형</th><th lang="ru">я</th><th lang="ru">ты</th><th lang="ru">они́</th></tr></thead><tbody>' +
        rows.map(function (r) {
          if (r.grp) return '<tr class="vb-grp"><td colspan="4">' + esc(r.grp) + "</td></tr>";
          var e = CJ[r], mine = SEEN[r];
          var head = '<td><span lang="ru">' + esc(e.w) + '</span><div class="cs-sub">' + esc(shortMean(r)) + (mine ? " · D" + mine.day : "") + "</div></td>";
          var body = e.pres ? [0, 1, 5].map(function (i) { return '<td lang="ru">' + endMark(vstem(e, "pres"), e.pres[i]) + "</td>"; }).join("")
            : '<td colspan="3" class="cs-sub">' + (e.ty === "fixed" ? "인칭에 따라 바뀌지 않습니다" : "현재형은 보통 생략 · 미래 бу́ду, бу́дешь…") + "</td>";
          return '<tr data-vk="' + esc(r) + '">' + head + body + "</tr>";
        }).join("") + "</tbody></table></div>";
    }
    function endTable(tab) {
      var past = tab.ends === "past", n = past ? 4 : 6, E = VB.ends[tab.ends], kind = past ? "past" : "pres";
      var t = '<div class="tone-wrap"><table class="cs-t vb-end"><thead><tr><th></th><th>어미</th>' + tab.verbs.map(function (k) { return '<th><span lang="ru">' + esc(CJ[k].w) + '</span><div class="cs-sub">' + esc(shortMean(k)) + "</div></th>"; }).join("") + "</tr></thead><tbody>";
      for (var i = 0; i < n; i++) t += '<tr><td class="cs-g"' + (past ? "" : ' lang="ru"') + ">" + esc(past ? VB.genders[i] : VB.persons[i]) + '</td><td class="vb-e" lang="ru">' + esc(E[i]) + "</td>" + tab.verbs.map(function (k) { return "<td>" + vcell(CJ[k], kind, i, true) + "</td>"; }).join("") + "</tr>";
      return t + "</tbody></table></div>";
    }
    function exList(ex) { return "<h3>예문</h3>" + '<ul class="cs-ex">' + ex.map(function (x) { return '<li><div class="ex-t">' + T(x.t, lang) + spk(x.t, lang, "F") + repBtn(x.t, lang) + '</div><div class="ex-k">' + esc(x.k) + "</div></li>"; }).join("") + "</ul>"; }
    function head(tab) { return '<div class="cs-head"><span class="cs-name">' + esc(tab.n) + '</span><span class="cs-sub">' + esc(tab.en) + "</span>" + learned(tab.day, tab.dayNote) + "</div>"; }
    function paneAll() {
      var t = '<p class="sub">' + esc(VB.sub) + "</p>" +
        '<table class="cs-t vb-over"><thead><tr><th>꼴</th><th>무엇에 맞추나</th><th lang="ru">чита́ть</th></tr></thead><tbody>' +
        VB.over.map(function (o) { return '<tr data-goto-tab="' + o.tab + '"><td><b>' + esc(o.n) + "</b>" + learned(o.day) + "</td><td>" + K(o.by, lang) + '</td><td lang="ru">' + esc(o.ex) + "</td></tr>"; }).join("") + "</tbody></table>" +
        keyListHtml(VB.key, lang);
      var a = CJ["чита́ть"], b = CJ["говори́ть"];
      t += "<h3>1식과 2식 나란히</h3>" + '<div class="tone-wrap"><table class="cs-t vb-end"><thead><tr><th></th><th>1식 <span lang="ru">' + esc(a.w) + '</span></th><th>2식 <span lang="ru">' + esc(b.w) + "</span></th></tr></thead><tbody>" +
        VB.persons.map(function (p, i) { return '<tr><td class="cs-g" lang="ru">' + esc(p) + "</td><td>" + vcell(a, "pres", i, true) + "</td><td>" + vcell(b, "pres", i, true) + "</td></tr>"; }).join("") + "</tbody></table></div>";
      return t;
    }
    function paneTab(tab) {
      var t = head(tab) + keyListHtml(tab.key, lang);
      if (tab.ends) t += "<h3>" + (tab.ends === "past" ? "성·수별 어미" : "인칭별 어미") + "</h3>" + endTable(tab);
      if (tab.list) t += '<h3>자주 쓰는 불규칙 동사</h3><p class="snd-note">줄을 누르면 현재·과거·명령형이 모두 펼쳐집니다.</p>' + verbTable(tab.list);
      if (tab.id === "fut") {
        var bu = CJ["быть"];
        t += '<h3>бу́ду (быть의 미래)</h3><div class="vb-pres vb-fut">' + bu.fut.map(function (f, i) { return vcell(bu, "fut", i); }).join("") + "</div>";
        t += '<h3>불완료상 · 완료상 짝</h3><div class="tone-wrap"><table class="cs-t vb-pairs"><thead><tr><th>불완료상 (과정·반복)</th><th>완료상 (한 번·결과)</th><th>뜻</th></tr></thead><tbody>' +
          tab.pairs.map(function (k) { var e = CJ[k]; return "<tr><td>" + wbtn(e.w) + "</td><td>" + wbtn(e.pf) + '</td><td class="cs-sub">' + esc(shortMean(k)) + "</td></tr>"; }).join("") + "</tbody></table></div>";
      }
      if (tab.imps) t += '<h3>만드는 법</h3><div class="tone-wrap"><table class="cs-t vb-end"><thead><tr><th>원형</th><th lang="ru">они́</th><th lang="ru">ты</th><th lang="ru">вы</th></tr></thead><tbody>' +
        tab.imps.map(function (k) { var e = CJ[k]; return "<tr><td>" + wbtn(e.w) + '<div class="cs-sub">' + esc(shortMean(k)) + "</div></td><td>" + vcell(e, "pres", 5, true) + "</td><td>" + vcell(e, "imp", 0, true) + "</td><td>" + vcell(e, "imp", 1, true) + "</td></tr>"; }).join("") + "</tbody></table></div>";
      if (tab.note) t += '<p class="snd-note">' + K(tab.note, lang) + "</p>";
      return t + exList(tab.ex);
    }
    function paneMine() {
      if (!MINE.length) return '<p class="empty">아직 동사를 배우지 않았습니다.</p>';
      var rows = [];
      [["1", "1식 (-ешь · -ют)"], ["2", "2식 (-ишь · -ят)"], ["irr", "불규칙"], ["fixed", "바뀌지 않음"]].forEach(function (g) {
        var ks = MINE.filter(function (k) { return CJ[k].ty === g[0]; });
        if (ks.length) rows = rows.concat([{ grp: g[1] + " · " + ks.length + "개" }], ks);
      });
      return '<p class="sub">Day에서 배운 동사 ' + MINE.length + "개입니다. 줄을 누르면 현재·과거·명령형이 모두 펼쳐집니다.</p>" + verbTable(rows);
    }
    // 연습: 배운 동사로 빈칸 10문항(현재: 주어 → 인칭 꼴 / 과거: 주어의 성·수 → -л·-ла·-ли). 배운 시제만 낸다
    function capFirst(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
    function drillQs() {
      var vs = MINE.filter(function (k) { return CJ[k].s && CJ[k].pres && CJ[k].past; });
      var kinds = (on("pres1") ? ["pres", "pres", "pres"] : []).concat(on("past") ? ["past", "past"] : []);
      var qs = [], used = {};
      if (!vs.length || !kinds.length) return qs;
      for (var tries = 0; qs.length < 10 && tries < 300; tries++) {
        var k = vs[Math.floor(Math.random() * vs.length)], e = CJ[k], kind = kinds[Math.floor(Math.random() * kinds.length)];
        var sb = kind === "pres" ? VB.presSubj[Math.floor(Math.random() * VB.presSubj.length)] : VB.pastSubj[Math.floor(Math.random() * VB.pastSubj.length)];
        var id = k + kind + sb.t; if (used[id]) continue;
        var tpl = kind === "pres" ? e.s : (e.sp || "Вчера́ " + e.s), right, opts, expl;
        if (kind === "pres") {
          right = e.pres[sb.p];
          opts = [right]; shuffle(e.pres).forEach(function (f) { if (opts.length < 4 && opts.indexOf(f) < 0) opts.push(f); });
          expl = "주어 " + sb.t + " → " + VB.persons[sb.p] + " 꼴. " + (e.ty === "irr" ? "불규칙 동사(я " + e.pres[0] + ", ты " + e.pres[1] + ", они́ " + e.pres[5] + ")" : VB.tyName[e.ty] + " 어미 " + VB.ends[e.ty][sb.p]);
        } else {
          right = e.past[sb.g];
          opts = [right, e.pres[sb.g === 3 ? 5 : 2]]; shuffle(e.past).forEach(function (f) { if (opts.length < 4 && opts.indexOf(f) < 0) opts.push(f); });
          var cue = /Ра́ньше/.test(tpl) ? "ра́ньше(전에)" : "вчера́(어제)";
          expl = cue + " → 과거. 주어 " + sb.t + "(" + sb.k + ") → " + VB.ends.past[sb.g] + ": " + right;
        }
        if (opts.length < 3) continue;
        used[id] = 1;
        var fill = (function (tp, st) { return function (v) { var x = tp.replace("{S}", st).replace("{V}", v); return /^\{S\}/.test(tp) ? capFirst(x) : x; }; })(tpl, sb.t);
        qs.push({ lang: lang, tag: kind === "pres" ? "현재형" : "과거형", instr: "빈칸에 알맞은 꼴을 고르십시오.", fixed: false,
          prompt: '<div class="q-sent" lang="ru">' + esc(fill("（　）")) + '</div><div class="cs-sub">' + esc(e.w) + " · " + esc(shortMean(k)) + "</div>",
          opts: opts.map(function (o) { return '<span lang="ru">' + esc(o) + "</span>"; }), answer: 0,
          after: '<div class="qa-expl"><div class="qa-full">' + T(fill(right), lang, hp) + '</div><p class="expl">' + esc(expl) + "</p></div>" });
      }
      return qs;
    }
    h += '<article class="sound casepage verbpage"><h1>' + esc(VB.title) + "</h1>" +
      '<nav class="snd-tabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" data-vtab="' + t.id + '"' + (t.id === cur ? ' aria-selected="true"' : "") + ">" + esc(t.label) + "</button>"; }).join("") + "</nav>";
    tabs.forEach(function (t) {
      var body = t.id === "all" ? paneAll() : t.id === "mine" ? paneMine() : t.id === "drill" ? '<p class="sub">배운 동사로 빈칸 문제를 만듭니다. 주어가 누구인지, 언제 일인지 보고 고르십시오.</p><div class="cs-quiz"></div>' : paneTab(TAB[t.id]);
      h += '<section class="snd-pane" data-pane="' + t.id + '"' + (t.id === cur ? "" : " hidden") + ">" + body + "</section>";
    });
    h += "</article>";
    $app.innerHTML = h;
    applyHelper(lang, $app);
    var page = $app.querySelector(".verbpage");
    function startDrill() {
      var box = page.querySelector(".cs-quiz");
      box.innerHTML = '<div class="snd-qstart"><b>동사 활용 빈칸 고르기</b><span class="n">10문항</span><button type="button" class="btn sm">시작</button></div>';
      box.querySelector("button").onclick = function () { runQuiz(box, drillQs(), { make: drillQs }); };
    }
    function show(id) {
      cur = id; save("fl_verbtab_" + lang, id); stopAudio(); QZ = null;
      page.querySelectorAll("[data-vtab]").forEach(function (x) { if (x.getAttribute("data-vtab") === id) x.setAttribute("aria-selected", "true"); else x.removeAttribute("aria-selected"); });
      page.querySelectorAll(".snd-pane").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== id; });
      if (id === "drill") startDrill();
      var bar = page.querySelector(".snd-tabs"); if (window.scrollY > bar.offsetTop) window.scrollTo(0, Math.max(0, bar.offsetTop - stickBottom()));
    }
    page.onclick = function (e) {
      var tb = e.target.closest("[data-vtab]"); if (tb) { show(tb.getAttribute("data-vtab")); return; }
      var gt = e.target.closest("[data-goto-tab]"); if (gt) { show(gt.getAttribute("data-goto-tab")); return; }
      var all = e.target.closest("[data-vall]");
      if (all) {   // 카드의 현재(미래) 6꼴을 차례로 읽는다
        var btns = Array.prototype.slice.call(all.closest(".vb-card").querySelectorAll(all.getAttribute("data-vall") + " [data-say]"));
        stopAudio(); var my = ++seqId;
        (function next(i) {
          if (my !== seqId) return;
          if (i >= btns.length) { markPlaying(null); return; }
          var s = SAY[+btns[i].getAttribute("data-say")]; markPlaying(btns[i]);
          playOne(s.t, lang, "F").then(function () { if (my === seqId) setTimeout(function () { next(i + 1); }, 280); });
        })(0);
        return;
      }
      var tr = e.target.closest("tr[data-vk]");
      if (tr && !e.target.closest("[data-say]")) {
        var tb2 = tr.parentNode, open = tb2.querySelector(".vb-open"), was = tr.classList.contains("on");
        if (open) open.parentNode.removeChild(open);
        tb2.querySelectorAll("tr.on").forEach(function (x) { x.classList.remove("on"); });
        if (was) return;
        tr.classList.add("on");
        var row = document.createElement("tr"); row.className = "vb-open";
        row.innerHTML = '<td colspan="4">' + verbCard(tr.getAttribute("data-vk")) + "</td>";
        tr.parentNode.insertBefore(row, tr.nextSibling);
        applyHelper(lang, row);
        var r = row.getBoundingClientRect(); if (r.bottom > innerHeight) row.scrollIntoView({ block: "nearest" });
      }
    };
    if (cur === "drill") startDrill();
  }

  // ----- 기초 과정 (중국어·러시아어, data/<lang>/basic.js, 2026-12-23) -----
  // 교재처럼 한 과를 차례로: 소리·글자 → 단어 → 문형 → 말하기 → 대화 → 확인. 주소 #/<lang>/b/<과>/<단계>
  // 기록: PROG["<lang>-b<과>"] = { <단계>: {t}, quiz: {s,n,t,log}, done: {t} }, 복습 카드: PROG["<lang>-srs"][열쇠] = { b: 단계, d: 볼 날(일 번호), t }
  function courseOf(lang) { var c = (window.FL_COURSES || []).filter(function (x) { return x.lang === lang; })[0]; return c ? FL.course(c) : null; }
  function bRec(lang, no) { return PROG[lang + "-b" + no] || {}; }
  function bDone(lang, no) { return !!bRec(lang, no).done; }
  function bMark(lang, no, k) { var r = prog(lang, "b" + no); if (!r[k]) { r[k] = { t: Date.now() }; saveProg(); } }
  function bNext(lang) { var c = courseOf(lang); return c ? c.lessons.filter(function (l) { return !bDone(lang, l.no); })[0] || null : null; }
  var BSTEP = { sound: "소리", words: "단어", pattern: "문형", say: "말하기", talk: "대화", quiz: "확인" };
  function bSteps(l) { return Object.keys(BSTEP).filter(function (k) { return k !== "sound" || l.snd || l.letters; }); }
  function bStepName(l, k) { return k === "sound" && l.letters ? "글자" : k === "say" && l.read ? "읽기" : BSTEP[k]; }

  // 간격 복습: 맞히면 1 → 3 → 7 → 14 → 30 → 60일 뒤, 못 하면 다음 날로 돌아온다
  var SRS_IV = [1, 3, 7, 14, 30, 60], SRS_MAX = 20;
  function dayNo() { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); }
  function srsKey(ty, t) { return ty + ":" + FL.plain(t).toLowerCase(); }
  function srsAdd(lang, keys, b) {
    var S = prog(lang, "srs"), n = 0;
    keys.forEach(function (k) { if (!S[k]) { S[k] = { b: b || 0, d: dayNo() + SRS_IV[b || 0], t: Date.now() }; n++; } });
    if (n) saveProg();
  }
  function srsGrade(lang, k, ok) {
    var S = prog(lang, "srs"), c = S[k]; if (!c) return;
    var b = ok ? Math.min(c.b + 1, SRS_IV.length - 1) : 0;
    S[k] = { b: b, d: dayNo() + SRS_IV[b], t: Date.now() }; saveProg();
  }
  function wFront(w) { return w.m + (w.n ? " (" + w.n + ")" : ""); }
  function wCard(w) { return { key: srsKey("w", w.w), t: w.w, say: w.say, k: wFront(w) }; }
  function sCard(x) { return { key: srsKey("s", x.t), t: x.t, k: x.k }; }
  function srsDue(lang) {
    var c = courseOf(lang), S = PROG[lang + "-srs"]; if (!S) return [];
    var today = dayNo(), r = [], seen = {};
    function take(x) { if (S[x.key] && S[x.key].d <= today && !seen[x.key]) { seen[x.key] = 1; x.d = S[x.key].d; r.push(x); } }
    if (c) c.lessons.forEach(function (l) { l.w.map(wCard).concat(l.read ? [] : l.say.map(sCard)).forEach(take); });
    days(lang).forEach(function (d) { d.words.map(wCard).forEach(take); });   // 회화 과정 단어는 단어 테스트를 마치면 들어온다
    return r.sort(function (a, b) { return a.d - b.d; });
  }

  // 카드 넘기기: 앞면을 보고 소리 내어 말한 뒤 답을 확인하고 스스로 매긴다. 못 한 카드는 끝에 다시 나온다
  var CARD = null;
  function runCards(box, lang, cards, opt) {
    CARD = { box: box, lang: lang, q: cards.slice(), n: cards.length, ok: 0, miss: {}, opt: opt || {}, open: false };
    showCard();
  }
  function showCard() {
    var z = CARD, c = z.q[0]; stopAudio();
    if (!c) { CARD = null; z.opt.onDone(Object.keys(z.miss).length); return; }
    z.open = false;
    z.box.innerHTML = '<div class="card"><div class="q-top"><span>남은 카드 ' + z.q.length + '</span></div><div class="cd-front">' + (z.opt.read ? T(c.t, z.lang, 0) : esc(c.k)) + '</div><div class="cd-back" hidden></div>' +
      '<div class="cd-act"><button type="button" class="btn" data-cd="open">답 보기</button></div></div>';
  }
  function cardAct(a) {
    var z = CARD; if (!z) return; var c = z.q[0];
    if (a === "open") {
      if (z.open) return; z.open = true;
      var bk = z.box.querySelector(".cd-back");
      bk.innerHTML = '<div class="cd-t">' + T(c.t, z.lang, LBY[z.lang].helper.modes.length - 1) + spk(c.say || c.t, z.lang, "F") + "</div>" + (z.opt.read ? '<div class="ex-k">' + esc(c.k) + "</div>" : "");
      bk.hidden = false;
      z.box.querySelector(".cd-act").innerHTML = '<button type="button" class="btn ghost" data-cd="no">다시</button><button type="button" class="btn" data-cd="ok">' + (z.opt.read ? "읽었음" : "말했음") + "</button>";
      playOne(c.say || c.t, z.lang, "F"); return;
    }
    if (!z.open) return;
    z.q.shift();
    if (a === "no") { z.miss[c.key] = 1; z.q.push(c); }
    else if (z.opt.grade) srsGrade(z.lang, c.key, !z.miss[c.key]);
    showCard();
  }
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-cd]"); if (b) cardAct(b.getAttribute("data-cd")); });
  document.addEventListener("keydown", function (e) {
    if (!CARD || e.altKey || e.ctrlKey || e.metaKey) return;
    var a = e.key === "1" ? "no" : e.key === "2" ? "ok" : e.key === "Enter" || e.key === " " ? (CARD.open ? "ok" : "open") : null;
    if (a) { e.preventDefault(); e.stopPropagation(); cardAct(a); }
  }, true);

  function viewSrs(lang) {
    var L = LBY[lang], due = srsDue(lang);
    $app.innerHTML = '<nav class="crumb"><a href="#/">처음</a> / <a href="#/' + lang + '">' + esc(L.ko) + '</a> / <span>복습</span></nav><section class="hero small"><h1>복습</h1></section><div id="pane"></div>';
    var pane = document.getElementById("pane");
    if (!due.length) { pane.innerHTML = '<p class="empty">오늘 복습할 카드가 없습니다.</p><div class="row-actions"><a class="btn" href="#/' + lang + '">' + esc(L.ko) + "</a></div>"; return; }
    var now = due.slice(0, SRS_MAX);
    runCards(pane, lang, shuffle(now), { grade: true, onDone: function (miss) {
      var left = srsDue(lang).length, nx = bNext(lang);
      pane.innerHTML = '<div class="card end"><h2>복습을 마쳤습니다</h2><p class="sub">' + now.length + "장 가운데 " + (now.length - miss) + "장을 한 번에 말했습니다.</p>" +
        '<div class="row-actions">' + (left ? '<button type="button" class="btn" id="more">' + left + "장 더 하기</button>" : "") + (nx ? '<a class="btn' + (left ? " ghost" : "") + '" href="#/' + lang + "/b/" + nx.no + '">' + nx.no + "과 공부하기</a>" : "") + "</div></div>";
      var m = document.getElementById("more"); if (m) m.onclick = route;
    } });
  }

  function viewLesson(lang, no, step) {
    var L = LBY[lang], c = courseOf(lang), l = c && c.lessons.filter(function (x) { return x.no === no; })[0];
    if (!l) { $app.innerHTML = '<p class="sub">없는 과입니다. <a href="#/' + lang + '">돌아가기</a></p>'; return; }
    var st = bSteps(l), r = bRec(lang, no);
    if (st.indexOf(step) < 0) step = st.filter(function (k) { return !r[k]; })[0] || st[0];
    var h = '<nav class="crumb"><a href="#/">처음</a> / <a href="#/' + lang + '">' + esc(L.ko) + "</a> / <span>기초 " + no + "과</span></nav>" +
      '<header class="ls-hd"><h1>' + no + "과 " + esc(l.t) + '</h1><p class="ls-c">' + T(l.c, lang) + '</p><p class="sub">' + esc(l.goal) + "</p></header>" +
      '<nav class="steps">' + st.map(function (k) { return '<a href="#/' + lang + "/b/" + no + "/" + k + '" class="' + (k === step ? "on" : "") + (r[k] ? " done" : "") + '"' + (k === step ? ' aria-current="step"' : "") + ">" + bStepName(l, k) + "</a>"; }).join("") + '</nav><div id="pane"></div>';
    $app.innerHTML = h;
    var pane = document.getElementById("pane"), nx = st[st.indexOf(step) + 1];
    function next() { bMark(lang, no, step); go("#/" + lang + "/b/" + no + "/" + nx); }
    var foot = nx ? '<div class="ls-next"><button type="button" class="btn" id="nextStep">다음: ' + bStepName(l, nx) + "</button></div>" : "";
    ({ sound: bSound, words: bWords, pattern: bPattern, say: bSay, talk: bTalk, quiz: bQuiz })[step](pane, l, lang, foot, next, c);
    var nb = document.getElementById("nextStep"); if (nb) nb.onclick = next;
  }
  function bSound(pane, l, lang, foot, next, c) {
    var h = "", hp = lang === "ru" ? 1 : 0;   // 러시아어는 강세를 보인다
    if (l.letters) {
      var pool = []; c.lessons.forEach(function (x) { if (x.no <= l.no) pool = x.w.concat(pool); });
      h += '<table class="lt"><tbody>' + l.letters.map(function (x) {
        var ch = x.l.split(" ")[1], ex = pool.filter(function (w) { return FL.plain(w.w).toLowerCase().indexOf(ch) >= 0; })[0];
        return '<tr><th lang="ru">' + esc(x.l) + '</th><td class="lt-r">' + esc(x.r) + "</td><td>" + esc(x.k) + '</td><td class="lt-x">' + (ex ? T(ex.w, lang) + spk(ex.w, lang, "F") : "") + "</td></tr>";
      }).join("") + "</tbody></table>";
    }
    if (l.snd) {
      h += '<section class="ls-sec"><h2>' + esc(l.snd.h) + "</h2>" + l.snd.ko.split("\n").map(function (p) { return "<p>" + K(p, lang, hp) + "</p>"; }).join("");
      if (l.snd.x.length) h += '<ul class="bl">' + l.snd.x.map(function (x) { return '<li data-line><span class="bl-t">' + T(x.t, lang, hp) + ' <span class="bl-r">' + esc(x.r) + '</span></span><span class="bl-k">' + esc(x.k) + "</span>" + spk(x.t, lang, "F") + repBtn(x.t, lang) + "</li>"; }).join("") + "</ul>";
      h += "</section>";
    }
    pane.innerHTML = h + '<p class="hint">듣고 바로 소리 내어 따라 합니다. 더 연습하려면 <a href="#/' + lang + '/sound">발음 연습</a>으로 갑니다.</p>' + foot;
    pane.addEventListener("click", function (e) {   // 느리게 3번
      var b = e.target.closest("[data-rep]"); if (!b) return;
      var s = SAY[+b.getAttribute("data-rep")]; stopAudio(); var my = ++seqId; markPlaying(b);
      (function rep(i) { if (my !== seqId) return; if (i > 2) { markPlaying(null); return; } playOne(s.t, s.lang, s.v, 0.7).then(function () { setTimeout(function () { rep(i + 1); }, 450); }); })(0);
    });
  }
  function bWords(pane, l, lang, foot) {
    pane.innerHTML = '<div class="row-actions"><button type="button" class="btn ghost sm" id="playAll" data-list=".bl li" data-all="모두 듣기">' + ICON.play + ' <span class="pa-l">모두 듣기</span></button><button type="button" class="btn ghost sm" id="hideW">가리고 말해 보기</button></div><div id="wbox"><ul class="bl">' +
      l.w.map(function (w, i) { return '<li id="bw' + i + '"><span class="bl-t">' + T(w.w, lang) + '</span><span class="bl-k">' + K(w.m, lang, 0) + (w.n ? '<small>' + K(w.n, lang, 0) + "</small>" : "") + "</span>" + spk(w.w, lang, "F") + "</li>"; }).join("") + "</ul></div>" + foot;
    srsAdd(lang, l.w.map(function (w) { return wCard(w).key; }));
    var pa = pane.querySelector("#playAll");
    pa.onclick = function () { playSeq(l.w.map(function (w, i) { return { t: w.w, v: "F", el: document.getElementById("bw" + i) }; }), lang, 0); };
    pane.querySelector("#hideW").onclick = function () { pane.querySelector(".row-actions").hidden = true; runCards(pane.querySelector("#wbox"), lang, shuffle(l.w.map(wCard)), { onDone: rerender }); };
  }
  function bPattern(pane, l, lang, foot) {
    pane.innerHTML = l.g.map(function (g) {
      return '<section class="ls-sec"><h2>' + K(g.p, lang, 0) + '</h2><p class="g-m">' + esc(g.m) + '</p><ul class="bl">' +
        g.ex.map(function (x) { return '<li><span class="bl-t">' + T(x.t, lang) + '</span><span class="bl-k">' + esc(x.k) + "</span>" + spk(x.t, lang, "F") + "</li>"; }).join("") + "</ul><p>" + K(g.e, lang, 0) + "</p></section>";
    }).join("") + foot;
  }
  function bSay(pane, l, lang, foot, next) {
    pane.innerHTML = '<p class="hint">' + (l.read ? "발음 표시 없이 소리 내어 읽고 답을 확인합니다." : "뜻을 보고 소리 내어 말한 뒤 답을 확인합니다. 막히면 '다시'를 누릅니다.") + '</p><div id="cbox"></div>' + foot;
    runCards(pane.querySelector("#cbox"), lang, l.say.map(sCard), { read: l.read, onDone: function (miss) {
      bMark(lang, l.no, "say"); if (!l.read) srsAdd(lang, l.say.map(function (x) { return sCard(x).key; }));
      pane.querySelector("#cbox").innerHTML = '<div class="card end"><h2>' + l.say.length + "개 가운데 " + (l.say.length - miss) + '개를 한 번에 ' + (l.read ? "읽었습니다" : "말했습니다") + '</h2><div class="row-actions"><button type="button" class="btn ghost" id="sayAgain">한 번 더</button></div></div>';
      pane.querySelector("#sayAgain").onclick = rerender;
    } });
  }
  function bTalk(pane, l, lang, foot) {
    var d = l.d, ids = Object.keys(d.cast), mode = "listen", me = null, run = 0;
    pane.innerHTML = '<p class="sub">' + esc(d.sc) + '</p><div class="seg" role="group"><button type="button" data-m="listen">듣기만</button><button type="button" data-m="read">보며 듣기</button>' +
      ids.map(function (id) { return '<button type="button" data-m="' + id + '">' + esc(d.cast[id].ko) + " 역할</button>"; }).join("") + '</div><div class="row-actions"><button type="button" class="btn sm" id="tkGo">' + ICON.play + ' <span>시작</span></button></div><p class="hint" id="tkHint"></p><ol class="tk">' +
      d.l.map(function (x, i) { return '<li id="tk' + i + '" class="' + (x.s === ids[0] ? "a" : "b") + '"><span class="tk-n">' + esc(d.cast[x.s].ko) + '</span><div class="tk-b"><div class="tk-t">' + T(x.t, lang) + '</div><div class="tk-k">' + esc(x.k) + "</div></div>" + spk(x.t, lang, d.cast[x.s].voice) + '<button type="button" class="btn sm tk-me" hidden>말했음</button></li>'; }).join("") + "</ol>" + foot;
    var ol = pane.querySelector(".tk"), hint = pane.querySelector("#tkHint");
    function set(m) {
      run++; stopAudio(); mode = m; me = d.cast[m] ? m : null;
      pane.querySelectorAll(".seg button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-m") === m); });
      ol.className = "tk " + (me ? "role" : m);
      ol.querySelectorAll("li").forEach(function (li, i) { li.classList.toggle("mine", d.l[i].s === me); li.classList.remove("shown", "turn"); li.querySelector(".tk-me").hidden = true; });
      hint.textContent = me ? "내 차례가 오면 뜻을 보고 말한 뒤 '말했음'을 누릅니다." : m === "listen" ? "글자를 보지 않고 먼저 두 번 듣습니다." : "한 줄씩 따라 말합니다.";
    }
    function play() {
      if (!me) { playSeq(d.l.map(function (x, i) { return { t: x.t, v: d.cast[x.s].voice, el: document.getElementById("tk" + i), who: d.cast[x.s].ko }; }), lang, 0); return; }
      set(me); var my = run;
      (function step(i) {
        if (my !== run || !document.body.contains(ol)) return;
        if (i >= d.l.length) { markPlaying(null); return; }
        var li = document.getElementById("tk" + i), x = d.l[i];
        function say() { stopAudio(); markPlaying(li); playOne(x.t, lang, d.cast[x.s].voice).then(function () { setTimeout(function () { step(i + 1); }, 350); }); }
        plFollow(li);
        if (x.s !== me) return say();
        var b = li.querySelector(".tk-me"); li.classList.add("turn"); b.hidden = false;
        b.onclick = function () { b.hidden = true; li.classList.remove("turn"); li.classList.add("shown"); say(); };
      })(0);
    }
    pane.querySelectorAll(".seg button").forEach(function (b) { b.onclick = function () { set(b.getAttribute("data-m")); }; });
    pane.querySelector("#tkGo").onclick = play;
    set("listen");
  }

  // 확인 문제: 단어(듣기·뜻·성조) + 앞 과 단어 + 처음 보는 문장(듣고 뜻, 낱말 놓기) + 러시아어 받아쓰기
  function bare(tok) { return FL.plain(tok).replace(/[，。？！、,.?!:;—«»]/g, "").trim(); }
  var ZH_TIME = /^(今天|明天|昨天|现在|早上|晚上|上午|下午|星期天)$/, ZH_CLOCK = /^(今天|明天|昨天|现在|早上|晚上|上午|下午|星期天|点|半|几|两|[一二三四五六七八九十]+)$/;
  function orderAlts(toks, lang) {   // 중국어는 시간 말을 주어 앞에 둬도 맞다
    var r = [toks.join(" ")]; if (lang !== "zh") return r;
    var i = toks.findIndex(function (x) { return ZH_TIME.test(x); }); if (i < 0) return r;
    var j = i + 1; while (j < toks.length && ZH_CLOCK.test(toks[j])) j++;
    r.push(toks.slice(i, j).concat(toks.slice(0, i), toks.slice(j)).join(" "));
    if (i === 0 && toks[j]) r.push([toks[j]].concat(toks.slice(0, j), toks.slice(j + 1)).join(" "));
    return r;
  }
  function bAfter(t, k, lang) { return '<div class="qa-word">' + T(t, lang, LBY[lang].helper.modes.length - 1) + spk(t, lang, "F") + '<div class="qa-mean">' + esc(k) + "</div></div>"; }
  function bTileQ(x, l, lang, c) {
    var toks = x.tok.map(bare).filter(Boolean), known = {};
    c.lessons.forEach(function (y) { y.w.forEach(function (w) { known[FL.plain(w.w)] = 1; }); });
    c.names.forEach(function (n) { known[FL.plain(n)] = 1; });
    if (lang === "ru") toks = toks.map(function (t) { return known[t] || /^(Москв|Сеул)/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1); });   // 첫 낱말의 대문자가 순서를 알려 주지 않게
    var hear = lang === "ru" || toks.length < 4 || /[，、]|和|还是/.test(x.t), extra = [];   // 어순이 하나로 정해지지 않는 문장은 들려준다
    if (hear) {
      var snd = {}; toks.forEach(function (t) { snd[soundOf({ w: t }, lang)] = 1; });
      extra = shuffle(l.w.filter(function (w) { return !/ /.test(w.w); })).filter(function (w) { return !snd[soundOf(w, lang)]; }).slice(0, 2).map(function (w) { return FL.plain(w.w); });
    }
    return { lang: lang, ko: 1, instr: hear ? "듣고 낱말을 차례로 놓으십시오." : "뜻에 맞게 낱말을 차례로 놓으십시오.",
      prompt: hear ? '<div class="q-listen">' + spk(x.t, lang, "F", "big") + "</div>" : '<div class="q-mean">' + esc(x.k) + "</div>", listen: hear ? { t: x.t } : null,
      tiles: toks.concat(extra), sol: orderAlts(toks, lang), sep: " ", opts: [], answer: 0, ans: T(x.t, lang, 0), after: bAfter(x.t, x.k, lang), autoSay: { t: x.t, v: "F" }, ty: "order", key: srsKey("q", x.t) };
  }
  function bWordQ(w, lang, type, pool) {
    var q = { lang: lang, ko: 1, answer: 0, ty: type, key: "w:" + FL.plain(w.w), srs: srsKey("w", w.w), after: bAfter(w.w, wFront(w), lang), autoSay: { t: w.w, v: "F" } };
    var snd = soundOf(w, lang), oth = pool.filter(function (x) { return x.w !== w.w && x.m !== w.m && soundOf(x, lang) !== snd; });
    function script(list) { return [w].concat(list).map(function (x) { return T(x.w, lang, 0); }); }
    if (type === "tone") {
      var sy = zhSyl(w.w), right = sy.join(" ");
      q.instr = "성조가 맞는 병음을 고르십시오."; q.prompt = '<div class="q-word">' + T(w.w, lang, 0) + "</div>";
      q.opts = [right].concat(distract(right, zhVariants(sy), 3)).map(function (x) { return '<span lang="zh-CN">' + esc(x) + "</span>"; });
      if (q.opts.length < 3) return bWordQ(w, lang, "rev", pool);
    } else if (type === "spell") {
      var ch = Array.from(FL.plain(w.w));
      q.instr = "듣고 글자를 차례로 놓으십시오."; q.prompt = '<div class="q-listen">' + spk(w.w, lang, "F", "big") + "</div>"; q.listen = { t: w.w };
      q.tiles = ch.concat(pick("аоеинтрсквмл".split("").filter(function (x) { return ch.indexOf(x) < 0; }), 2)); q.sol = [ch.join("")]; q.sep = ""; q.opts = []; q.ans = T(w.w, lang, 0);
    } else if (type === "hear") {
      q.instr = "듣고 알맞은 낱말을 고르십시오."; q.prompt = '<div class="q-listen">' + spk(w.w, lang, "F", "big") + "</div>"; q.listen = { t: w.w };
      q.opts = script(oth.map(function (x) { return { x: x, s: soundSim(snd, soundOf(x, lang)) + Math.random() * 0.2 }; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 3).map(function (y) { return y.x; }));
    } else {
      q.instr = "뜻에 맞는 낱말을 고르십시오."; q.prompt = '<div class="q-mean">' + esc(wFront(w)) + "</div>"; q.opts = script(pick(oth, 3));
    }
    return q;
  }
  function bListenQ(x, l, lang) {
    var o = [x.k].concat(l.q.concat(l.say).map(function (y) { return y.k; }).filter(function (k, i, a) { return k !== x.k && a.indexOf(k) === i; })
      .sort(function (a, b) { return Math.abs(a.length - x.k.length) - Math.abs(b.length - x.k.length); }).slice(0, 3));
    return { lang: lang, ko: 1, instr: "듣고 알맞은 뜻을 고르십시오.", prompt: '<div class="q-listen">' + spk(x.t, lang, "F", "big") + "</div>", listen: { t: x.t }, opts: o.map(esc), answer: 0, after: bAfter(x.t, x.k, lang), ty: "listen-s", key: srsKey("q", x.t) };
  }
  function makeBQ(l, lang, c) {
    var all = [], prev = [];
    c.lessons.forEach(function (x) { if (x.no <= l.no) all = all.concat(x.w); if (x.no < l.no) prev = prev.concat(x.w); });
    var ws = shuffle(l.w), qs = [bWordQ(ws[0], lang, "hear", all), bWordQ(ws[1], lang, "hear", all), bWordQ(ws[2], lang, "rev", all), bWordQ(ws[3], lang, "rev", all)];
    if (lang === "zh") qs.push(bWordQ(ws[4], lang, "tone", all));
    else ws.filter(function (w) { return /^[а-яё]{3,8}$/i.test(FL.plain(w.w)); }).slice(0, 2).forEach(function (w) { qs.push(bWordQ(w, lang, "spell", all)); });
    pick(prev, 2).forEach(function (w) { qs.push(bWordQ(w, lang, "rev", all)); });
    var ss = shuffle(l.q), half = Math.ceil(ss.length / 2);
    return qs.concat(ss.map(function (x, i) { return i < half ? bTileQ(x, l, lang, c) : bListenQ(x, l, lang); }));
  }
  function bQuiz(pane, l, lang, foot, next, c) {
    var r = bRec(lang, l.no), nx = c.lessons.filter(function (x) { return x.no > l.no; })[0];
    function make() { return makeBQ(l, lang, c); }
    var n = make().length;
    pane.innerHTML = '<div class="start"><h2>확인 ' + n + '문항</h2><p class="sub">80%를 맞히면 이 과를 마칩니다. 이미 아는 과는 여기서 바로 풀고 넘어가도 됩니다.</p>' + (r.quiz ? '<p class="last">지난 기록: ' + r.quiz.s + " / " + r.quiz.n + "</p>" : "") + '<button type="button" class="btn" id="startQ">시작</button></div>';
    pane.querySelector("#startQ").onclick = function () {
      runQuiz(pane, make(), { make: make, onDone: function (s, n, log) {
        var rec = prog(lang, "b" + l.no), t = Date.now(), skip = !rec.say;
        rec.quiz = { s: s, n: n, t: t, log: log };
        if (s / n >= 0.8) {
          if (!rec.done) rec.done = { t: t };
          srsAdd(lang, l.w.map(function (w) { return wCard(w).key; }).concat(l.read ? [] : l.say.map(function (x) { return sCard(x).key; })), skip ? 1 : 0);   // 건너뛴 과는 사흘 뒤 복습부터
        }
        log.forEach(function (x) { if (!x.ok && x.k.indexOf("w:") === 0) srsGrade(lang, "w:" + x.k.slice(2).toLowerCase(), false); });
        saveProg();
      }, summary: function (log) {
        var ok = log.filter(function (x) { return x.ok; }).length / log.length >= 0.8;
        return '<p class="r-msg">' + (ok ? l.no + "과를 마쳤습니다. 배운 말은 복습에 나옵니다." : "아직 80%가 안 됩니다. 말하기를 한 번 더 한 뒤 다시 풉니다.") + '</p><div class="row-actions">' +
          (ok ? (nx ? '<a class="btn" href="#/' + lang + "/b/" + nx.no + '">' + nx.no + "과 " + esc(nx.t) + "</a>" : '<a class="btn" href="#/' + lang + '">회화 과정으로</a>') : '<a class="btn" href="#/' + lang + "/b/" + l.no + '/say">' + bStepName(l, "say") + "</a>") + "</div>";
      } });
    };
  }

  if (location.protocol === "file:") window.__q = function () {   // 점검 도구(basic_test.cjs)용: 지금 문제의 정답
    var q = QZ.qs[QZ.i]; return { key: q.key, tiles: q.tiles, answer: q.answer, solT: q.sol ? (q.sep ? q.sol[0].split(q.sep) : Array.from(q.sol[0])) : null };
  };
  // 낱말·글자 놓기(확인 문제). 아래 조각을 누르면 위로, 위 조각을 누르면 되돌아간다
  function wireTiles(z, q) {
    var put = [], order = shuffle(q.tiles.map(function (_, i) { return i; })), box = z.box.querySelector(".tiles");
    function tile(i) { return '<button type="button" class="tile" data-ti="' + i + '" lang="' + LBY[q.lang].tag + '">' + esc(q.tiles[i]) + "</button>"; }
    function draw() {
      box.innerHTML = '<div class="tl-put">' + put.map(tile).join("") + '</div><div class="tl-pool">' + order.filter(function (i) { return put.indexOf(i) < 0; }).map(tile).join("") + '</div><button type="button" class="btn sm" id="tlOk"' + (put.length ? "" : " disabled") + ">확인</button>";
      box.querySelectorAll(".tile").forEach(function (b) { b.onclick = function () { if (z.answered) return; var i = +b.getAttribute("data-ti"), k = put.indexOf(i); if (k >= 0) put.splice(k, 1); else put.push(i); draw(); }; });
      box.querySelector("#tlOk").onclick = function () {
        if (z.answered) return;
        var ok = q.sol.indexOf(put.map(function (i) { return q.tiles[i]; }).join(q.sep)) >= 0;
        box.classList.add(ok ? "right" : "bad"); box.querySelectorAll("button").forEach(function (b) { b.disabled = true; }); this.hidden = true;
        answer(ok ? 0 : -1);
      };
    }
    draw();
  }

  // ----- 인쇄물(문제지·단어장·쓰기 연습) PDF: print.js를 처음 열 때 불러온다 -----
  window.FL_APP = { esc: esc, body: renderBody, segs: segs, K: K, LBY: LBY, days: days, courseOf: courseOf, bNext: bNext, load: load, save: save };
  function viewPrint(lang) {
    if (window.FL_PRINT) return window.FL_PRINT.view(lang);
    $app.innerHTML = '<p class="sub">불러오는 중…</p>';
    var s = document.createElement("script"), at = location.hash; s.src = "print.js" + (window.FL_VER ? "?v=" + window.FL_VER : "");
    s.onload = function () { if (location.hash === at) route(); }; s.onerror = function () { $app.innerHTML = '<p class="sub">불러오지 못했습니다. 새로고침해 주십시오.</p>'; };
    document.head.appendChild(s);
  }

  // ----- 5일 리포트 (종합 점검 결과 정리 + 다음 5일 계획, data/<lang>/rNN.js) -----
  function reportsOf(lang) { return (window.FL_REPORTS || []).filter(function (r) { return r.lang === lang; }).sort(function (a, b) { return a.no - b.no; }); }
  function reportLink(lang, r) {
    return '<a class="report-link" href="#/' + lang + "/report/" + r.no + '"><span class="rl-t">리포트 ' + r.no + " · Day " + r.from + "–" + r.to + '</span><span class="rl-s">' + esc(r.sub || "") + "</span></a>";
  }
  function viewReport(lang, no) {
    var L = LBY[lang], r = reportsOf(lang).filter(function (x) { return x.no === no; })[0];
    var h = '<nav class="crumb"><a href="#/">처음</a> / <a href="#/' + lang + '">' + esc(L.ko) + "</a> / <span>리포트 " + no + "</span></nav>";
    if (!r) { $app.innerHTML = h + '<p class="empty">없는 리포트입니다.</p>'; return; }
    function cell(x) { return K(String(x), lang); }
    function table(t) {
      return '<table class="rp-t"><thead><tr>' + t.head.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        t.rows.map(function (row) { return "<tr>" + row.map(function (x) { return "<td>" + cell(x) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
    }
    h += '<article class="report"><h1>' + esc(r.title) + '</h1><p class="rp-meta">' + esc(L.ko) + " · Day " + r.from + "–" + r.to + " · " + esc(r.date) + " 작성</p>";
    r.sections.forEach(function (sec) {
      h += "<section><h2>" + esc(sec.h) + "</h2>" + (sec.p || []).map(function (x) { return "<p>" + cell(x) + "</p>"; }).join("") +
        (sec.tables || []).map(table).join("") + (sec.after || []).map(function (x) { return "<p>" + cell(x) + "</p>"; }).join("") + "</section>";
    });
    h += "</article>";
    $app.innerHTML = h;
  }
  function checkCard(lang, c) {
    var g = checkRec(lang, c.no), f = g && g.first;
    return '<a class="day-card check-card" href="#/' + lang + "/check/" + c.no + '"><div class="day-head"><span class="day-no">점검 ' + c.no + '</span><span class="day-title">종합 점검 · Day ' + c.from + "–" + c.to + "</span></div>" +
      '<div class="day-theme">' + (f ? "첫 응시 " + f.s + " / " + f.n + (g.t !== f.t ? " · 최근 " + g.s + " / " + g.n : "") : "Day " + c.from + "–" + c.to + "를 마친 뒤에 풉니다.") + "</div></a>";
  }
  function viewCheck(lang, no) {
    var L = LBY[lang], c = checksOf(lang).filter(function (x) { return x.no === no; })[0];
    var h = '<nav class="crumb"><a href="#/">처음</a> / <a href="#/' + lang + '">' + esc(L.ko) + "</a> / <span>종합 점검 " + no + "</span></nav>";
    if (!c) { $app.innerHTML = h + '<p class="empty">없는 점검입니다.</p>'; return; }
    var ds = days(lang).filter(function (d) { return d.day >= c.from && d.day <= c.to; });
    var per = lang === "ja" ? 5 : 4, nW = per * ds.length, nD = (c.listen ? c.listen.length : Math.min(3, ds.length)) + (c.talk ? c.talk.length : 0);
    function make() {
      var qs = [];
      ds.forEach(function (d) {
        makeWordQs(pick(d.words, per).map(function (w) { return { w: w, day: d.day }; }), lang).forEach(function (q) { q.tag = "단어"; q.key = "w:" + q.wk; qs.push(q); });
      });
      c.grammar.forEach(function (gq) {
        var r = gq.ref.split("."), d = dayOf(lang, +r[0]), gp = d && d.grammar[+r[1]];
        var q = grammarQ(gq, lang, gp); q.tag = "문법"; q.fixed = true; q.key = "g:" + gq.ref; q.ty = "grammar"; qs.push(q);
      });
      (c.talk || []).forEach(function (x, i) { var q = talkQ(x, lang); q.key = "t:" + i; q.ty = "talk"; qs.push(q); });
      if (c.listen) c.listen.forEach(function (x, i) { var q = listenQ(x, lang); q.key = "l:" + i; q.ty = "listen-s"; qs.push(q); });
      else pick(ds, nD).forEach(function (d) {
        var ln = pick(d.dialogue.lines.filter(function (l) { return FL.plain(l.t).length > 3; }), 1)[0];
        if (ln) { var q = dialogQ(d, ln, lang); q.key = "d:" + d.day; q.ty = "dialog"; qs.push(q); }
      });
      return shuffle(qs).concat(passageQs(c.reading, lang).map(function (q, i) { q.key = "r:" + i; q.ty = "reading"; return q; }));
    }
    var g = checkRec(lang, no);
    var rp = reportsOf(lang).filter(function (x) { return x.no === no; })[0];
    h += '<section class="hero small"><h1>종합 점검 ' + no + '</h1><p class="sub">Day ' + c.from + "–" + c.to + ' 전체를 한 번에 확인합니다.' + (rp ? ' <a href="#/' + lang + "/report/" + no + '">리포트 보기</a>' : "") + '</p></section><div id="ckPane"></div>';
    if (g && g.log) h += '<div class="ck-last"><h3>' + (g.first && g.t !== g.first.t ? "최근 결과" : "결과") + " (" + new Date(g.t).toLocaleDateString("ko-KR") + ")</h3>" + checkSummary(lang, g.log) + "</div>";
    $app.innerHTML = h;
    var pane = document.getElementById("ckPane");
    startScreen(pane, "종합 점검 " + no,
      "단어 " + nW + "문항(Day마다 " + per + "개씩 무작위), 문법 " + c.grammar.length + "문항, 듣기 " + nD + "문항, 독해 " + c.reading.qs.length + "문항. 문법·듣기·독해는 모두 처음 보는 새 문장입니다. 읽기 도움은 보이지 않습니다. 첫 응시 결과로 다음 5일의 난이도를 정하므로, 미리 복습하지 말고 지금 실력대로 풀어 주십시오.",
      g && g.n ? g : null, function () {
        var ck = document.querySelector(".ck-last"); if (ck) ck.remove();
        runQuiz(pane, make(), { make: make, summary: function (log) { return checkSummary(lang, log); }, onDone: function (s, n, log) {
          var rec = prog(lang, "c" + no), t = Date.now();
          if (!rec.first) rec.first = { s: s, n: n, t: t, log: log };
          rec.s = s; rec.n = n; rec.t = t; rec.log = log; saveProg();
        } });
      });
  }
  function checkSummary(lang, log) {
    var area = {}, gram = [], order = [];
    function add(name, ok) { if (!area[name]) { area[name] = [0, 0]; order.push(name); } area[name][1]++; if (ok) area[name][0]++; }
    log.forEach(function (x) {
      var p = x.k.split(":");
      if (p[0] === "w") add("단어 · Day " + p[1], x.ok);
      else if (p[0] === "g") gram.push(x);
      else if (p[0] === "d" || p[0] === "l" || p[0] === "t") add("듣기", x.ok);
      else if (p[0] === "r") add("독해", x.ok);
    });
    order.sort(function (a, b) { return (a.indexOf("단어") === 0 ? 0 : 1) - (b.indexOf("단어") === 0 ? 0 : 1) || a.localeCompare(b); });
    gram.sort(function (a, b) { return a.k.localeCompare(b.k); });
    var h = '<div class="ck-sum"><table class="ck-t"><tbody>' + order.map(function (k) {
      var v = area[k], pc = Math.round(v[0] / v[1] * 100);
      return "<tr><th>" + esc(k) + "</th><td>" + v[0] + " / " + v[1] + '</td><td class="ck-bar"><i style="width:' + pc + '%"></i></td></tr>';
    }).join("") + "</tbody></table>";
    if (gram.length) h += '<h4>문법 항목</h4><ul class="ck-g">' + gram.map(function (x) {
      var r = x.k.slice(2).split("."), d = dayOf(lang, +r[0]), gp = d && d.grammar[+r[1]];
      return '<li class="' + (x.ok ? "ok" : "no") + '"><span class="ck-m">' + (x.ok ? "○" : "×") + "</span>Day " + r[0] + " · " + (gp ? T(gp.p, lang, 0) : esc(x.k)) + "</li>";
    }).join("") + "</ul>";
    return h + "</div>";
  }
  // 알림에 넣을 '오늘 할 것'(언어마다 다음 Day 또는 종합 점검)을 Cache에 둔다 → sw.js가 알림을 띄울 때 읽는다
  function nextOf(lang) {
    var ds = days(lang), cs = checksOf(lang), nb = bNext(lang);
    if (nb) return "기초 " + nb.no + "과";
    for (var i = 0; i < ds.length; i++) {
      if (dayDone(lang, ds[i]) < 6) return "Day " + ds[i].day;
      for (var j = 0; j < cs.length; j++) if (cs[j].to === ds[i].day && !(checkRec(lang, cs[j].no) || {}).first) return "종합 점검 " + cs[j].no;
    }
    return null;
  }
  function nextHref(lang) {
    var nb = bNext(lang), m = String(nextOf(lang) || "").match(/^(Day|종합 점검) (\d+)$/);
    return "#/" + lang + (nb ? "/b/" + nb.no : m ? (m[1] === "Day" ? "/" : "/check/") + m[2] : "");
  }
  function nextUpSave() {
    if (!window.caches || !/^https?:$/.test(location.protocol)) return;
    var parts = []; LANGS.forEach(function (L) { var n = nextOf(L.id); if (n) parts.push(L.ko + " " + n); });
    var body = parts.join(", ");
    if (body === nextUpSave.last) return; nextUpSave.last = body;
    caches.open("fl-meta").then(function (c) { return c.put(new URL("fl-next", location.href).href, new Response(JSON.stringify({ body: body, t: Date.now() }), { headers: { "Content-Type": "application/json" } })); }).catch(function () {});
  }

  // ----- 오답 노트 -----
  function viewWrong(lang) {
    var L = LBY[lang], W = wrongOf(lang), items = [];
    days(lang).forEach(function (d) { d.words.forEach(function (w) { var k = wkey(d.day, w); if (W[k]) items.push({ w: w, day: d.day, n: W[k].n }); }); });
    items.sort(function (a, b) { return b.n - a.n; });
    var h = '<nav class="crumb"><a href="#/">처음</a> / <a href="#/' + lang + '">' + esc(L.ko) + "</a> / <span>오답 노트</span></nav>" +
      '<section class="hero small"><h1>오답 노트</h1><p class="sub">테스트에서 틀린 단어가 모입니다. 오답 테스트에서 두 번 맞히면 빠집니다.</p></section>';
    if (!items.length) { $app.innerHTML = h + '<p class="empty">아직 틀린 단어가 없습니다.</p>'; return; }
    h += '<div class="row-actions"><button type="button" class="btn" id="wrongTest">오답 테스트 (' + Math.min(items.length, 20) + "문항)</button>" +
      '<button type="button" class="btn ghost" id="wrongClear">모두 지우기</button></div><div id="wq"></div><ol class="words">';
    items.forEach(function (it) {
      h += '<li class="word"><div class="w-main"><span class="w-no">D' + it.day + "</span><span class=\"w-word\">" + T(it.w.w, lang) + "</span>" + spk(it.w.say || it.w.w, lang, "F") + '<span class="w-pos">틀림 ' + it.n + '</span></div><div class="w-mean">' + K(it.w.m, lang) + "</div></li>";
    });
    $app.innerHTML = h + "</ol>";
    document.getElementById("wrongClear").onclick = function () { if (confirm("오답 노트를 모두 지울까요?")) { WRONG[lang] = {}; saveWrong(); route(); } };
    document.getElementById("wrongTest").onclick = function () {
      var box = document.getElementById("wq");
      function make() { return makeWordQs(pick(items, 20), lang); }
      document.querySelector(".words").hidden = true;
      runQuiz(box, make(), { make: make, wrongMode: true });
    };
  }

  route();
  syncInit();
})();
