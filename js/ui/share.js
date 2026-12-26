/* PX.ui.share: share cards, the share sheet and same-seed friend challenges (PLAN §7, §9).

   card(opts) → Promise<HTMLCanvasElement>   a card drawn on a 2D canvas in the app's look
     opts: { title, lines: [..], footer, kind: 'session' | 'daily' | 'check' | 'level' | 'challenge', or the game
             layer's 'grade' | 'climb' | 'reach' | 'atlas' | 'startnow' (v1.2: each draws its own picture from
             opts.pic, see PICS below), size: 'wide' (1200 × 630, default) | 'square' (1080 × 1080), theme:
             'light' | 'dark' (default: what the app shows), label (replaces the kind's label, e.g. 'Daily #12'),
             marks: [1, 0, …] (a row of right/wrong squares, Daily), ruler: { value, lo, hi } (level), pic }
     Every card carries "Parallax" and "Built by the Chimera community · discord.gg/chmr" (CARD_LINE),
     and the nickname the player typed in Settings, if any: the only name a card ever shows
     (opts.nickname overrides the setting; false leaves it out).
   open(opts) → close    the share sheet: the card as a picture, the size, Share… (the device's own
     share sheet with the picture and the text, where Web Share with files exists), Download PNG
     (blocked in sandboxed previews, which then say how to save the picture), Copy text, and the Chimera
     Discord link with its address and Copy. opts as card(), plus text (the text to copy; default
     title, lines, footer and the Chimera line) and filename.
   text(opts) → the text a card stands for (cards are pictures; the sheet always offers the text).
     Every share text ends with CHIMERA_LINE (PX.ui.chimera.LINE, with the full https address): a
     text given in opts.text that lacks the address gets the line added. The nickname, when there
     is one, goes in as "Played by <nickname>".
   nickname() → the trimmed nickname from Settings, or ''

   challenge: codes for "play the same items as me" (a seed and the settings, never a score)
     create({ exId, params, n }) → { code, exId, params, seed, n }   n items (4–20, default 8)
     decode(text) → { ok: true, code, exId, def, params, seed, n } or { ok: false, error }
     seedAt(ch | code, i) → the seed of item i (shared seeds ≥ 2^31: never a training seed)
     route(ch) → the play route params { mode: 'free', exId, params, trials, challenge: code }
     play(text) → true when it started (router.go('play', route)), else false
     share(opts) → close   create() + the share sheet
     box(opts) → element   "Play a challenge": a field for a friend's code and a Play button
   Code format: PXC-<exercise number>[v<version>]-<settings>-<seed>-<items><check>, in Crockford
   base 32 (case-insensitive; O, I and L read as 0, 1, 1), e.g. PXC-02-3M-9F2K7QA-8T. */
(function (PX) {
  'use strict';

  var ui = PX.ui;
  var h = ui.h;
  var doc = window.document;
  var URL = 'https://discord.gg/chmr';
  // The text line (full address, CLAUDE.md rule 1) and the card's drawn line (short, so it fits
  // beside the card's footer at 1200 px).
  var CHIMERA_LINE = (PX.ui.chimera && PX.ui.chimera.LINE) || 'Built by the Chimera community on Discord: ' + URL;
  var CARD_LINE = 'Built by the Chimera community · discord.gg/chmr';
  var SIZES = { wide: [1200, 630], square: [1080, 1080] };
  var KIND = { session: 'Session', daily: 'Daily Challenge', check: 'Spatial Check', level: 'Level', challenge: 'Challenge',
    grade: 'Grade', climb: 'Weekly Climb', reach: 'Reach', atlas: 'Atlas', startnow: 'Start versus now' }; // v1.2: the game layer's kinds

  // The tokens of css/base.css, so a card looks the same whatever the page shows.
  var PAL = {
    light: { paper: '#F2F4F3', surface: '#FFFFFF', surface2: '#E9ECEA', ink: '#1A1D21', ink2: '#454B52', ink3: '#5D646C', rule: '#D3D8D5', ruleStrong: '#7B838A', signal: '#0B6A86', signalInk: '#FFFFFF', wash: '#E0EEF2', gridMinor: 'rgba(11,106,134,0.05)', gridMajor: 'rgba(11,106,134,0.11)', wrong: '#B33A2F', right: '#2A7239' },
    dark: { paper: '#1B1F23', surface: '#23282D', surface2: '#2C3237', ink: '#E6E8EA', ink2: '#B4BBC1', ink3: '#99A0A7', rule: '#394047', ruleStrong: '#79818A', signal: '#5CC6E0', signalInk: '#0B1A1F', wash: '#1B3B45', gridMinor: 'rgba(92,198,224,0.04)', gridMajor: 'rgba(92,198,224,0.09)', wrong: '#F48777', right: '#74C98A' },
  };
  var SANS = '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  var MONO = '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';

  function isDark() { try { return !!(PX.ui.app && PX.ui.app.isDark()); } catch (e) { return false; } }
  function sandboxed() { try { return !!(PX.ui.app && PX.ui.app.env && PX.ui.app.env.sandboxed); } catch (e) { return false; } }

  /* ---------- drawing ---------- */

  function fontsReady() {
    var f = doc.fonts;
    if (!f || typeof f.load !== 'function') return Promise.resolve();
    var all = ['600 64px "IBM Plex Sans"', '400 32px "IBM Plex Sans"', '500 24px "IBM Plex Mono"', '400 24px "IBM Plex Mono"'].map(function (x) {
      try { return f.load(x).then(null, function () { return null; }); } catch (e) { return Promise.resolve(); }
    });
    return Promise.race([Promise.all(all), new Promise(function (r) { window.setTimeout(r, 1500); })]);
  }

  // Lines of text that fit maxW, at most max lines (the last one shortened with an ellipsis). A no-break space keeps
  // its two words together.
  function wrap(ctx, text, maxW, max) {
    var words = String(text == null ? '' : text).split(/[^\S\u00a0]+/).filter(Boolean), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (!cur || ctx.measureText(t).width <= maxW) cur = t;
      else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    if (lines.length > max) {
      lines = lines.slice(0, max);
      lines[max - 1] += ' …';
    }
    return lines.map(function (l) {
      while (l.length > 2 && ctx.measureText(l).width > maxW) l = l.slice(0, -2) + '…';
      return l;
    });
  }

  function grid(ctx, W, H, c) {
    var x, y;
    ctx.fillStyle = c.gridMinor;
    for (x = 0; x < W; x += 8) ctx.fillRect(x, 0, 1, H);
    for (y = 0; y < H; y += 8) ctx.fillRect(0, y, W, 1);
    ctx.fillStyle = c.gridMajor;
    for (x = 0; x < W; x += 40) ctx.fillRect(x, 0, 1, H);
    for (y = 0; y < H; y += 40) ctx.fillRect(0, y, W, 1);
  }

  function regMarks(ctx, W, H, inset, len, c) {
    ctx.strokeStyle = c.ink3;
    ctx.lineWidth = 2;
    [[inset, inset, 1, 1], [W - inset, inset, -1, 1], [inset, H - inset, 1, -1], [W - inset, H - inset, -1, -1]].forEach(function (m) {
      ctx.beginPath();
      ctx.moveTo(m[0] + m[2] * len, m[1]);
      ctx.lineTo(m[0], m[1]);
      ctx.lineTo(m[0], m[1] + m[3] * len);
      ctx.stroke();
    });
  }

  // The Parallax mark (app.js): a wire cube whose dashed back face is the front face seen again.
  function mark(ctx, x, y, s, c) {
    var k = s / 24;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.lineCap = 'round';
    ctx.strokeStyle = c.ink3; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(3.5, 8.5); ctx.lineTo(9.5, 3.5); ctx.moveTo(14.5, 8.5); ctx.lineTo(20.5, 3.5); ctx.moveTo(14.5, 19.5); ctx.lineTo(20.5, 14.5); ctx.stroke();
    ctx.strokeStyle = c.signal; ctx.lineWidth = 1.6;
    if (ctx.setLineDash) ctx.setLineDash([2.2, 1.8]);
    ctx.strokeRect(9.5, 3.5, 11, 11);
    if (ctx.setLineDash) ctx.setLineDash([]);
    ctx.fillStyle = c.paper; ctx.fillRect(3.5, 8.5, 11, 11);
    ctx.strokeStyle = c.ink; ctx.strokeRect(3.5, 8.5, 11, 11);
    ctx.restore();
  }

  // A row of squares: ✓ on signal for right, ✗ on an outline for wrong (shape, not colour alone).
  function marks(ctx, x, y, list, size, c) {
    var gap = Math.round(size * 0.28);
    list.forEach(function (v, i) {
      var x0 = x + i * (size + gap);
      ctx.lineWidth = 3;
      if (v) { ctx.fillStyle = c.signal; ctx.fillRect(x0, y, size, size); ctx.strokeStyle = c.signalInk; }
      else { ctx.fillStyle = c.surface; ctx.fillRect(x0, y, size, size); ctx.strokeStyle = c.ruleStrong; ctx.strokeRect(x0 + 1.5, y + 1.5, size - 3, size - 3); ctx.strokeStyle = c.ink2; }
      ctx.beginPath();
      if (v) { ctx.moveTo(x0 + size * 0.24, y + size * 0.53); ctx.lineTo(x0 + size * 0.43, y + size * 0.71); ctx.lineTo(x0 + size * 0.77, y + size * 0.31); }
      else { ctx.moveTo(x0 + size * 0.3, y + size * 0.3); ctx.lineTo(x0 + size * 0.7, y + size * 0.7); ctx.moveTo(x0 + size * 0.7, y + size * 0.3); ctx.lineTo(x0 + size * 0.3, y + size * 0.7); }
      ctx.stroke();
    });
    return list.length * (size + gap) - gap;
  }

  // The level ruler of the app: ticks every tenth, the value, and the likely range as brackets.
  function ruler(ctx, x, y, w, r, c, fs) {
    var hgt = 16, v = Math.max(0, Math.min(100, +r.value || 0));
    ctx.fillStyle = c.surface2; ctx.fillRect(x, y, w, hgt);
    ctx.fillStyle = c.rule;
    for (var i = 1; i < 10; i++) ctx.fillRect(Math.round(x + w * i / 10), y, 2, hgt);
    ctx.fillStyle = c.signal; ctx.fillRect(x, y, w * v / 100, hgt);
    if (isFinite(r.lo) && isFinite(r.hi)) {
      var a = x + w * Math.max(0, r.lo) / 100, b = x + w * Math.min(100, r.hi) / 100;
      ctx.strokeStyle = c.ink2; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a, y - 6); ctx.lineTo(a, y + hgt + 6); ctx.moveTo(b, y - 6); ctx.lineTo(b, y + hgt + 6);
      ctx.moveTo(a, y + hgt / 2); ctx.lineTo(b, y + hgt / 2); ctx.stroke();
    }
    ctx.fillStyle = c.ink3; ctx.font = '400 ' + fs + 'px ' + MONO; ctx.textBaseline = 'top';
    ctx.fillText('1', x, y + hgt + 12);
    ctx.textAlign = 'right'; ctx.fillText('100', x + w, y + hgt + 12); ctx.textAlign = 'left';
    return hgt + 12 + fs;
  }

  /* ---------- the game layer's pictures (v1.2, PLAN milestone 5: cards at the high points) ----------
     One painter per kind, drawn in ink and the right-answer green: celebrations never use the accent (the
     stimulus target colour, CLAUDE.md rule 11). paint(ctx, x, y, w, room, pic, c, sq) draws within w × room and
     returns the height it used. The data (opts.pic):
       grade     { grade 1–10, best }                  ten segments, one per grade; the best block's level marked
       climb     { height, rungs, notches: [r], best }   the Climb's ruled scale: the run, its notches, this week's best
       reach     { max, parts: [best levels] }          the sum as a gauge, one segment per exercise
       atlas     { cols, rows, cells: { 'i.j': 1 tried | 2 handled } }   the survey sheet's grid
       startnow  { rows: [[name, from, to]] }           per exercise its first settled level and now, on 1–100 */
  function isFiniteNum(x) { return typeof x === 'number' && isFinite(x); }
  function tri(ctx, x, y, s, fill, up) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    if (up) { ctx.moveTo(x - s / 2, y + s); ctx.lineTo(x + s / 2, y + s); ctx.lineTo(x, y); } else { ctx.moveTo(x - s / 2, y); ctx.lineTo(x + s / 2, y); ctx.lineTo(x, y + s); }
    ctx.closePath();
    ctx.fill();
  }
  function ends(ctx, x, w, y, a, b, fs, c) { // the scale's two end labels, under it
    ctx.font = '400 ' + fs + 'px ' + MONO; ctx.fillStyle = c.ink3; ctx.textBaseline = 'top';
    ctx.fillText(a, x, y);
    ctx.textAlign = 'right'; ctx.fillText(b, x + w, y); ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  var PICS = {
    grade: function (ctx, x, y, w, room, p, c, sq) {
      var g = Math.max(1, Math.min(10, Math.round(p.grade) || 1)), hgt = sq ? 30 : 22, fs = sq ? 24 : 20, seg = w / 10, top = y + (sq ? 18 : 14);
      for (var i = 0; i < 10; i++) {
        ctx.fillStyle = i + 1 === g ? c.ink : c.surface2;
        ctx.fillRect(Math.round(x + i * seg) + 2, top, Math.round(seg) - 4, hgt);
      }
      if (isFiniteNum(p.best)) tri(ctx, x + w * (Math.max(1, Math.min(100, p.best)) - 0.5) / 100, top - (sq ? 16 : 13), sq ? 14 : 11, c.right, false);
      ctx.font = '500 ' + fs + 'px ' + MONO; ctx.textBaseline = 'top'; ctx.textAlign = 'center';
      for (i = 0; i < 10; i++) { ctx.fillStyle = i + 1 === g ? c.ink : c.ink3; ctx.fillText(String(i + 1), x + (i + 0.5) * seg, top + hgt + 8); }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      return top - y + hgt + 8 + fs;
    },
    climb: function (ctx, x, y, w, room, p, c, sq) {
      var n = Math.max(1, Math.round(p.rungs) || 20), step = w / n, fs = sq ? 24 : 20, base = y + (sq ? 30 : 24);
      function X(r) { return x + Math.max(0, Math.min(n, r)) * step; }
      ctx.fillStyle = c.ruleStrong; ctx.fillRect(x, base, w, 2);
      for (var r = 0; r <= n; r++) ctx.fillRect(Math.round(X(r)) - 1, base, 2, r % 5 ? 9 : 16);
      var hgt = Math.max(0, Math.min(n, Math.round(p.height) || 0));
      if (hgt > 0) { ctx.fillStyle = c.ink; ctx.fillRect(x, base - 7, X(hgt) - x, 8); }
      tri(ctx, X(hgt), base - (sq ? 26 : 22), sq ? 16 : 13, c.ink, false);
      (Array.isArray(p.notches) ? p.notches : []).forEach(function (v) { if (isFiniteNum(v)) tri(ctx, X(v), base + 19, sq ? 12 : 10, c.ink2, true); });
      if (isFiniteNum(p.best) && p.best > 0) {
        ctx.fillStyle = c.right;
        for (var d = base - 20; d < base + 16; d += 6) ctx.fillRect(Math.round(X(p.best)) - 1, d, 3, 3);
      }
      ends(ctx, x, w, base + 34, '0', String(n), fs, c);
      return base + 34 + fs - y;
    },
    reach: function (ctx, x, y, w, room, p, c, sq) {
      var max = p.max > 0 ? p.max : 100, hgt = sq ? 30 : 22, fs = sq ? 24 : 20, at = x, top = y + 4;
      ctx.fillStyle = c.surface2; ctx.fillRect(x, top, w, hgt);
      (Array.isArray(p.parts) ? p.parts : []).forEach(function (v, i) {
        var pw = isFiniteNum(v) && v > 0 ? w * v / max : 0;
        if (!pw) return;
        ctx.fillStyle = i % 2 ? c.ink2 : c.ink; ctx.fillRect(at, top, Math.min(pw, x + w - at), hgt);
        at += pw;
      });
      ctx.fillStyle = c.ink3;
      for (var k = 0; k <= max; k += 100) ctx.fillRect(Math.round(x + (w - 2) * k / max), top + hgt + 2, 2, k % 500 ? 6 : 12);
      ends(ctx, x, w, top + hgt + 18, '0', String(max), fs, c);
      return top - y + hgt + 18 + fs;
    },
    atlas: function (ctx, x, y, w, room, p, c, sq) {
      var cols = Math.max(1, Math.round(p.cols) || 1), rows = Math.max(1, Math.round(p.rows) || 1), gap = sq ? 6 : 4;
      var cell = Math.max(8, Math.floor(Math.min((w + gap) / cols, (room + gap) / rows, sq ? 76 : 44)) - gap), cells = p.cells || {};
      for (var j = 0; j < rows; j++) {
        for (var i = 0; i < cols; i++) {
          var x0 = x + i * (cell + gap), y0 = y + (rows - 1 - j) * (cell + gap), st = cells[i + '.' + j];
          ctx.strokeStyle = c.rule; ctx.lineWidth = 2; ctx.strokeRect(x0 + 1, y0 + 1, cell - 2, cell - 2);
          if (st === 2) { ctx.fillStyle = c.ink; var m = Math.round(cell * 0.18); ctx.fillRect(x0 + m, y0 + m, cell - 2 * m, cell - 2 * m); }
          else if (st === 1) { ctx.strokeStyle = c.ink2; ctx.lineWidth = sq ? 3 : 2; ctx.beginPath(); ctx.arc(x0 + cell / 2, y0 + cell / 2, cell * 0.28, 0, 2 * Math.PI); ctx.stroke(); }
        }
      }
      return rows * (cell + gap) - gap;
    },
    startnow: function (ctx, x, y, w, room, p, c, sq) {
      // as many rows as fit at a readable size (a wide card about three, a square one five; the text lists them all)
      var fit = Math.max(1, Math.floor(room / (sq ? 56 : 36)));
      var list = (Array.isArray(p.rows) ? p.rows : []).slice(0, Math.min(5, fit)), n = Math.max(1, list.length);
      var rh = Math.max(30, Math.min(sq ? 72 : 46, Math.floor(room / n))), fs = Math.max(20, Math.min(sq ? 30 : 26, rh - 12));
      var nameW = Math.round(w * 0.27), numW = Math.round(w * 0.17), tx = x + nameW, tw = w - nameW - numW;
      function L(v) { return tx + tw * (Math.max(1, Math.min(100, v)) - 0.5) / 100; }
      list.forEach(function (r, i) {
        var cy = y + i * rh + rh / 2, from = +r[1], to = +r[2];
        ctx.font = '400 ' + fs + 'px ' + SANS; ctx.fillStyle = c.ink2; ctx.textBaseline = 'middle';
        ctx.fillText(wrap(ctx, String(r[0]), nameW - 16, 1)[0] || '', x, cy);
        ctx.fillStyle = c.rule; ctx.fillRect(tx, cy - 1, tw, 2);
        if (isFiniteNum(from) && isFiniteNum(to)) {
          ctx.fillStyle = c.ink; ctx.fillRect(Math.min(L(from), L(to)), cy - 2, Math.abs(L(to) - L(from)), 4);
          ctx.strokeStyle = c.ink3; ctx.lineWidth = 2; ctx.fillStyle = c.paper;
          ctx.beginPath(); ctx.arc(L(from), cy, fs * 0.3, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
          ctx.fillStyle = c.ink; ctx.beginPath(); ctx.arc(L(to), cy, fs * 0.3, 0, 2 * Math.PI); ctx.fill();
          ctx.font = '500 ' + fs + 'px ' + MONO; ctx.textAlign = 'right'; ctx.fillStyle = c.ink;
          ctx.fillText(from + ' → ' + to, x + w, cy); ctx.textAlign = 'left';
        }
        ctx.textBaseline = 'alphabetic';
      });
      return list.length * rh;
    },
  };

  function draw(canvas, o) {
    var size = SIZES[o.size] || SIZES.wide, W = size[0], H = size[1], sq = o.size === 'square';
    var c = PAL[o.theme === 'dark' || (o.theme !== 'light' && isDark()) ? 'dark' : 'light'];
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var M = sq ? 96 : 72, maxW = W - 2 * M;
    ctx.fillStyle = c.paper; ctx.fillRect(0, 0, W, H);
    grid(ctx, W, H, c);
    regMarks(ctx, W, H, 28, 28, c);
    ctx.textBaseline = 'alphabetic';
    // header: the mark, "Parallax", and what the card is
    mark(ctx, M - 4, M - 6, 52, c);
    ctx.fillStyle = c.ink; ctx.font = '600 38px ' + SANS;
    ctx.fillText('Parallax', M + 60, M + 32);
    var label = o.label || KIND[o.kind] || '';
    if (label) {
      ctx.font = '500 26px ' + MONO; ctx.fillStyle = c.ink3; ctx.textAlign = 'right';
      ctx.fillText(label, W - M, M + 30); ctx.textAlign = 'left';
    }
    // the nickname the player typed (the only name a card shows), under the label
    var nick = nickOf(o);
    if (nick) {
      ctx.font = '400 24px ' + SANS; ctx.fillStyle = c.ink2; ctx.textAlign = 'right';
      ctx.fillText(wrap(ctx, nick, maxW * 0.4, 1)[0] || '', W - M, M + 64); ctx.textAlign = 'left';
    }
    // footer: a hairline, the Chimera line, and the card's own footer
    var footY = H - M;
    ctx.fillStyle = c.ruleStrong; ctx.fillRect(M, footY - (sq ? 92 : 62), maxW, 2);
    ctx.font = '500 ' + (sq ? 30 : 27) + 'px ' + SANS; ctx.fillStyle = c.ink2;
    ctx.fillText(CARD_LINE, M, footY - (sq ? 44 : 14));
    if (o.footer) {
      ctx.font = '400 24px ' + MONO; ctx.fillStyle = c.ink3;
      if (sq) ctx.fillText(wrap(ctx, o.footer, maxW, 1)[0] || '', M, footY);
      else { ctx.textAlign = 'right'; ctx.fillText(wrap(ctx, o.footer, maxW * 0.32, 1)[0] || '', W - M, footY - 14); ctx.textAlign = 'left'; }
    }
    // body: title, an optional picture (marks or ruler), the lines
    var y = M + (sq ? 170 : 128), bottom = footY - (sq ? 120 : 90);
    var tSize = sq ? 76 : 62;
    ctx.font = '600 ' + tSize + 'px ' + SANS; ctx.fillStyle = c.ink;
    wrap(ctx, String(o.title || 'Parallax').replace('Hard mode', 'Hard\u00a0mode'), maxW, 2).forEach(function (l) { ctx.fillText(l, M, y + tSize * 0.8); y += tSize * 1.12; });
    y += sq ? 30 : 18;
    var lSize = sq ? 38 : 32, lh = lSize * 1.34;
    if (o.marks && o.marks.length) {
      var ms = Math.min(sq ? 96 : 64, Math.floor(maxW / (o.marks.length * 1.28)));
      marks(ctx, M, y, o.marks.slice(0, 20), ms, c);
      y += ms + (sq ? 44 : 30);
    } else if (o.ruler) {
      y += 6;
      y += ruler(ctx, M, y, maxW, o.ruler, c, sq ? 24 : 22) + (sq ? 40 : 26);
    } else if (o.pic && typeof o.pic === 'object' && Object.prototype.hasOwnProperty.call(PICS, o.kind)) {
      // the picture keeps room for the first line (on a square card the first three) below it
      var keep = Math.min((o.lines || []).length, sq ? 3 : 1) * (lh + (sq ? 10 : 4)), gapP = sq ? 36 : 22;
      try { y += PICS[o.kind](ctx, M, y, maxW, Math.max(40, bottom - y - keep - gapP), o.pic, c, sq) + gapP; } catch (e) { /* the lines say it */ }
    }
    ctx.font = '400 ' + lSize + 'px ' + SANS; ctx.fillStyle = c.ink2;
    (o.lines || []).some(function (line) {
      var parts = wrap(ctx, line, maxW, 2);
      for (var i = 0; i < parts.length; i++) {
        if (y + lh > bottom + lSize * 0.3) return true;
        ctx.fillText(parts[i], M, y + lSize * 0.8);
        y += lh;
      }
      y += sq ? 10 : 4;
      return false;
    });
    return canvas;
  }

  function card(opts) {
    var o = opts || {};
    return fontsReady().then(function () { return draw(doc.createElement('canvas'), o); });
  }

  // The nickname from Settings (≤ 24 characters, store.js), trimmed; '' when none.
  function nickname() {
    try {
      var s = PX.core.store.state.settings, n = s && typeof s.nickname === 'string' ? s.nickname.trim() : '';
      return n.slice(0, 24);
    } catch (e) { return ''; }
  }
  function nickOf(o) {
    if (o && o.nickname === false) return '';
    if (o && typeof o.nickname === 'string') return o.nickname.trim().slice(0, 24);
    return nickname();
  }

  // Every share text carries the community link in full (gap C7) and no name but the nickname.
  function text(o) {
    o = o || {};
    var out, nick = nickOf(o);
    if (typeof o.text === 'string' && o.text) {
      out = o.text.split('\n');
    } else {
      out = [o.title ? o.title : 'Parallax'].concat(o.lines || []);
      if (o.footer) out.push(o.footer);
    }
    var body = out.join('\n');
    if (nick && body.indexOf(nick) < 0) {
      // before the Chimera line when the text already ends with one
      var at = out.length && /discord\.gg\/chmr/.test(out[out.length - 1]) ? out.length - 1 : out.length;
      out.splice(at, 0, 'Played by ' + nick);
    }
    if (out.join('\n').indexOf(URL) < 0) {
      // a short-form line ("· discord.gg/chmr") becomes the full one; otherwise it is added
      var last = out.length - 1;
      if (last >= 0 && /^Built by the Chimera community\b.*discord\.gg\/chmr\s*$/.test(out[last])) out[last] = CHIMERA_LINE;
      else out.push(CHIMERA_LINE);
    }
    return out.join('\n');
  }

  /* ---------- the share sheet ---------- */

  function savePng(canvas, filename) {
    return new Promise(function (resolve) {
      function go(url, revoke) {
        var a = h('a', { href: url, download: filename, style: 'display:none' });
        doc.body.appendChild(a);
        a.click();
        window.setTimeout(function () {
          if (revoke) { try { window.URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }
          if (a.parentNode) a.parentNode.removeChild(a);
        }, 1500);
        resolve(true);
      }
      try {
        if (canvas.toBlob && window.URL && window.URL.createObjectURL) {
          canvas.toBlob(function (blob) {
            if (!blob) { resolve(false); return; }
            try { go(window.URL.createObjectURL(blob), true); } catch (e) { resolve(false); }
          }, 'image/png');
        } else go(canvas.toDataURL('image/png'), false);
      } catch (e) { resolve(false); }
    });
  }

  // The phone's own share sheet (Web Share with files: Safari 15+, Chrome on Android and some
  // desktops), with Discord in it; never in a sandboxed preview, where it is blocked.
  function canShareFiles() {
    try {
      var n = window.navigator;
      if (sandboxed() || !n || typeof n.share !== 'function' || typeof n.canShare !== 'function' || typeof window.File !== 'function') return false;
      return !!n.canShare({ files: [new window.File([new window.Blob(['x'], { type: 'image/png' })], 'parallax.png', { type: 'image/png' })] });
    } catch (e) { return false; }
  }

  function open(opts) {
    var o = opts || {}, K = PX.ui.kit, C = PX.ui.chimera;
    var size = o.size === 'square' ? 'square' : 'wide', canvas = null, close = null, file = null;
    var body = text(o);
    var filename = o.filename || ('parallax-' + (o.kind || 'card') + '-' + PX.util.fmtDate(Date.now()) + '.png');
    var img = h('img.px-share-img', { alt: body.replace(/\n/g, '. '), width: SIZES[size][0], height: SIZES[size][1] });
    var fig = h('div.px-share-fig', { 'data-size': size, 'aria-busy': 'true' }, img);
    var status = h('p.px-meta.px-share-status', { role: 'status', 'aria-live': 'polite' });
    var shareable = canShareFiles();
    function pngName() { return filename.replace(/\.png$/, '') + (size === 'square' ? '-square' : '') + '.png'; }

    function render() {
      fig.setAttribute('aria-busy', 'true');
      fig.setAttribute('data-size', size);
      file = null;
      return card({ title: o.title, lines: o.lines, footer: o.footer, kind: o.kind, size: size, theme: o.theme, label: o.label, marks: o.marks, ruler: o.ruler, pic: o.pic, nickname: o.nickname })
        .then(function (cv) {
          canvas = cv;
          try { img.src = cv.toDataURL('image/png'); } catch (e) { img.removeAttribute('src'); }
          img.width = cv.width; img.height = cv.height;
          fig.setAttribute('aria-busy', 'false');
          fig.setAttribute('data-ready', '1');
          // The file is made now, so a tap on Share calls the share sheet at once (it needs the tap's activation).
          if (shareable && cv.toBlob) {
            try { cv.toBlob(function (blob) { if (blob && canvas === cv) file = new window.File([blob], pngName(), { type: 'image/png' }); }, 'image/png'); } catch (e) { file = null; }
          }
          return cv;
        }, function (e) {
          fig.setAttribute('aria-busy', 'false');
          status.textContent = 'The picture could not be drawn here. The text below says the same.';
          if (window.console) console.warn('PX.ui.share: card failed', e);
          return null;
        });
    }

    var sizes = K.segmented({
      key: 'share-size', legend: 'Picture size', value: size,
      options: [{ value: 'wide', label: 'Wide 1200 × 630' }, { value: 'square', label: 'Square 1080 × 1080' }],
      onChange: function (v) { size = v; status.textContent = ''; render(); },
    });
    var parts = [fig, sizes];
    if (!sandboxed()) {
      var row = h('div.px-data-row.px-share-actions');
      if (shareable) {
        var sh = ui.button('Share…', { kind: 'primary', ariaLabel: 'Share the picture and the text' });
        sh.setAttribute('data-share', 'native');
        sh.addEventListener('click', function () {
          if (!file) { status.textContent = 'The picture is still being drawn. Try again in a moment.'; return; }
          var data = { files: [file], title: o.title || 'Parallax', text: body };
          try { if (!window.navigator.canShare(data)) data = { title: data.title, text: body }; } catch (e) { data = { title: data.title, text: body }; }
          var p;
          try { p = window.navigator.share(data); } catch (e) { p = Promise.reject(e); }
          Promise.resolve(p).then(function () { status.textContent = 'Shared.'; }, function (e) {
            status.textContent = e && e.name === 'AbortError' ? '' : 'Sharing did not work here. Download the picture or copy the text below.';
          });
        });
        row.appendChild(sh);
      }
      var dl = ui.button('Download PNG', { kind: shareable ? 'secondary' : 'primary' });
      dl.setAttribute('data-share', 'download');
      dl.addEventListener('click', function () {
        (canvas ? Promise.resolve(canvas) : render()).then(function (cv) { return savePng(cv, pngName()); })
          .then(function (ok) {
            status.textContent = ok ? 'Downloading the picture. Check your downloads folder.' :
              'The download was refused here. Right-click or long-press the picture to save it, or copy the text below.';
          });
      });
      row.appendChild(dl);
      row.appendChild(status);
      parts.push(row);
    } else {
      parts.push(h('div.px-notice.px-notice--warn', K.icon('warn'),
        h('span', 'Downloads are blocked in this preview. Right-click or long-press the picture to save it, or copy the text below.')));
    }
    var field = K.copyField(body, { rows: Math.min(6, body.split('\n').length + 1), label: 'Copy text', ariaLabel: 'Text of the share card' });
    field.button.setAttribute('data-share', 'copy');
    parts.push(h('div.px-share-text', h('p.px-setting-label', 'The text'), field));
    var copy = C.linkCopy({ label: 'Chimera Discord address' });
    parts.push(h('div.px-share-chimera',
      h('p', 'Share it in the Chimera Discord, where Parallax was built.'),
      C.joinLink({ kind: 'secondary', onClick: function () { C.nudgeIfBlocked(copy); } }),
      copy));
    close = ui.modal({ title: o.sheetTitle || 'Share', className: 'px-share', body: parts, actions: [{ label: 'Done', kind: 'secondary' }] });
    if (close.el) close.el.setAttribute('data-share-sheet', o.kind || '');
    render();
    return close;
  }

  /* ---------- friend challenges ---------- */

  var B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function b32(n) {
    n = Math.floor(n);
    if (!(n >= 0)) return '0';
    var s = '';
    do { s = B32.charAt(n % 32) + s; n = Math.floor(n / 32); } while (n > 0);
    return s;
  }
  function unb32(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var k = B32.indexOf(s.charAt(i));
      if (k < 0) return NaN;
      n = n * 32 + k;
    }
    return n;
  }
  function check(body) { return B32.charAt(PX.rng.hash('px-challenge-check', body) % 32); }
  function exNum(def) { var m = /(\d+)$/.exec(def.code || ''); return m ? ('0' + (+m[1])).slice(-2) : null; }

  function encode(ch) {
    var def = PX.ex.get(ch.exId);
    if (!def) throw new Error('PX.ui.share.challenge: unknown exercise ' + ch.exId);
    var v = def.version && def.version !== 1 ? 'V' + def.version : '';
    var body = 'PXC-' + exNum(def) + v + '-' + b32(PX.ex.paramsCode(def, ch.params)) + '-' + b32(ch.seed >>> 0) + '-' + ch.n;
    return body + check(body);
  }

  // Crockford reading: O is 0, I and L are 1.
  function norm(s) { return s.replace(/O/g, '0').replace(/[IL]/g, '1'); }

  function decode(textIn) {
    var t = String(textIn || '').toUpperCase();
    var m = /PXC\s*-\s*(\d{2})(?:V(\d+))?\s*-\s*([0-9A-Z]{1,12})\s*-\s*([0-9A-Z]{1,7})\s*-\s*(\d{1,2})([0-9A-Z])(?![0-9A-Z])/.exec(t);
    if (!m) return { ok: false, error: 'This does not look like a challenge code. Codes start with PXC-, like PXC-02-3M-9F2K7QA-8T.' };
    m[3] = norm(m[3]); m[4] = norm(m[4]); m[6] = norm(m[6]);
    var body = 'PXC-' + m[1] + (m[2] ? 'V' + m[2] : '') + '-' + m[3] + '-' + m[4] + '-' + m[5];
    if (check(body) !== m[6]) return { ok: false, error: 'This code has a typo: one of its letters or digits does not match. Copy it again.' };
    var def = null;
    PX.ex.list('train').forEach(function (d) { if (exNum(d) === m[1]) def = d; });
    if (!def) return { ok: false, error: 'This challenge uses an exercise that this version of Parallax does not have.' };
    if ((+m[2] || 1) !== (def.version || 1)) return { ok: false, error: 'This challenge was made with another version of ' + def.short + ', so its items would differ.' };
    var params, seed = unb32(m[4]), n = +m[5];
    try { params = PX.ex.decodeParams(def, unb32(m[3])); } catch (e) { params = null; }
    if (!params || PX.ex.validParams(def, params) !== true || !(seed >= 0 && seed <= 4294967295) || !(n >= 4 && n <= 20)) {
      return { ok: false, error: 'This code does not hold valid settings. Ask your friend to copy it again.' };
    }
    // 1.4 (def.excludes): settings this version never deals, so the challenge has no fair items to give
    if (PX.ex.excluded && PX.ex.excluded(def, params)) {
      return { ok: false, error: 'This challenge uses settings that ' + def.short + ' no longer deals, so it cannot be played. Ask your friend for a new code.' };
    }
    return { ok: true, code: body + m[6], exId: def.id, def: def, params: params, seed: seed, n: n };
  }

  function create(o) {
    var def = PX.ex.get(o && o.exId);
    if (!def) throw new Error('PX.ui.share.challenge.create: unknown exercise');
    var params = PX.util.deepCopy(o.params || {});
    def.dims.forEach(function (d) { if (typeof params[d.key] !== 'number') params[d.key] = 0; });
    if (def.variants && def.variants.indexOf(params.variant) < 0) params.variant = def.variants[0];
    Object.keys(params).forEach(function (k) { if (k !== 'variant' && !def.dims.some(function (d) { return d.key === k; })) delete params[k]; });
    if (PX.ex.nearestDealt) params = PX.ex.nearestDealt(def, params); // 1.4: never a code for a cell that is not dealt
    var seed = 0;
    try {
      var a = new Uint32Array(1);
      window.crypto.getRandomValues(a);
      seed = a[0];
    } catch (e) { seed = Math.floor(Math.random() * 4294967296) >>> 0; }
    var n = Math.max(4, Math.min(20, Math.round(o.n || 8)));
    var ch = { exId: def.id, params: params, seed: seed >>> 0, n: n };
    ch.code = encode(ch);
    return ch;
  }

  function seedAt(ch, i) {
    var c = typeof ch === 'string' ? decode(ch) : ch;
    if (!c || c.ok === false) return null;
    return PX.engine.select.sharedSeed(PX.rng.hash('px-challenge', c.seed >>> 0, i));
  }

  function route(ch) { return { mode: 'free', exId: ch.exId, params: PX.util.deepCopy(ch.params), trials: ch.n, challenge: ch.code }; }

  // Coming soon / unavailable: the Library's notice when it is loaded, else a toast.
  function blocked(def) {
    var X = PX.ui.exinfo;
    var why = X && X.unavailable ? X.unavailable(def) : (PX.ex.view(def.id) ? null : 'coming soon');
    if (!why) return false;
    if (X && X.explain) X.explain(def, why);
    else ui.toast(def.short + ' is coming soon: its screen is still being built.', { kind: 'info' });
    return true;
  }

  function play(textIn) {
    var c = decode(textIn);
    if (!c.ok || blocked(c.def)) return false;
    PX.core.router.go('play', route(c));
    return true;
  }

  function settingsLine(def, params) {
    var X = PX.ui.exinfo;
    if (X && X.paramsText) return X.paramsText(def, params);
    return def.dims.map(function (d) { return d.label + ' ' + d.levels[params[d.key]]; }).join(', ');
  }

  function challengeText(ch) {
    var def = PX.ex.get(ch.exId);
    return 'Parallax challenge: the same ' + ch.n + ' ' + (def ? def.short : ch.exId) + ' items I played. Paste this code into “Play a challenge” in the Library: ' + ch.code + '\n' + CHIMERA_LINE;
  }

  function shareChallenge(o) {
    var ch = create(o), def = PX.ex.get(ch.exId);
    var close = open({
      kind: 'challenge', label: 'Challenge', sheetTitle: 'Challenge a friend',
      title: 'Same ' + ch.n + ' ' + def.short + ' items, your turn',
      lines: [settingsLine(def, ch.params), 'Code: ' + ch.code, 'Paste it into “Play a challenge” in the Parallax Library.'],
      text: challengeText(ch),
      filename: 'parallax-challenge-' + def.id + '.png',
    });
    // v1.4: signed in to Parallax Online, the code can become a link where results show side by side (js/ui/boards.js)
    if (PX.ui.boards && typeof PX.ui.boards.challengeSheet === 'function') { try { PX.ui.boards.challengeSheet(close, ch); } catch (e) { /* the code works without it */ } }
    return close;
  }

  function box(opts) {
    var o = opts || {};
    var id = 'px-challenge-' + Math.floor(Math.random() * 1e9);
    var input = h('input.px-input.px-challenge-input', { id: id, type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'PXC-…', 'aria-describedby': id + '-hint' });
    var msg = h('p.px-challenge-msg', { role: 'status', 'aria-live': 'polite' });
    var btn = ui.button('Play', { kind: 'secondary' });
    btn.setAttribute('data-challenge', 'play');
    function go() {
      var c = decode(input.value);
      if (!c.ok) { msg.textContent = c.error; msg.className = 'px-challenge-msg is-error'; input.focus(); return; }
      msg.textContent = c.n + ' ' + c.def.short + ' items: ' + settingsLine(c.def, c.params) + '.';
      msg.className = 'px-challenge-msg';
      play(c.code);
    }
    btn.addEventListener('click', go);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    return h('div', { class: ['px-challenge', o.className], 'data-challenge-box': '' },
      h('label.px-setting-label', { for: id }, o.title || 'Play a challenge'),
      h('p.px-field-hint', { id: id + '-hint' }, o.hint || 'Paste a code a friend shared to get exactly the items they played. It changes no level.'),
      h('div.px-challenge-row', input, btn), msg);
  }

  PX.ui.share = {
    card: card, open: open, text: text, nickname: nickname, CHIMERA_LINE: CHIMERA_LINE, CARD_LINE: CARD_LINE, SIZES: SIZES, KINDS: KIND, PICS: Object.keys(PICS),
    challenge: { create: create, encode: encode, decode: decode, seedAt: seedAt, route: route, play: play, share: shareChallenge, box: box, text: challengeText },
  };
})(window.PX);
