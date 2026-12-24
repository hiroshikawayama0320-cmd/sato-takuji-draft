/* 文章の改行を整える。
   HTML には言葉のまとまりごとに <wbr> が入っている。ここでは実際の画面幅で各まとまりの幅を測り、
   どこで折り返すと一番きれいかを選んで <br class="lb"> を入れる。画面幅や書体が変わったらやり直す。
   優先順位: 記号や1〜4文字だけの行を作らない > 会社名や短い「」の途中で折らない > 「。」「、」の後で折る > 行の長さをそろえる。
   収まりが悪いときは、字間、文字サイズの順に少しだけ詰める。 */
(function () {
  var BLOCK = 'main p,main li,main dt,main dd,main td,main h1,main h2,main h3,main small,main span,main a,main figcaption,main summary,main div,main ja-end';
  var MIN_LAST = 5;                         // 最終行に残す最少の文字数
  var MIN_FONT = 12.5;                      // これより小さくしない（px）
  var MARKS = /[\s\u2060、。，．・：；？！?!ー―～…「」『』（）【】“”‘’()／]/g;
  var busy = false;

  function count(s) { return s.replace(MARKS, '').length; }
  function isBlock(e) { return !/^(inline|contents|none)$/.test(getComputedStyle(e).display); }

  // 元の <br> で区切られた範囲ごとに、文字と折り返し候補を集める
  function segments(el) {
    var segs = [], seg = { items: [], wbr: [] }, item = { nodes: [], text: '' };
    function closeItem(w) { seg.items.push(item); if (w) seg.wbr.push(w); item = { nodes: [], text: '' }; }
    function closeSeg() { if (item.nodes.length) closeItem(); if (seg.items.length) segs.push(seg); seg = { items: [], wbr: [] }; item = { nodes: [], text: '' }; }
    (function walk(n) {
      for (var c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) { if (c.data.trim()) { item.nodes.push(c); item.text += c.data; } }
        else if (c.nodeType !== 1) continue;
        else if (c.tagName === 'WBR') { if (item.nodes.length) closeItem(c); }
        else if (c.tagName === 'BR') closeSeg();
        else if (c.tagName !== 'JA-END' && isBlock(c)) closeSeg();
        else walk(c);
      }
    })(el);
    closeSeg();
    return segs;
  }

  function widthOf(item) {
    var w = 0, r = document.createRange();
    item.nodes.forEach(function (n) {
      r.selectNodeContents(n);
      [].forEach.call(r.getClientRects(), function (q) { w += q.width; });
    });
    return w;
  }

  // この位置で折ることの悪さ（小さいほど良い）
  function breakCost(before, after) {
    var a = before.replace(/[\s\u2060]+$/, ''), z = a.slice(-1), h = after.replace(/^[\s\u2060]+/, '').charAt(0);
    if (/[。！？]/.test(z) || /[。！？][」』）]$/.test(a)) return -30;
    if (/[、，／]/.test(z)) return -9;
    if (/\u3000$/.test(before)) return -14;
    if (/\s$/.test(before) || /[」』）・～]/.test(z) || /[「『（]/.test(h)) return -3;
    if (/[\u3040-\u309f]/.test(z)) return 0;
    if (/^株式会社/.test(after)) return 40; // 長い会社名をどうしても折るなら「株式会社」の前
    return 90;                              // 会社名など、漢字やカタカナの続きの途中
  }

  // カギ括弧の中で折ることの悪さ。短い「」（）は丸ごと次の行へ送る
  function insideCost(seg, j) {
    var all = seg.items.map(function (x) { return x.text; }), at = all.slice(0, j).join('').length, text = all.join('');
    var open = -1, stack = [], i;
    for (i = 0; i < at; i++) {
      if (/[「『（]/.test(text[i])) stack.push(i);
      else if (/[」』）]/.test(text[i])) stack.pop();
    }
    if (!stack.length) return 0;
    open = stack[0];
    var depth = 0;
    for (i = open; i < text.length; i++) {
      if (/[「『（]/.test(text[i])) depth++;
      else if (/[」』）]/.test(text[i]) && !--depth) break;
    }
    return i - open > 18 ? 12 : /[「『（]/.test(text[at]) ? 30 : 60;   // 中の「」の前なら少し許す
  }

  // 全部の組み合わせから、合計の悪さが最小になる折り方を選ぶ
  function choose(seg, widths, W, first) {
    var n = seg.items.length, best = [{ c: 0, p: -1 }], i, j, inside = seg.inside || (seg.inside = seg.items.map(function (x, k) { return k ? insideCost(seg, k) : 0; }));
    for (j = 1; j <= n; j++) {
      best[j] = { c: Infinity, p: -1 };
      var w = 0, t = '';
      for (i = j - 1; i >= 0; i--) {
        w += widths[i]; t = seg.items[i].text + t;
        var room = W - (i === 0 ? first : 0);
        if (w > room + 0.5) break;
        var rest = Math.max(0, 1 - w / room), len = count(t), c = 12;
        if (j < n) {
          c += 110 * rest * rest + breakCost(t, seg.items[j].text) + inside[j];
          if (len < MIN_LAST) c += len < 3 ? 420 : 160;
          var tail = t.replace(/[\s\u2060]+$/, '').split(/[。！？]/).pop();
          if (tail && tail !== t.trim() && count(tail) < 4 && !/、$/.test(tail)) c += 70;   // 「。この」のような行末の切れ端
        } else if (i > 0) {
          if (len < MIN_LAST) c += len === MIN_LAST - 1 ? 120 : 200 + 60 * (MIN_LAST - len);
          else if (rest > 0.7) c += 18;
        }
        if (best[i].c + c < best[j].c) best[j] = { c: best[i].c + c, p: i };
      }
    }
    if (best[n].c === Infinity) return null;
    var cuts = [];
    for (j = n; best[j].p > 0; j = best[j].p) cuts.push(best[j].p);
    return { cost: best[n].c, cuts: cuts.reverse() };
  }

  function clear(el) {
    [].forEach.call(el.querySelectorAll('br.lb'), function (b) { b.remove(); });
    el.classList.remove('lb-on', 'lb-m'); el.style.fontSize = el.style.letterSpacing = '';
  }

  function innerWidth(el) {
    var s = getComputedStyle(el);
    return el.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth);
  }

  // 読み取りをまとめて行ってから書き込む
  function plan(el) {
    var segs = segments(el);
    if (!segs.some(function (s) { return s.wbr.length; })) return null;
    var W = innerWidth(el);
    if (W < 40) return null;
    return { el: el, segs: segs, W: W };
  }

  function solve(p) {
    var el = p.el, bad = 0, out = [], left = el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft) + parseFloat(getComputedStyle(el).borderLeftWidth);
    p.segs.forEach(function (s, k) {
      var ws = s.items.map(widthOf), first = 0;
      if (k === 0) { var r = document.createRange(); r.selectNodeContents(s.items[0].nodes[0]); first = Math.max(0, r.getBoundingClientRect().left - left); }
      var a = choose(s, ws, p.W, first);
      if (!a) { bad += 1000; out.push(null); return; }
      var b = [0].concat(a.cuts, s.items.length);
      for (var i = 1; i < b.length && b.length > 2; i++) {
        var t = s.items.slice(b[i - 1], b[i]).map(function (x) { return x.text; }).join('');
        if (count(t) < MIN_LAST) bad += 100;
        if (i < b.length - 1 && breakCost(t, s.items[b[i]].text) > 0) bad += 20;
        if (i < b.length - 1 && s.inside[b[i]] > 20) bad += 20;
      }
      out.push(a.cuts);
    });
    return { bad: bad, cuts: out };
  }

  function fit(list) {
    if (busy) return;
    busy = true;
    var els = [].filter.call(list || document.querySelectorAll(BLOCK), function (e) { return e.offsetParent !== null && isBlock(e) && !/flex|grid/.test(getComputedStyle(e).display) && !e.closest('form dt,button,.side'); });
    els.forEach(clear);
    var plans = els.map(plan).filter(Boolean);
    plans.forEach(function (p) { p.el.classList.add('lb-on', 'lb-m'); });
    plans.forEach(function (p) {
      var el = p.el, s = getComputedStyle(el), size = parseFloat(s.fontSize), space = parseFloat(s.letterSpacing) || 0;
      var r = solve(p);
      if (r.bad) {
        var best = r, opt = null, tries = [[1, 0.5], [1, 0]];
        // 本文の段落は字間だけ。見出しや短い文は文字サイズも最大12%まで
        if (!/^(P|LI)$/.test(el.tagName) || el.textContent.length < 40) tries.push([0.96, 0], [0.92, 0], [0.88, 0]);
        if (r.bad >= 1000) tries.push([0.84, 0], [0.8, 0]);   // 一語が幅に収まらないとき
        for (var i = 0; i < tries.length && best.bad; i++) {
          var fs = size * tries[i][0];
          if (tries[i][0] < 1 && fs < MIN_FONT) break;
          el.style.letterSpacing = space * tries[i][1] + 'px';
          el.style.fontSize = tries[i][0] < 1 ? fs + 'px' : '';
          var q = solve(p);
          if (q.bad < best.bad) { best = q; opt = tries[i]; }
        }
        el.style.letterSpacing = opt ? space * opt[1] + 'px' : '';
        el.style.fontSize = opt && opt[0] < 1 ? size * opt[0] + 'px' : '';
        r = best;
      }
      p.r = r;
    });
    plans.forEach(function (p) {
      p.el.classList.remove('lb-m');
      if (p.r.cuts.indexOf(null) >= 0) { p.el.classList.remove('lb-on', 'lb-m'); return; }   // 収まらない語があるときはCSSの折り返しに任せる
      p.segs.forEach(function (s, k) {
        p.r.cuts[k].forEach(function (c) { var b = document.createElement('br'); b.className = 'lb'; s.wbr[c - 1].after(b); });
      });
    });
    busy = false;
  }

  var timer, last = 0;
  function later() { clearTimeout(timer); timer = setTimeout(function () { fit(); }, 60); }
  window.fitLines = fit;
  fit();
  last = document.documentElement.clientWidth;
  addEventListener('resize', function () { var w = document.documentElement.clientWidth; if (w !== last) { last = w; later(); } });
  if (document.fonts) { document.fonts.ready.then(later); document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', later); }
  document.addEventListener('toggle', later, true);
  document.addEventListener('change', later);
  document.addEventListener('click', function (e) { if (e.target.closest('.tabs button')) later(); });
})();
