// 문제지·단어장·쓰기 연습장 만들기(#/<lang>/print)와 PDF 받기. 처음 열 때 app.js가 불러온다.
// 쪽 모양과 PDF로 옮기는 방법은 의대 퀴즈 사이트(med-quiz/print.js)를 따른다: 화면에 그린 쪽의 글자·상자 자리를 그대로 벡터 PDF로 옮긴다.
// 글꼴: fonts/(필요한 글자만 담은 TTF 조각, _tools/fonts.mjs가 만든다). 같은 판 번호면 문제지와 답지의 문항이 같다.
(function () {
  "use strict";
  var A = window.FL_APP, FL = window.FL, esc = A.esc, ACUTE = "\u0301", CIRC = "①②③④⑤⑥⑦⑧⑨⑩";
  var PW = 595.3, PH = 841.9, CW = 243.8, CH = 750;
  var KIND = { test: "문제지", list: "단어장", write: "쓰기 연습" };

  function rng(code) {
    var h = 2166136261, i; for (i = 0; i < code.length; i++) { h ^= code.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return function () { h = (h + 0x6D2B79F5) >>> 0; var t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuf(a, r) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function newCode() { var c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = ""; for (var i = 0; i < 4; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
  // 대상 언어 글(h: 읽기 도움 단계), 한국어 속 대상 언어
  function T(t, lang, h) { return '<span lang="' + A.LBY[lang].tag + '">' + A.body(t, lang, h || 0) + "</span>"; }
  function K(t, lang, h) { return A.K(String(t).replace(/≒/g, "≈"), lang, h || 0); }   // ≒는 Noto Sans에 없다
  function full(lang) { return lang === "ru" ? 1 : A.LBY[lang].helper.modes.length - 1; }   // 답지: 러시아어는 강세만

  function gather(o) {   // 고른 범위 → 단어·문장·문법·독해
    var r = { words: [], sents: [], gram: [], read: [], letters: [] };
    if (o.src === "b") A.courseOf(o.lang).lessons.forEach(function (l) {
      if (l.no < o.from || l.no > o.to) return;
      l.w.forEach(function (w) { r.words.push({ w: w.w, m: w.m + (w.n ? " (" + w.n + ")" : "") }); });
      if (l.letters) r.letters = r.letters.concat(l.letters);
      l.q.concat(l.say).forEach(function (x) { if (x.tok.length > 1) r.sents.push(x); });
    });
    else A.days(o.lang).forEach(function (d) {
      if (d.day < o.from || d.day > o.to) return;
      d.words.forEach(function (w) { r.words.push({ w: w.w, m: w.m }); });
      d.grammar.forEach(function (g) { (g.quiz || []).forEach(function (q) { r.gram.push(q); }); });
      ((d.review || {}).grammar || []).forEach(function (q) { r.gram.push(q); });
      if (d.review && d.review.reading) r.read.push(d.review.reading);
    });
    return r;
  }
  function head(o, sub) {
    var L = A.LBY[o.lang], rg = o.src === "b" ? "기초 과정 " + o.from + (o.to > o.from ? "~" + o.to : "") + "과" : "회화 과정 Day " + o.from + (o.to > o.from ? "~" + o.to : "");
    return '<div class="pt-s">' + rg + '</div><div class="pt-t">' + L.ko + '</div><div class="pt-k">' + sub + "</div>";
  }
  function row(n, a, b) { return '<div class="pq"><span class="pn">' + n + '.</span><div class="pb">' + a + (b || "") + "</div></div>"; }
  var LINE = '<div class="pl"></div>';

  // 문제지와 답지. 블록은 단 사이에서 쪼개지지 않는다. {h: HTML, k: 다음 블록과 붙어 다님}
  function buildTest(o) {
    var g = gather(o), r = rng(o.code), lang = o.lang, Q = [], X = [], n = 0, F = full(lang);
    function sec(t) { Q.push({ h: '<div class="ph">' + t + "</div>", k: 1 }); X.push({ h: '<div class="ph">' + t + "</div>", k: 1 }); }
    function add(q, a) { n++; Q.push({ h: row(n, q) }); X.push({ h: row(n, a) }); }
    function wAns(w) { return "<b>" + T(w.w, lang, F) + "</b> " + K(w.m, lang); }
    var ws = shuf(g.words, r).slice(0, o.nw), a = Math.ceil(ws.length / 2), canRead = lang !== "ru";
    var first = ws.slice(0, a), rest = ws.slice(a), rd = canRead ? rest.filter(function (w, i) { return i % 2 === 0 && (lang === "zh" || /\{/.test(w.w)); }) : [];
    rest = rest.filter(function (w) { return rd.indexOf(w) < 0; });
    if (first.length) { sec("뜻에 맞는 " + A.LBY[lang].ko + " 낱말을 쓰시오."); first.forEach(function (w) { add('<div class="p1"><span>' + K(w.m, lang) + "</span>" + LINE + "</div>", wAns(w)); }); }
    if (rd.length) { sec((lang === "zh" ? "병음을 성조와 함께" : "읽는 법을 히라가나로") + " 쓰시오."); rd.forEach(function (w) { add('<div class="p1"><span class="pw">' + T(w.w, lang) + "</span>" + LINE + "</div>", wAns(w)); }); }
    if (rest.length) { sec("낱말의 뜻을 쓰시오."); rest.forEach(function (w) { add('<div class="p1"><span class="pw">' + T(w.w, lang) + "</span>" + LINE + "</div>", wAns(w)); }); }
    var ss = shuf(g.sents, r).slice(0, o.ns), h = Math.ceil(ss.length / 2);
    function sAns(x) { return "<b>" + T(x.t, lang, F) + '</b><div class="pk">' + esc(x.k) + "</div>"; }
    if (ss.length) {
      sec("주어진 낱말을 차례로 놓아 문장을 쓰시오.");
      ss.slice(0, h).forEach(function (x) { add("<div>" + esc(x.k) + '</div><div class="pc">' + shuf(x.tok, r).map(function (t) { return T(low(t, lang), lang); }).join(" / ") + "</div>" + LINE, sAns(x)); });
      if (ss.length > h) { sec("우리말로 옮기시오."); ss.slice(h).forEach(function (x) { add('<div class="pw">' + T(x.t, lang) + "</div>" + LINE, sAns(x)); }); }
    }
    function mc(q, pre) {
      var od = shuf(q.o.map(function (_, i) { return i; }), r);
      add((pre || "") + '<div class="pw">' + T(q.q, lang) + '</div><div class="po">' + od.map(function (i, k) { return '<div><span class="pi">' + CIRC[k] + "</span>" + T(q.o[i], lang) + "</div>"; }).join("") + "</div>",
        "<b>" + CIRC[od.indexOf(q.a)] + "</b> " + T(q.o[q.a], lang, F) + (q.k ? '<div class="pk">' + K(q.k, lang) + "</div>" : "") + '<div class="pe">' + K(q.e || "", lang, lang === "ja" ? 1 : 0) + "</div>");
    }
    var gs = shuf(g.gram, r).slice(0, o.ns);
    if (gs.length) { sec("알맞은 것을 고르시오."); gs.forEach(function (q) { mc(q); }); }
    if (o.nr) shuf(g.read, r).slice(0, o.nr).forEach(function (p) {
      sec("다음 글을 읽고 물음에 답하시오.");
      p.text.split(/\n\s*\n/).forEach(function (t, i, all) { Q.push({ h: '<div class="pp">' + T(t, lang) + "</div>", k: i < all.length - 1 ? 0 : 1 }); });
      p.qs.forEach(function (q) { mc(q); });
      X.push({ h: '<div class="ph2">해석</div>', k: 1 });
      String(p.k || "").split(/\n\s*\n/).forEach(function (t) { X.push({ h: '<div class="pe">' + esc(t) + "</div>" }); });
    });
    return { q: Q, a: X, n: n };
  }
  function low(t, lang) { t = t.replace(/[，。？！、,.?!:;—«»]/g, ""); return lang === "ru" && !/^(Москв|Сеу|Анн|А́нн|Ива́?н|Юн|Ю́н)/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
  function reading(w, lang) {
    if (lang === "zh") return FL.zhPinyin ? A.segs(w).map(function (s) { return s.r || FL.zhPinyin(s.b).map(function (x) { return x.p || ""; }).join(" "); }).join(" ") : "";
    if (lang === "ja") return /\{/.test(w) ? A.segs(w).map(function (s) { return s.r || s.b; }).join("") : "";
    return FL.ruRomanText(w);
  }
  function buildList(o) {
    return gather(o).words.map(function (w, i) { return { h: '<div class="wl"><span class="pn">' + (i + 1) + '</span><div class="wl-w">' + T(w.w, o.lang, o.lang === "ru" ? 1 : 0) + '<div class="wl-r">' + esc(reading(w.w, o.lang)) + '</div></div><div class="wl-m">' + K(w.m, o.lang) + "</div></div>" }; });
  }
  function buildWrite(o) {
    var g = gather(o), lang = o.lang, out = [];
    if (lang === "ru") {
      var rule = function (gray) { return '<div class="rl"><span lang="ru">' + esc(gray || "") + "</span></div>"; };
      g.letters.forEach(function (x) { var c = x.l; out.push({ h: '<div class="wr"><div class="wr-h"><b lang="ru">' + esc(c) + "</b> " + esc(x.k) + "</div>" + rule([c, c, c, c].join("  ")) + rule() + "</div>" }); });
      g.words.forEach(function (w) { var p = FL.plain(w.w); out.push({ h: '<div class="wr"><div class="wr-h"><b>' + T(w.w, lang, 1) + "</b> " + K(w.m, lang) + "</div>" + rule(p) + rule() + "</div>" }); });
      return out;
    }
    g.words.forEach(function (w) {
      var ch = Array.from(FL.plain(w.w)).filter(function (c) { return !/[\s（）()・…，]/.test(c); }), N = 9, rows = ch.length > 4 ? 2 : 1, cells = "";
      for (var i = 0; i < N * rows; i++) cells += '<div class="cell"><i></i><u></u>' + (i < ch.length ? '<span lang="' + A.LBY[lang].tag + '">' + esc(ch[i]) + "</span>" : "") + "</div>";
      out.push({ h: '<div class="wr"><div class="wr-h"><b>' + (reading(w.w, lang) ? '<span class="wr-p">' + esc(reading(w.w, lang)) + "</span>" : "") + "</b> " + K(w.m, lang) + '</div><div class="grid">' + cells + "</div></div>" });
    });
    return out;
  }

  // 단 두 개에 차례로 채운다
  function layout(root, blocks, title, foot) {
    root.innerHTML = ""; var pg, cols, ci, hEl;
    function page() {
      pg = document.createElement("div"); pg.className = "ppg"; var firstPage = !root.children.length;
      pg.innerHTML = '<div class="pbody">' + (firstPage ? '<div class="ptitle">' + title + "</div>" : "") + '<div class="pcols"><div class="pcol"></div><div class="psep"></div><div class="pcol"></div></div></div><div class="pfoot"><span>' + foot + "</span><b>" + (root.children.length + 1) + "</b></div>";
      root.appendChild(pg); cols = pg.querySelectorAll(".pcol"); ci = 0;
      hEl = CH - (firstPage ? pg.querySelector(".ptitle").offsetHeight * 0.75 + 12 : 0);
      pg.querySelector(".pcols").style.height = hEl + "pt";
    }
    page();
    function over(c) { return c.lastChild && (c.lastChild.offsetTop + c.lastChild.offsetHeight - c.offsetTop) * 0.75 > hEl; }
    blocks.forEach(function (b) {
      var d = document.createElement("div"); d.className = "pblk"; d.innerHTML = b.h; if (b.k) d.setAttribute("data-k", "1");
      var c = cols[ci]; c.appendChild(d);
      if (!over(c) || c.children.length === 1) return;
      var mv = [d]; while (mv[0].previousSibling && mv[0].previousSibling.getAttribute("data-k") && mv[0].previousSibling.previousSibling) mv.unshift(mv[0].previousSibling);
      if (++ci > 1) page();
      mv.forEach(function (x) { cols[ci].appendChild(x); });
    });
  }

  // ---------- PDF ----------
  var libP = null, fontIdx = null, fontBuf = {};
  function script(src) { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function () { no(new Error(src)); }; document.head.appendChild(s); }); }
  function libs() { if (!libP) { libP = script("vendor/pdf-lib.min.js").then(function () { return script("vendor/fontkit.umd.min.js"); }); libP.catch(function () { libP = null; }); } return libP; }
  // 조각의 마지막 글리프가 비어 있으면 fontkit이 파일 끝을 넘어 읽다 멈춘다. 끝에 0을 덧대 막는다
  function pad(b) { var u = new Uint8Array(b.byteLength + 16); u.set(new Uint8Array(b)); return u; }
  function getFont(f) { return fontBuf[f] || (fontBuf[f] = fetch("fonts/" + f).then(function (r) { if (!r.ok) throw new Error("글꼴 " + r.status); return r.arrayBuffer(); }).then(pad).catch(function (e) { delete fontBuf[f]; throw e; })); }
  var ORDER = { ko: ["KR", "NS", "SC", "JP"], zh: ["SC", "NS", "KR", "JP"], ja: ["JP", "NS", "KR", "SC"], ru: ["NS", "KR", "SC", "JP"] };
  function langOf(el) { if (el.closest("rt,.wl-r,.wr-p")) return "ru"; var c = el.closest("[lang]"), l = c && c.closest(".ppg") ? c.getAttribute("lang").slice(0, 2) : "ko"; return ORDER[l] ? l : "ko"; }

  async function makePdf(root, title) {
    await libs();
    var L = window.PDFLib, pdf = await L.PDFDocument.create(), used = {}, lost = new Set();
    pdf.registerFontkit(window.fontkit); pdf.setTitle(title);
    if (!fontIdx) fontIdx = await fetch("fonts/index.json", { cache: "no-cache" }).then(function (r) { return r.json(); });
    // fontkit의 layout은 글자를 다른 글리프로 바꾸는데(GSUB) 그 글리프는 폭·문자 표에 없어 자리가 밀린다. 글자마다 글리프를 직접 넣는다
    function direct(font) {
      var fk = font.embedder.font, gl = function (t) { return Array.from(t).map(function (c) { return fk.glyphForCodePoint(c.codePointAt(0)); }); };
      font.embedder.encodeText = function (t) { return L.PDFHexString.of(gl(t).map(function (g) { return ("000" + g.id.toString(16)).slice(-4); }).join("")); };
      font.widthOfTextAtSize = function (t, size) { return gl(t).reduce(function (a, g) { return a + g.advanceWidth; }, 0) / fk.unitsPerEm * size; };
      return font;
    }
    async function fontFor(ch, lang, bold) {
      var w = bold ? 700 : 400; if (ch === "·") lang = "ko";   // 중국어 글꼴의 가운뎃점은 한 글자 폭이다
      for (var i = 0; i < 4; i++) for (var j = 0; j < fontIdx.length; j++) {
        var f = fontIdx[j];
        if (f.fam === ORDER[lang][i] && f.w === w && f.chars.indexOf(ch) >= 0) return used[f.f] || (used[f.f] = direct(await pdf.embedFont(await getFont(f.f), { subset: false })));
      }
      return null;
    }
    function color(s) { var m = String(s).match(/rgba?\(([^)]+)\)/), v = m && m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return !v || (v.length > 3 && v[3] === 0) ? null : L.rgb(v[0] / 255, v[1] / 255, v[2] / 255); }
    var range = document.createRange(), pages = root.querySelectorAll(".ppg");
    for (var p = 0; p < pages.length; p++) {
      var pr = pages[p].getBoundingClientRect(), k = PW / pr.width, page = pdf.addPage([PW, PH]);
      var X = function (x) { return (x - pr.left) * k; }, Y = function (y) { return PH - (y - pr.top) * k; };
      pages[p].querySelectorAll("*").forEach(function (el) {
        var cs = getComputedStyle(el), r = el.getBoundingClientRect(); if (cs.display === "inline" || (!r.width && !r.height)) return;
        [["Top", r.left, r.top, r.width, 0], ["Bottom", r.left, r.bottom, r.width, 0], ["Left", r.left, r.bottom, 0, r.height], ["Right", r.right, r.bottom, 0, r.height]].forEach(function (s) {
          var w = parseFloat(cs["border" + s[0] + "Width"]) * 0.75, c = color(cs["border" + s[0] + "Color"]);
          if (!(w > 0) || cs["border" + s[0] + "Style"] === "none" || !c) return;
          page.drawRectangle({ x: X(s[1]) - (s[0] === "Right" ? w : 0), y: Y(s[2]) - (s[0] === "Top" ? w : 0), width: s[3] ? s[3] * k : w, height: s[4] ? s[4] * k : w, color: c });
        });
      });
      var tw = document.createTreeWalker(pages[p], NodeFilter.SHOW_TEXT), node;
      while ((node = tw.nextNode())) {
        var t = node.nodeValue; if (!t.trim()) continue;
        var el = node.parentElement, cs = getComputedStyle(el), size = parseFloat(cs.fontSize) * 0.75, bold = +cs.fontWeight >= 600, lg = langOf(el), col = color(cs.color);
        var asc = lg === "ru" ? 1069 / 1362 : 1160 / 1448, run = "", rf = null, sx = 0, sr = 0, ry = 0;
        var flush = function () {
          if (run.trim()) {
            var fw = rf.widthOfTextAtSize(run, size), sq = fw > 0 ? (sr - sx) / fw * 100 : 100; if (!(sq > 85 && sq < 110)) { sx += (sr - sx - fw) / 2; sq = 100; }   // 자리와 폭이 많이 다르면 늘리지 않고 가운데에 놓는다
            page.pushOperators(L.pushGraphicsState(), L.setCharacterSqueeze(sq)); page.drawText(run, { x: sx, y: ry, size: size, font: rf, color: col }); page.pushOperators(L.popGraphicsState());
          }
          run = "";
        };
        for (var i = 0; i < t.length;) {
          var cp = t.codePointAt(i), n = cp > 0xFFFF ? 2 : 1, ch = t.slice(i, i + n);
          if (ch === ACUTE) {   // 강세: 앞 글자 가운데 위에 짧은 빗금으로 그린다(PDF 글꼴은 결합 부호 자리를 못 맞춘다)
            range.setStart(node, i - 1); range.setEnd(node, i + 1); var ar = range.getBoundingClientRect(), up = /[А-ЯЁ]/.test(t.charAt(i - 1)), mx = X(ar.left + ar.width / 2), my = ry + size * (up ? 0.76 : 0.6);
            page.drawLine({ start: { x: mx - size * 0.05, y: my }, end: { x: mx + size * 0.08, y: my + size * 0.15 }, thickness: size * 0.065, color: col }); i++; continue;
          }
          range.setStart(node, i); range.setEnd(node, i + n); i += n;
          var rc = Array.from(range.getClientRects()).find(function (q) { return q.width > 0; }); if (!rc) { flush(); continue; }
          var f = ch.trim() ? await fontFor(ch, lg, bold) : (ch === " " ? rf : null), x = X(rc.left), base = Y(rc.top + rc.height * asc);
          if (!f) { flush(); if (ch.trim()) lost.add(ch); continue; }
          if (run && f === rf && Math.abs(base - ry) < 0.4 && Math.abs(x - sr) < 0.7) { run += ch; sr = X(rc.right); }
          else { flush(); run = ch; rf = f; sx = x; sr = X(rc.right); ry = base; }
        }
        flush();
      }
    }
    if (lost.size) console.warn("PDF 글꼴에 없는 글자: " + Array.from(lost).join(""));
    return { bytes: await pdf.save(), lost: Array.from(lost), pages: pages.length };
  }

  // ---------- 화면 ----------
  var CSS = ".ppg{position:relative;width:595.3pt;height:841.9pt;background:#fff;color:#000;overflow:hidden;font:400 9.5pt/1.65 'Noto Sans KR','Noto Sans',sans-serif;border:1px solid #cdd1d7;margin:0 0 14px;box-sizing:content-box;word-break:keep-all;overflow-wrap:anywhere;-webkit-text-size-adjust:none;text-size-adjust:none}" +
    ".ppg{text-spacing-trim:space-all}.ppg *{box-sizing:border-box}.ppg [lang='zh-CN']{font-family:'Noto Sans SC','Noto Sans','Noto Sans KR';word-break:normal}.ppg [lang=ja]{font-family:'Noto Sans JP','Noto Sans','Noto Sans KR';word-break:normal}.ppg [lang=ru]{font-family:'Noto Sans','Noto Sans KR'}.ppg rt,.wl-r,.wr-p{font-family:'Noto Sans','Noto Sans JP','Noto Sans KR'!important}.ppg ruby{ruby-align:center}.ppg rt{font-size:5pt;color:#444}" +
    ".pbody{position:absolute;left:42.5pt;top:38pt;width:510.2pt}.ptitle{text-align:center;border-bottom:1.75pt solid #1F4E79;padding-bottom:6pt;margin-bottom:10pt}.pt-s{font-size:10pt}.pt-t{font-size:17pt;font-weight:700;line-height:1.5}.pt-k{font-size:12pt;font-weight:700}" +
    ".pcols{position:relative;display:flex;justify-content:space-between}.pcol{width:" + CW + "pt}.psep{position:absolute;left:255pt;top:0;bottom:0;border-left:.5pt solid #000}.pfoot{position:absolute;left:42.5pt;width:510.2pt;bottom:18pt;display:flex;justify-content:space-between;font-size:8pt;color:#595959}.pfoot b{font-weight:400}" +
    ".pblk{padding-bottom:7pt}.ph{font-weight:700;padding-top:4pt}.ph2{font-weight:700}.pq{display:flex;align-items:baseline}.pn{flex:none;width:20pt;font-weight:700}.pb{flex:1;min-width:0}.p1{display:flex;gap:8pt;align-items:flex-end}.p1>span{flex:0 1 auto;max-width:62%}.p1 .pl{flex:1}.pl{border-bottom:.5pt solid #777;height:19pt}.pw{font-size:11pt}.pc{color:#1F4E79;font-size:10.5pt}" +
    ".po{padding-top:2pt}.po>div{display:flex}.pi{flex:none;width:15pt}.pk{color:#444}.pe{font-size:8.5pt;color:#333}.pp{font-size:10.5pt;line-height:1.8;text-indent:9pt}.wl{display:flex;border-bottom:.5pt solid #ccc;padding-bottom:4pt}.wl .pn{font-weight:400;color:#777;font-size:8pt;padding-top:3pt}.wl-w{width:98pt;font-size:12pt;line-height:1.4}.wl-r{font-size:8pt;line-height:1.4;color:#666}.wl-m{flex:1;padding-top:2pt}" +
    ".wr-h{font-size:9pt}.grid{display:flex;flex-wrap:wrap;width:243pt;border-left:.5pt solid #888;border-top:.5pt solid #888}.cell{position:relative;width:26.9pt;height:26.9pt;border-right:.5pt solid #888;border-bottom:.5pt solid #888;text-align:center;font-size:19pt;line-height:26pt;color:#b4b8be}.cell i{position:absolute;left:0;right:0;top:50%;border-top:.5pt solid #e0e2e6}.cell u{position:absolute;top:0;bottom:0;left:50%;border-left:.5pt solid #e0e2e6}.cell span{position:relative}" +
    ".rl{border-bottom:.5pt solid #888;height:25pt;font-size:16pt;line-height:25pt;color:#b4b8be;white-space:pre;overflow:hidden}" +
    ".pform{display:grid;grid-template-columns:auto 1fr;gap:10px 16px;align-items:center;max-width:520px;margin:14px 0}.pform select,.pform input{font:inherit;padding:6px 8px;border:1px solid var(--line-2);border-radius:4px;background:var(--surface);color:var(--ink)}.pform .seg{margin:0}.pform>div{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.pview{overflow:hidden;margin-top:16px}.pscale{transform-origin:0 0;width:595.3pt}" +
    "@media print{@page{size:A4;margin:0}body>*:not(#pprint){display:none!important}#pprint .ppg{border:0;margin:0;break-after:page}}";

  function view(lang) {
    if (!document.getElementById("pcss")) { var st = document.createElement("style"); st.id = "pcss"; st.textContent = CSS; document.head.appendChild(st); }
    var L = A.LBY[lang], c = A.courseOf(lang), ds = A.days(lang), app = document.getElementById("app");
    var nb = c && A.bNext(lang), o = Object.assign({ kind: "test", src: c ? "b" : "d", nw: 20, ns: 10, nr: 1 }, A.load("fl_print_" + lang, {}), { lang: lang, code: newCode(), face: "q" });
    if (!o.from) { o.from = 1; o.to = o.src === "b" && nb ? Math.max(1, nb.no - 1) : 1; }
    function list() { return o.src === "b" ? c.lessons.map(function (l) { return [l.no, l.no + "과 " + l.t]; }) : ds.map(function (d) { return [d.day, "Day " + d.day]; }); }
    function sel(id, items, v) { return '<select id="' + id + '">' + items.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === v ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join("") + "</select>"; }
    function seg(id, items, v) { return '<div class="seg" id="' + id + '">' + items.map(function (x) { return '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (x[0] === v) + '">' + x[1] + "</button>"; }).join("") + "</div>"; }
    function nums(a) { return a.map(function (x) { return [x, x ? x + "개" : "없음"]; }); }
    var blocks;
    function draw() {
      var it = list(), max = it[it.length - 1][0]; o.from = Math.min(o.from, max); o.to = Math.min(Math.max(o.to, o.from), max);
      app.innerHTML = '<nav class="crumb"><a href="#/">처음</a> / <a href="#/' + lang + '">' + esc(L.ko) + '</a> / <span>인쇄물</span></nav><section class="hero small"><h1>인쇄물 만들기</h1></section><div class="pform">' +
        "<span>종류</span>" + seg("pKind", Object.keys(KIND).map(function (k) { return [k, KIND[k]]; }), o.kind) +
        (c ? "<span>과정</span>" + seg("pSrc", [["b", "기초"], ["d", "회화"]], o.src) : "") +
        "<span>범위</span><div>" + sel("pFrom", it, o.from) + "부터 " + sel("pTo", it, o.to) + "까지</div>" +
        (o.kind === "test" ? "<span>단어</span><div>" + sel("pNw", nums([0, 10, 20, 30, 50]), o.nw) + "</div><span>" + (o.src === "b" ? "문장" : "문법") + "</span><div>" + sel("pNs", nums([0, 5, 10, 20]), o.ns) + "</div>" + (o.src === "d" ? "<span>독해</span><div>" + sel("pNr", nums([0, 1, 2]), o.nr) + "</div>" : "") +
          '<span>판</span><div><input id="pCode" value="' + o.code + '" size="5" maxlength="6" aria-label="판 번호"><button type="button" class="btn ghost sm" id="pNew">새로 뽑기</button></div>' : "") + "</div>" +
        '<div class="row-actions">' + (o.kind === "test" ? '<button type="button" class="btn" data-pdf="q">문제지 PDF</button><button type="button" class="btn" data-pdf="a">답지 PDF</button>' : '<button type="button" class="btn" data-pdf="q">PDF 받기</button>') + '<button type="button" class="btn ghost" id="pPrint">인쇄</button></div><p class="hint" id="pMsg" role="status"></p>' +
        (o.kind === "test" ? seg("pFace", [["q", "문제지"], ["a", "답지"]], o.face) : "") + '<div class="pview"><div class="pscale" id="pPages"></div></div>';
      function on(id, k, num) { var e = document.getElementById(id); if (e) e.onchange = function () { o[k] = num ? +e.value : e.value.toUpperCase(); if (k === "from" && o.to < o.from) o.to = o.from; keep(); draw(); }; }
      on("pFrom", "from", 1); on("pTo", "to", 1); on("pNw", "nw", 1); on("pNs", "ns", 1); on("pNr", "nr", 1); on("pCode", "code");
      [["pKind", "kind"], ["pSrc", "src"], ["pFace", "face"]].forEach(function (x) { var e = document.getElementById(x[0]); if (e) e.onclick = function (ev) { var b = ev.target.closest("[data-v]"); if (!b) return; o[x[1]] = b.getAttribute("data-v"); if (x[1] === "src") { o.from = 1; o.to = 1; } keep(); draw(); }; });
      var nw = document.getElementById("pNew"); if (nw) nw.onclick = function () { o.code = newCode(); draw(); };
      blocks = o.kind === "test" ? buildTest(o) : { q: (o.kind === "list" ? buildList : buildWrite)(o) };
      render(document.getElementById("pPages"), o.face);
      app.querySelectorAll("[data-pdf]").forEach(function (b) { b.onclick = function () { pdf(b, b.getAttribute("data-pdf")); }; });
      document.getElementById("pPrint").onclick = function () { fontsIn().then(function () { var d = document.createElement("div"); d.id = "pprint"; document.body.appendChild(d); render(d, o.kind === "test" ? o.face : "q"); window.onafterprint = function () { d.remove(); window.onafterprint = null; }; window.print(); }); };
      fit(); fontsIn().then(function () { var e = document.getElementById("pPages"); if (e) { render(e, o.face); fit(); } });   // 글꼴을 받으면 줄 나눔이 달라질 수 있다
    }
    function keep() { A.save("fl_print_" + lang, { kind: o.kind, src: o.src, from: o.from, to: o.to, nw: o.nw, ns: o.ns, nr: o.nr }); }
    function fontsIn() { var t = document.getElementById("pPages").textContent; return Promise.all(["KR", "SC", "JP", ""].reduce(function (a, f) { return a.concat([400, 700].map(function (w) { return document.fonts.load(w + ' 12px "Noto Sans' + (f ? " " + f : "") + '"', t).catch(function () {}); })); }, [])); }
    function name(f) { return L.ko + " " + (o.src === "b" ? "기초 " + o.from + (o.to > o.from ? "-" + o.to : "") + "과 " : "Day " + o.from + (o.to > o.from ? "-" + o.to : "") + " ") + (o.kind === "test" ? (f === "a" ? "답지" : "문제지") + " " + o.code : KIND[o.kind]); }
    function render(el, f) {
      if (o.kind !== "test") f = "q";
      layout(el, blocks[f].length ? blocks[f] : [{ h: "넣을 내용이 없습니다." }], head(o, o.kind === "test" ? (f === "a" ? "답지" : "문제지") : KIND[o.kind]), L.ko + " " + (o.kind === "test" ? (f === "a" ? "답지" : "문제지") + "　판 " + o.code : KIND[o.kind]));
    }
    function fit() { var v = app.querySelector(".pview"), s = document.getElementById("pPages"); if (!v) return; var z = Math.min(1, v.clientWidth / (PW / 0.75 + 2)); s.style.transform = "scale(" + z + ")"; v.style.height = s.offsetHeight * z + "px"; }
    window.onresize = function () { if (document.getElementById("pPages")) fit(); };
    async function pdf(b, f) {
      var msg = document.getElementById("pMsg"), old = b.textContent;
      if (b._file) { share(b._file); return; }
      if (location.protocol === "file:") { msg.textContent = "PDF 파일은 공개 사이트에서 받습니다. 여기서는 '인쇄'에서 PDF로 저장합니다."; return; }
      b.disabled = true; msg.textContent = "PDF를 만드는 중입니다.";
      var box = document.createElement("div"); box.style.cssText = "position:absolute;left:-20000px;top:0"; document.body.appendChild(box);
      try {
        await fontsIn(); render(box, f);
        var r = await makePdf(box, name(f)), file = new File([r.bytes], name(f) + ".pdf", { type: "application/pdf" });
        window.FL_PDF = { size: r.bytes.length, lost: r.lost, pages: r.pages };
        msg.textContent = r.pages + "쪽을 만들었습니다." + (r.lost.length ? " 글꼴에 없는 글자: " + r.lost.join(" ") : "");
        // 아이폰·아이패드 홈 화면 앱은 내려받기가 안 되므로 공유 창으로 넘긴다(누른 직후에만 열리므로 한 번 더 누른다)
        if (navigator.maxTouchPoints > 1 && navigator.canShare && navigator.canShare({ files: [file] })) { b._file = file; b.textContent = "저장하기"; b.disabled = false; return; }
        var a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      } catch (e) { console.error(e && e.stack || e); msg.textContent = "PDF를 만들지 못했습니다. (" + (e.message || e) + ")"; }
      finally { box.remove(); b.disabled = false; if (!b._file) b.textContent = old; }
    }
    function share(file) { navigator.share({ files: [file] }).catch(function () {}); }
    draw();
  }
  window.FL_PRINT = { view: view };
})();
