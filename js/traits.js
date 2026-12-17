/*
 * Democrips & Rebloodicans: trait kit.
 *
 * Every trait is drawn on the same square canvas (1024 units, exported at 2048 px)
 * with the eyes on a fixed line near 42% from the top, so any layer can sit on any
 * other without hand alignment. A trait can draw into several slots (a hoodie draws
 * its body under the head and its collar over the neck). Slots are painted back to
 * front in SLOTS order.
 *
 * Style rules (docs/art.md): heavy variable outer contour, few interior lines,
 * angular shadow masses, two or three values per material, saturation reserved for
 * the detail that makes the portrait readable.
 *
 * Traits are appearance only. No trait reads or sets party, beliefs, office, wealth
 * or eligibility. IDs are descriptive, never a party or a job.
 */
(function (root) {
  'use strict';

  var CANVAS = 1024;
  var EYE_Y = 432; // 42% of 1024
  var INK = '#17120e';
  var PAPER = '#efe4cc';

  // ---------- drawing helpers ----------
  function n(v) { return Math.round(v * 10) / 10; }
  function pts(list) { return list.map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join(' '); }

  // Closed Catmull-Rom spline through points -> cubic path.
  function smooth(points, closed, tension) {
    var t = tension == null ? 1 : tension;
    var p = points, len = p.length;
    if (closed === undefined) closed = true;
    var d = 'M' + n(p[0][0]) + ',' + n(p[0][1]);
    var last = closed ? len : len - 1;
    for (var i = 0; i < last; i++) {
      var p0 = p[(i - 1 + len) % len], p1 = p[i], p2 = p[(i + 1) % len], p3 = p[(i + 2) % len];
      if (!closed) { if (i === 0) p0 = p1; if (i + 2 >= len) p3 = p2; }
      var c1 = [p1[0] + (p2[0] - p0[0]) / 6 * t, p1[1] + (p2[1] - p0[1]) / 6 * t];
      var c2 = [p2[0] - (p3[0] - p1[0]) / 6 * t, p2[1] - (p3[1] - p1[1]) / 6 * t];
      d += 'C' + n(c1[0]) + ',' + n(c1[1]) + ' ' + n(c2[0]) + ',' + n(c2[1]) + ' ' + n(p2[0]) + ',' + n(p2[1]);
    }
    return d + (closed ? 'Z' : '');
  }
  // Right half (top centre -> bottom centre) mirrored into a full closed outline.
  function mirror(right, cx) {
    cx = cx == null ? 512 : cx;
    var left = right.slice(1, -1).reverse().map(function (p) { return [2 * cx - p[0], p[1]]; });
    return right.concat(left);
  }
  function mx(p) { return p.map(function (q) { return [1024 - q[0], q[1]]; }); }
  function poly(list) { return 'M' + list.map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join('L') + 'Z'; }

  function fill(d, color, extra) { return '<path d="' + d + '" fill="' + color + '"' + (extra ? ' ' + extra : '') + '/>'; }
  function line(d, w, color, extra) {
    return '<path d="' + d + '" fill="none" stroke="' + (color || INK) + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (extra ? ' ' + extra : '') + '/>';
  }
  function shape(d, color, w, extra) {
    return '<path d="' + d + '" fill="' + color + '" stroke="' + INK + '" stroke-width="' + (w == null ? 10 : w) + '" stroke-linejoin="round"' + (extra ? ' ' + extra : '') + '/>';
  }
  function clip(ctx, name, d) {
    var id = ctx.uid + '-' + name;
    return { id: id, def: '<clipPath id="' + id + '"><path d="' + d + '"/></clipPath>', url: 'url(#' + id + ')' };
  }
  function g(content, attrs) { return '<g' + (attrs ? ' ' + attrs : '') + '>' + content + '</g>'; }
  function text(x, y, size, color, str, extra) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + color + '" text-anchor="middle" font-family="\'Arial Black\',\'Helvetica Neue\',Arial,sans-serif" font-weight="900"' + (extra ? ' ' + extra : '') + '>' + str + '</text>';
  }

  // ---------- palettes ----------
  // base / shade / light for planes, deep for the darkest core shadows, lip for the mouth.
  var SKIN = {
    porcelain: { label: 'Porcelain', base: '#efc39b', shade: '#b87b58', light: '#fbe0c2', deep: '#8f5a40', lip: '#c47466', ink: '#5c2a25' },
    peach: { label: 'Peach', base: '#dea06f', shade: '#9e5d3b', light: '#f1c294', deep: '#74412a', lip: '#b05d50', ink: '#4f2218' },
    olive: { label: 'Olive', base: '#c08757', shade: '#7c4b2c', light: '#d9a978', deep: '#5e3820', lip: '#9b5a46', ink: '#3f2013' },
    bronze: { label: 'Bronze', base: '#a2683f', shade: '#603720', light: '#be8657', deep: '#472815', lip: '#7f4433', ink: '#2f160c' },
    umber: { label: 'Umber', base: '#7d4c2e', shade: '#442615', light: '#946139', deep: '#321b0e', lip: '#5f3022', ink: '#200f07' },
    ebony: { label: 'Ebony', base: '#5e3822', shade: '#311b0e', light: '#76492d', deep: '#22120a', lip: '#47241a', ink: '#170a04' }
  };
  var HAIR = {
    black: { label: 'Black', base: '#2a2224', shade: '#120d0e', light: '#5b5163' },
    brown: { label: 'Brown', base: '#563521', shade: '#311c10', light: '#7c5236' },
    auburn: { label: 'Auburn', base: '#86401f', shade: '#55230e', light: '#b05e33' },
    blond: { label: 'Blond', base: '#c99c55', shade: '#8f6934', light: '#e6c683' },
    gray: { label: 'Gray', base: '#958f87', shade: '#625d57', light: '#c3bdb3' },
    white: { label: 'White', base: '#d8d1c4', shade: '#9f978a', light: '#f3eee4' }
  };
  var RIM = '#a9c3dc';

  // Small deterministic generator for brush marks, so every layer exports identically.
  function prng(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  // Roughen a polyline the way a dry brush breaks an edge.
  function jag(list, amp, seed) {
    var r = prng(seed), out = [];
    for (var i = 0; i < list.length; i++) {
      out.push(list[i]);
      var b = list[i + 1];
      if (!b) break;
      var a = list[i], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
      var steps = Math.max(1, Math.floor(len / 26));
      for (var k = 1; k < steps; k++) {
        var t = k / steps, o = (r() - .5) * 2 * amp;
        out.push([a[0] + dx * t - dy / len * o, a[1] + dy * t + dx / len * o]);
      }
    }
    return out;
  }
  // Short parallel ink strokes inside a box, used in shadow planes.
  function hatch(x0, y0, x1, y1, gap, slope, len, seed) {
    var r = prng(seed), d = '';
    for (var x = x0; x < x1; x += gap) for (var y = y0 + (r() * gap); y < y1; y += gap * 1.6) {
      var l = len * (.6 + r() * .6), jx = x + (r() - .5) * gap * .6;
      d += 'M' + n(jx) + ',' + n(y) + 'l' + n(l) + ',' + n(-l * slope);
    }
    return d;
  }

  // Back light along the shadow side of a shape: the shape's own outline, nudged inward and
  // clipped to its right half, in the colour of the scene behind it.
  function rim(ctx, d, name, w, dx, minX, op) {
    var a = clip(ctx, name + 'a', d), b = clip(ctx, name + 'b', typeof minX === 'string' ? minX : 'M' + minX + ',-100H1200V1200H' + minX + 'Z');
    return '<defs>' + a.def + b.def + '</defs>' + g(g('<path d="' + d + '" fill="none" stroke="' + (ctx.rim || RIM) + '" stroke-width="' + w + '" transform="translate(' + (-dx) + ' 2)"' + (op ? ' opacity="' + op + '"' : '') + '/>', 'clip-path="' + b.url + '"'), 'clip-path="' + a.url + '"');
  }
  // Cel-shaded hair mass: base, a hard shadow side, a black core, a sharp shine and the back light.
  function hairMass(ctx, d, w, name) {
    var c = ctx.hair, cl = clip(ctx, name, d), light = c === HAIR.white || c === HAIR.gray || c === HAIR.blond;
    return '<defs>' + cl.def + '</defs>' + fill(d, c.base) + g(
      fill(poly(jag([[566, 120], [600, 260], [630, 380], [626, 560], [610, 900]], 8, name + 's').concat([[900, 900], [900, 120]])), c.shade) +
      fill(poly(jag([[650, 150], [676, 300], [692, 460], [700, 900]], 6, name + 'k').concat([[900, 900], [900, 150]])), light ? c.shade : INK, 'opacity="' + (light ? .8 : .6) + '"') +
      fill(poly(jag([[396, 318], [430, 252], [482, 208], [548, 186], [574, 192], [512, 222], [454, 266], [418, 330]], 3, name + 'h')), c.light) +
      line('M462,232Q500,206 540,198', 5, light ? '#fff' : ctx.rim || RIM, 'opacity=".55"'),
      'clip-path="' + cl.url + '"') + rim(ctx, d, name + 'r', 30, 13, 580, .85) + line(d, w);
  }

  // ---------- head geometry ----------
  // Right half outlines, top centre to chin. hw = half width at the temples (fits hair and hats),
  // ear = outer x of the ear line, neck = half width of the neck, hollow = cheek hollow strength.
  var HEADS = {
    square: { label: 'Square jaw', tier: 'common', top: 205, hw: 156, ear: 668, chin: 664, neck: 72, hollow: .35,
      pts: [[512, 205], [590, 214], [646, 258], [668, 336], [670, 432], [668, 512], [656, 578], [624, 628], [570, 656], [512, 664]] },
    oval: { label: 'Oval', tier: 'common', top: 200, hw: 156, ear: 666, chin: 666, neck: 64, hollow: .5,
      pts: [[512, 200], [590, 210], [648, 258], [670, 338], [666, 432], [652, 508], [624, 578], [578, 634], [512, 666]] },
    round: { label: 'Round', tier: 'common', top: 210, hw: 168, ear: 680, chin: 654, neck: 74, hollow: .1,
      pts: [[512, 210], [600, 220], [662, 272], [682, 356], [684, 448], [670, 530], [632, 598], [576, 640], [512, 654]] },
    long: { label: 'Long', tier: 'uncommon', top: 188, hw: 144, ear: 654, chin: 688, neck: 58, hollow: .8,
      pts: [[512, 188], [584, 196], [636, 244], [656, 326], [654, 432], [646, 522], [626, 604], [584, 660], [512, 688]] },
    heart: { label: 'Heart', tier: 'uncommon', top: 198, hw: 166, ear: 674, chin: 674, neck: 60, hollow: .6,
      pts: [[512, 198], [598, 206], [658, 252], [680, 330], [676, 420], [656, 500], [622, 570], [578, 626], [538, 664], [512, 674]] },
    angular: { label: 'High cheekbones', tier: 'uncommon', top: 210, hw: 144, ear: 674, chin: 670, neck: 62, hollow: 1,
      pts: [[512, 210], [578, 218], [628, 258], [654, 330], [676, 444], [664, 514], [630, 584], [584, 638], [542, 664], [512, 670]] },
    broad: { label: 'Broad', tier: 'uncommon', top: 212, hw: 166, ear: 684, chin: 678, neck: 88, hollow: 0,
      pts: [[512, 212], [596, 220], [656, 266], [678, 344], [686, 440], [692, 522], [680, 592], [642, 642], [582, 670], [512, 678]] }
  };
  function headPath(h) { return smooth(mirror(h.pts)); }
  // x of the right edge of the head at height y.
  function edgeAt(h, y) {
    var p = h.pts;
    if (y <= p[0][1]) return p[0][0];
    for (var i = 1; i < p.length; i++) if (y <= p[i][1]) { var t = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]); return p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t; }
    return 512;
  }
  // Transform that fits hair and headwear drawn for the square head onto any head.
  function fit(ctx) {
    var h = ctx.head;
    var sx = h.hw / 156, dy = h.top - 205;
    return 'transform="translate(512 ' + dy + ') scale(' + n(sx * 1000) / 1000 + ' 1) translate(-512 0)"';
  }

  // ---------- slots, back to front ----------
  var SLOTS = ['background', 'headBack', 'hairBack', 'neck', 'clothing', 'head', 'face', 'facialHair', 'mask', 'collar', 'jewelry', 'earrings', 'hairFront', 'eyewear', 'headwear', 'signal'];

  // ---------- backgrounds ----------
  // Painted streaks like the interview's set: wavy bands of close values, quiet behind the eyes.
  function bgFlat(c) { return '<rect width="1024" height="1024" fill="' + c + '"/>'; }
  function streak(y, h, rise, seed, color, op) {
    var r = prng(seed), top = [], bot = [];
    for (var x = -80; x <= 1104; x += 92) {
      var w = Math.sin(x / 170 + r() * 2) * 18;
      top.push([x, y - (x / 1024) * rise + w + (r() - .5) * 10]);
      bot.push([x, y + h - (x / 1024) * rise + w * .7 + (r() - .5) * 14]);
    }
    return fill(smooth(top.concat(bot.reverse())), color, op ? 'opacity="' + op + '"' : '');
  }
  function streaks(id, list) {
    return list.map(function (s, i) { return streak(s[0], s[1], s[2], id + i, s[3], s[4]); }).join('');
  }
  // The colour each scene throws back onto the figure (rim light) — Vice City dusk logic.
  var BG_LIGHT = {
    'water-tower': '#7ff0dc', 'port-cranes': '#ffb36b', courthouse: '#dcefff', 'capitol-dome': '#7fb8ff', 'the-block': '#ff8f60',
    ranch: '#ffd47a', 'gulf-palms': '#ff7fbf', broadcast: '#8cc8ff', 'flat-sand': '#fff0c4', 'flat-slate': '#9fd6ec'
  };
  // Comic halftone in the lower corner of every scene.
  function halftone(ctx, color) {
    var p = '<pattern id="' + ctx.uid + '-dots" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="9" cy="9" r="4" fill="' + color + '"/></pattern>' +
      '<radialGradient id="' + ctx.uid + '-dotm" cx="1" cy="1" r="1"><stop offset="0" stop-color="#fff"/><stop offset=".75" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
      '<mask id="' + ctx.uid + '-dotk"><rect width="1024" height="1024" fill="url(#' + ctx.uid + '-dotm)"/></mask>';
    return '<defs>' + p + '</defs><rect width="1024" height="1024" fill="url(#' + ctx.uid + '-dots)" mask="url(#' + ctx.uid + '-dotk)" opacity=".28"/>';
  }
  var BACKGROUNDS = [
    { id: 'water-tower', label: 'Water tower', tier: 'common', draw: function () {
      var dark = '#20403f';
      return bgFlat('#2e8a83') + streaks('wt', [[40, 120, 140, '#3fa79c'], [210, 70, 120, '#24746e'], [700, 130, 90, '#46b0a3', .8], [880, 160, 60, '#1f615c']]) +
        fill(poly([[0, 1024], [0, 860], [60, 846], [120, 862], [180, 840], [240, 858], [300, 850], [300, 1024]]), dark) +
        fill(poly([[724, 1024], [724, 860], [800, 838], [880, 852], [960, 834], [1024, 846], [1024, 1024]]), dark) +
        g(fill(smooth([[800, 560], [836, 520], [890, 508], [944, 520], [980, 560], [980, 640], [800, 640]]), dark) +
          fill(poly([[816, 640], [964, 640], [956, 664], [824, 664]]), dark) +
          line('M832,664L806,880M948,664L974,880M890,664L890,880M818,760L962,760M810,840L970,840', 12, dark) +
          line('M820,680L960,830M960,680L820,830', 6, dark) +
          fill(poly([[884, 470], [896, 470], [904, 508], [876, 508]]), dark) +
          fill(poly([[820, 548], [860, 522], [850, 620], [818, 628]]), '#5d9a94', 'opacity=".5"'));
    } },
    { id: 'port-cranes', label: 'Port cranes', tier: 'common', draw: function () {
      var dark = '#5a2d21';
      return bgFlat('#dc6a3a') + streaks('pc', [[-20, 150, 120, '#c9456a'], [150, 80, 100, '#e98a4a'], [300, 60, 100, '#f2b25a', .9], [660, 110, 80, '#ef8f48', .8], [820, 140, 60, '#b8482f']]) +
        fill(poly([[0, 1024], [0, 880], [1024, 880], [1024, 1024]]), '#6a3729') +
        line('M60,880L60,520M130,880L130,520M60,520L330,520M30,520L60,470L130,470L130,520M95,520L300,600M60,700L130,700', 16, dark) +
        line('M60,600L130,700M130,600L60,700M60,780L130,880M130,780L60,880', 6, dark) +
        line('M900,880L900,560M960,880L960,560M720,560L1024,560M900,560L930,500L960,560M960,640L760,560', 16, dark) +
        line('M900,640L960,760M960,640L900,760', 6, dark) +
        fill(poly([[0, 880], [280, 880], [280, 840], [200, 840], [200, 812], [110, 812], [110, 840], [0, 840]]), dark) +
        fill(poly([[1024, 880], [790, 880], [790, 846], [870, 846], [870, 820], [1024, 820]]), dark);
    } },
    { id: 'courthouse', label: 'Courthouse', tier: 'uncommon', draw: function () {
      var dark = '#71889c', darker = '#55697d';
      var cols = '';
      [40, 110, 180, 250, 774, 844, 914, 984].forEach(function (x) { cols += fill('M' + (x - 18) + ',640H' + (x + 18) + 'V900H' + (x - 18) + 'Z', darker) + fill('M' + (x - 18) + ',640H' + (x - 6) + 'V900H' + (x - 18) + 'Z', '#8ea3b5'); });
      return bgFlat('#9fb3c4') + streaks('ch', [[30, 140, 120, '#b1c3d1'], [230, 60, 100, '#91a6b8'], [560, 60, 60, '#a8bccb', .7]]) +
        fill(poly([[-40, 640], [512, 470], [1064, 640]]), dark) + fill('M0,620H1024V650H0Z', darker) +
        cols + fill('M0,900H1024V1024H0Z', darker) + fill('M0,880H1024V910H0Z', dark);
    } },
    { id: 'capitol-dome', label: 'Capitol dome', tier: 'uncommon', draw: function () {
      var dark = '#243e62';
      return bgFlat('#2e5ca6') + streaks('cd', [[20, 160, 140, '#4374c2'], [240, 50, 120, '#244c8c'], [720, 120, 80, '#5a86d0', .8]]) +
        fill(smooth([[60, 700], [80, 560], [150, 490], [230, 470], [310, 490], [380, 560], [400, 700]]), dark) +
        fill('M50,700H410V1024H50Z', dark) + fill('M220,470H240V400H220Z', dark) + fill(smooth([[230, 360], [246, 384], [230, 402], [214, 384]]), dark) +
        line('M100,720V1000M160,720V1000M220,720V1000M280,720V1000M340,720V1000', 10, '#33527e') +
        fill('M0,960H1024V1024H0Z', '#1c304e');
    } },
    { id: 'the-block', label: 'The block', tier: 'common', draw: function () {
      var mortar = '', r = prng('brick'), soot = '';
      for (var y = 0; y < 1024; y += 56) {
        mortar += 'M0,' + y + 'H1024';
        for (var x = (y / 56) % 2 ? 0 : 60; x < 1024; x += 120) {
          mortar += 'M' + x + ',' + y + 'V' + (y + 56);
          if (r() < .22) soot += 'M' + (x + 6) + ',' + (y + 6) + 'h' + (100 + r() * 8) + 'v44h-' + (100 + r() * 8) + 'Z';
        }
      }
      return bgFlat('#a3442e') + fill(soot, '#7e3121', 'opacity=".7"') + line(mortar, 5, '#652a1d', 'opacity=".85"') +
        streaks('bl', [[-30, 170, 80, '#5c2418', .45], [830, 220, 40, '#5c2418', .5]]);
    } },
    { id: 'ranch', label: 'Ranch', tier: 'uncommon', draw: function (ctx) {
      var dark = '#4d2f1c';
      var grad = '<linearGradient id="' + ctx.uid + '-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c47a3a"/><stop offset="1" stop-color="#ddb06a"/></linearGradient>';
      return '<defs>' + grad + '</defs><rect width="1024" height="1024" fill="url(#' + ctx.uid + '-sky)"/>' + streaks('rn', [[60, 90, 110, '#d69250', .8], [220, 50, 90, '#b86b33', .7]]) +
        fill(poly([[0, 1024], [0, 900], [1024, 880], [1024, 1024]]), '#7a4d2a') +
        line('M0,930L1024,910M0,980L1024,960', 8, dark) + line('M60,880V1010M260,876V1010M760,870V1000M960,866V1000', 10, dark) +
        line('M880,880L900,520M940,880L920,520M890,720L930,720M884,800L936,800', 10, dark) +
        g(line('M910,520L850,450M910,520L980,470M910,520L960,600M910,520L860,590', 14, dark) + '<circle cx="910" cy="520" r="18" fill="' + dark + '"/>');
    } },
    { id: 'gulf-palms', label: 'Gulf palms', tier: 'rare', draw: function (ctx) {
      var dark = '#2e1b35';
      var grad = '<linearGradient id="' + ctx.uid + '-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3c7c"/><stop offset=".7" stop-color="#c8607c"/><stop offset="1" stop-color="#e2905c"/></linearGradient>';
      function palm(x, y, h, s) {
        var top = [x + s * 30, y - h];
        var fr = '';
        [[-140, 30], [-100, -40], [-20, -70], [70, -50], [140, 10], [120, 60]].forEach(function (f) {
          fr += fill(smooth([top, [top[0] + f[0] * .55, top[1] + f[1] * .55 - 26], [top[0] + f[0], top[1] + f[1]], [top[0] + f[0] * .5, top[1] + f[1] * .5 + 6]], true), dark);
        });
        return line('M' + x + ',' + y + 'Q' + (x + s * 10) + ',' + (y - h / 2) + ' ' + top[0] + ',' + top[1], 22, dark) + fr;
      }
      return '<defs>' + grad + '</defs><rect width="1024" height="1024" fill="url(#' + ctx.uid + '-dusk)"/>' +
        streaks('gp', [[60, 80, 120, '#7050a0', .6], [250, 40, 100, '#a3587e', .6], [720, 60, 70, '#e3a06a', .5]]) +
        palm(110, 1024, 520, 1) + palm(930, 1024, 600, -1) + fill('M0,960H1024V1024H0Z', dark);
    } },
    { id: 'broadcast', label: 'Broadcast streaks', tier: 'epic', draw: function () {
      return bgFlat('#22428a') +
        streaks('bc', [[60, 90, 150, '#2f56a8'], [130, 110, 160, '#9fbfe6'], [300, 40, 150, '#2f56a8', .8], [400, 90, 140, '#e9efe9', .85], [560, 50, 120, '#9fbfe6', .7]]) +
        fill('M560,1100C700,900 820,760 1100,640L1100,1100Z', '#b72c3f') +
        fill('M700,1100C820,980 900,880 1100,820L1100,1100Z', '#8c1f30') +
        line('M512,0V1024M0,512H1024', 6, INK, 'opacity=".55"');
    } },
    { id: 'flat-sand', label: 'Flat sand', tier: 'common', draw: function () {
      return bgFlat('#cbb68c') + streaks('fs', [[80, 160, 120, '#d6c39b', .8], [700, 200, 80, '#bba478', .7]]);
    } },
    { id: 'flat-slate', label: 'Flat slate', tier: 'common', draw: function () {
      return bgFlat('#4a5f73') + streaks('fl', [[60, 150, 120, '#5a7389', .8], [720, 200, 80, '#3c4e60', .8]]);
    } }
  ];

  // ---------- face features ----------
  // Proportions are traits, so twelve people don't share one face. The eye line stays fixed
  // (hats and glasses rely on it); everything below it moves with the nose and mouth traits.
  var EYE_TYPES = {
    almond: { label: 'Almond', tier: 'common', w: 34, h: 15, hl: 9, tilt: -2, crease: 14, socket: .5, iris: 12 },
    hooded: { label: 'Hooded', tier: 'common', w: 34, h: 12, hl: 8, tilt: 2, crease: 0, hood: 1, socket: .6, iris: 12 },
    round: { label: 'Round', tier: 'common', w: 30, h: 19, hl: 11, tilt: 0, crease: 16, socket: .4, iris: 12.5 },
    narrow: { label: 'Narrow', tier: 'uncommon', w: 36, h: 10, hl: 6, tilt: -6, crease: 10, socket: .4, iris: 11 },
    'deep-set': { label: 'Deep-set', tier: 'uncommon', w: 31, h: 13, hl: 8, tilt: 0, crease: 0, socket: 1, iris: 11.5 },
    downturned: { label: 'Downturned', tier: 'uncommon', w: 34, h: 14, hl: 8, tilt: 8, crease: 12, socket: .6, iris: 12 }
  };
  var BROW_TYPES = {
    straight: { label: 'Straight', tier: 'common', y: 0, len: 46, ti: 15, to: 8, arch: 4, peak: .6 },
    arched: { label: 'Arched', tier: 'common', y: -6, len: 46, ti: 13, to: 6, arch: 14, peak: .62 },
    thick: { label: 'Thick', tier: 'common', y: 2, len: 50, ti: 24, to: 13, arch: 6, peak: .55, bushy: 1 },
    thin: { label: 'Thin', tier: 'uncommon', y: -8, len: 44, ti: 8, to: 4, arch: 10, peak: .6 },
    angled: { label: 'Angled', tier: 'uncommon', y: -2, len: 48, ti: 15, to: 7, arch: 16, peak: .74, sharp: 1 },
    heavy: { label: 'Low and heavy', tier: 'uncommon', y: 10, len: 50, ti: 22, to: 14, arch: 2, peak: .5, bushy: 1 }
  };
  var NOSE_TYPES = {
    straight: { label: 'Straight', tier: 'common', tip: 518, w: 30, hook: 0, bridge: 10 },
    broad: { label: 'Broad', tier: 'common', tip: 522, w: 44, hook: 0, bridge: 16, round: 1 },
    aquiline: { label: 'Aquiline', tier: 'uncommon', tip: 532, w: 32, hook: 12, bridge: 10 },
    button: { label: 'Button', tier: 'common', tip: 504, w: 28, hook: -4, bridge: 8, round: 1 },
    long: { label: 'Long', tier: 'uncommon', tip: 544, w: 30, hook: 4, bridge: 9 },
    wide: { label: 'Wide bridge', tier: 'common', tip: 516, w: 48, hook: 0, bridge: 22, round: 1 }
  };
  var MOUTH_TYPES = {
    even: { label: 'Even', tier: 'common', w: 48, ut: 9, lt: 13, gap: 64, cd: 2 },
    full: { label: 'Full', tier: 'common', w: 50, ut: 15, lt: 20, gap: 66, cd: 2 },
    thin: { label: 'Thin', tier: 'common', w: 46, ut: 4, lt: 7, gap: 62, cd: 0 },
    wide: { label: 'Wide', tier: 'uncommon', w: 62, ut: 9, lt: 13, gap: 66, cd: 3 },
    small: { label: 'Small', tier: 'uncommon', w: 36, ut: 10, lt: 13, gap: 62, cd: 2 },
    downturned: { label: 'Downturned', tier: 'uncommon', w: 50, ut: 7, lt: 13, gap: 66, cd: 10 }
  };
  var EXPR = {
    steady: { label: 'Steady', tier: 'common', lid: .12, squint: 0, bi: 0, bo: 0, curve: 2, cl: 0, cr: 0 },
    stern: { label: 'Stern', tier: 'common', lid: .22, squint: .15, bi: 12, bo: -4, arch: -6, curve: -1, cl: 5, cr: 5, press: .55, furrow: 1 },
    smug: { label: 'Smug', tier: 'uncommon', lid: .36, squint: .1, bi: 2, bo: 0, raiseL: -14, curve: 1, cl: 4, cr: -11 },
    tired: { label: 'Tired', tier: 'uncommon', lid: .48, squint: 0, bi: -8, bo: 7, curve: -2, cl: 6, cr: 6, bags: 1 },
    intense: { label: 'Intense', tier: 'rare', lid: 0, squint: .42, bi: 17, bo: -8, arch: -4, curve: 0, cl: 2, cr: 2, press: .45, furrow: 1 },
    grin: { label: 'Grin', tier: 'rare', lid: .1, squint: .45, bi: -4, bo: -6, curve: 12, cl: -12, cr: -12, open: 1, widen: 8 }
  };
  // Where the nose and mouth land for this person.
  function geom(ctx) {
    if (ctx._geom) return ctx._geom;
    var t = ctx.traits, N = NOSE_TYPES[t.nose] || NOSE_TYPES.straight, M = MOUTH_TYPES[t.mouth] || MOUTH_TYPES.even;
    var tip = N.tip + (ctx.head.chin - 664) * .3;
    ctx._geom = { tip: tip, nw: N.w, my: tip + M.gap, mw: M.w, lip: M.lt * 1.6 };
    return ctx._geom;
  }

  // ---------- head, neck and ears ----------
  function drawNeck(ctx) {
    var s = ctx.skin, h = ctx.head, w = h.neck;
    var d = poly([[512 - w, 560], [512 + w, 560], [512 + w + 16, 800], [512 - w - 16, 800]]);
    var c = clip(ctx, 'neck', d);
    var jaw = h.pts.filter(function (p) { return p[1] > 540; }).map(function (p) { return [p[0], p[1] + 44]; });
    var cast = mirror([[512, 520], [720, 520]].concat(jaw));
    return '<defs>' + c.def + '</defs>' + fill(d, s.base) +
      g(fill(poly([[530, 560], [700, 560], [700, 810], [560, 810], [548, 700]]), s.shade) +
        fill(poly(cast), s.ink) +
        fill(poly([[512 - w + 8, h.chin + 70], [512 - w + 30, h.chin + 64], [512 - w + 18, 790], [512 - w + 4, 790]]), s.light, 'opacity=".7"'), 'clip-path="' + c.url + '"') + rim(ctx, d, 'nrim', 30, 14, 'M540,500H900V760H540Z', .85) +
      line('M' + (512 - w) + ',600L' + (512 - w - 14) + ',780M' + (512 + w) + ',600L' + (512 + w + 14) + ',780', 10);
  }
  function drawEar(ctx, cx, side) {
    var s = ctx.skin;
    var p = [[cx - side * 6, 394], [cx + side * 24, 380], [cx + side * 42, 404], [cx + side * 40, 452], [cx + side * 26, 496], [cx + side * 4, 512], [cx - side * 10, 506]];
    var d = smooth(p, false) + 'Z';
    var inner = 'M' + (cx + side * 8) + ',410Q' + (cx + side * 30) + ',414 ' + (cx + side * 26) + ',452Q' + (cx + side * 18) + ',474 ' + (cx + side * 6) + ',486';
    return shape(d, side > 0 ? s.shade : s.base, 10) +
      fill(poly([[cx + side * 4, 418], [cx + side * 20, 420], [cx + side * 18, 470], [cx + side * 4, 478]]), side > 0 ? s.deep : s.shade) + line(inner, 5);
  }
  function drawHead(ctx) {
    var s = ctx.skin, h = ctx.head, d = headPath(h), G = geom(ctx);
    var c = clip(ctx, 'head', d);
    var ears = drawEar(ctx, h.ear - 6, 1) + drawEar(ctx, 1024 - h.ear + 6, -1);
    // Light from upper left: a terminator that steps in at the eye socket, out over the cheekbone,
    // in at the cheek hollow and back to the chin.
    var K = [[h.top - 20, .26], [300, .34], [372, .46], [412, .36], [470, .56], [540, .4 - h.hollow * .06], [610, .3], [h.chin + 30, .08]];
    var term = K.map(function (k) { return [512 + k[1] * (edgeAt(h, k[0]) - 512), k[0]]; });
    var plane = jag(term, 6, 'term' + h.top).concat([[760, h.chin + 40], [760, h.top - 30]]);
    var pc = clip(ctx, 'plane', poly(plane));
    var eL = function (y, k) { return 512 - (edgeAt(h, y) - 512) * k; };
    var hollowL = poly([[eL(486, .92), 484], [eL(500, .5), 502], [eL(566, .86), 572]]);
    var shade = g(
      fill(poly(plane), s.shade) +
      '<defs>' + pc.def + '</defs>' + g(
        fill(poly([[edgeAt(h, 300) - 26, 280], [800, 280], [800, 700], [edgeAt(h, 620) - 30, 640], [edgeAt(h, 470) - 24, 470]]), s.deep, 'opacity=".8"'), 'clip-path="' + pc.url + '"') +
      fill(poly(jag([[512 + (edgeAt(h, 600) - 512) * .5, 600], [512 + (edgeAt(h, 630) - 512) * .7, 630], [560, h.chin - 6], [512, h.chin + 4]], 3, 'jw').concat([[760, h.chin + 30], [760, 600]])), s.ink) +
      fill(hollowL, s.shade, 'opacity="' + (.35 + h.hollow * .55) + '"') +
      fill(poly([[eL(300, .97), 296], [eL(340, .84), 340], [eL(404, .95), 404]]), s.shade, 'opacity=".55"') +
      // planes catching the light
      fill(poly([[430, h.top + 46], [490, h.top + 26], [470, h.top + 70], [414, h.top + 112]]), s.light) +
      fill(poly([[eL(470, .9), 464], [eL(470, .5), 470], [eL(470, .78), 486]]), s.light) +
      fill(poly([[492, h.chin - 34], [520, h.chin - 38], [510, h.chin - 18], [488, h.chin - 16]]), s.light, 'opacity=".8"') +
      // brow ridge shadow over both sockets, deeper on the shadow side
      fill(poly([[410, 396], [496, 388], [502, 412], [470, 404], [416, 414]]), s.shade) +
      fill(poly([[528, 388], [616, 394], [622, 418], [578, 406], [526, 414]]), s.deep, 'opacity=".8"') +
      '', 'clip-path="' + c.url + '"') + rim(ctx, d, 'hrim', 40, 17, 560, .9);
    // variable contour: heavier ink on the shadow side and under the jaw
    var heavy = line(smooth(h.pts.slice(3), false), 20) + line(smooth(mx(h.pts.slice(h.pts.length - 4)), false), 14);
    return '<defs>' + c.def + '</defs>' + ears + fill(d, s.base) + shade + line(d, 11) + heavy;
  }
  var HEAD_TRAITS = Object.keys(HEADS).map(function (id) {
    return { id: id, label: HEADS[id].label, tier: HEADS[id].tier, shape: HEADS[id], parts: { neck: drawNeck, head: drawHead } };
  });

  function drawEye(ctx, cx, side, E, X) {
    var cy = EYE_Y, s = ctx.skin;
    var close = Math.min(.85, X.lid + (E.hood ? .12 : 0)), up = E.h * (1 - close), lo = E.hl * (1 - X.squint * .7);
    var w = E.w, I = [cx - side * w * .92, cy + 3], O = [cx + side * w, cy + E.tilt];
    var upper = 'M' + n(I[0]) + ',' + n(I[1]) + 'C' + n(I[0] + side * w * .4) + ',' + n(cy - up * 1.35) + ' ' + n(cx + side * w * .55) + ',' + n(cy - up * 1.3 + E.tilt * .5) + ' ' + n(O[0]) + ',' + n(O[1]);
    var lower = 'C' + n(cx + side * w * .5) + ',' + n(cy + lo + E.tilt * .4) + ' ' + n(cx - side * w * .45) + ',' + n(cy + lo) + ' ' + n(I[0]) + ',' + n(I[1]) + 'Z';
    var white = upper + lower;
    var c = clip(ctx, 'eye' + side, white);
    var ix = cx - side * 3, iy = cy + 1 - close * 3;
    var dark = side > 0 ? s.deep : s.shade;
    // socket: from the brow down to the lid, darker for deep-set eyes and on the shadow side
    var sock = poly([[cx - side * (w + 6), cy - 2], [cx - side * w * .6, cy - 26 - E.socket * 8], [cx + side * w * .5, cy - 30 - E.socket * 8], [cx + side * (w + 12), cy - 6 + E.tilt], [O[0], O[1]], [cx + side * w * .2, cy - up - 4], [I[0], I[1]]]);
    var out = fill(sock, dark, 'opacity="' + (.35 + E.socket * .5) + '"') +
      '<defs>' + c.def + '</defs>' + fill(white, '#e6d8bf') +
      g('<circle cx="' + ix + '" cy="' + iy + '" r="' + E.iris + '" fill="#3a2a1c"/><circle cx="' + ix + '" cy="' + iy + '" r="' + (E.iris * .45) + '" fill="' + INK + '"/>' +
        '<circle cx="' + (ix - 4) + '" cy="' + (iy - 4) + '" r="2.6" fill="#fff"/>' +
        fill('M' + (cx - 44) + ',' + (cy - 30) + 'H' + (cx + 44) + 'V' + (cy - up * .2) + 'H' + (cx - 44) + 'Z', s.shade, 'opacity=".65"'), 'clip-path="' + c.url + '"');
    // upper lid: heavy ink with a flick at the outer corner
    out += line(upper, 8) + line('M' + n(O[0] - side * 4) + ',' + n(O[1] - 1) + 'l' + (side * 8) + ',' + (-3 + E.tilt * .3), 6);
    out += line('M' + n(O[0] - side * 2) + ',' + n(O[1] + 2) + lower.replace(/Z$/, '').replace(/^C/, 'C'), 3, INK, 'opacity=".75"');
    if (E.crease && close < .4) out += line('M' + n(I[0] + side * 6) + ',' + n(cy - up - 6) + 'Q' + n(cx + side * w * .2) + ',' + n(cy - up * 1.3 - E.crease) + ' ' + n(O[0] - side * 2) + ',' + n(O[1] - E.crease * .6), 3.5, INK, 'opacity=".7"');
    if (E.hood || close >= .4) {
      var fold = 'M' + n(I[0]) + ',' + n(cy - up - 8) + 'Q' + n(cx + side * w * .3) + ',' + n(cy - up - 14) + ' ' + n(O[0] + side * 4) + ',' + n(O[1] - 2) + 'L' + n(O[0]) + ',' + n(O[1]) + 'Q' + n(cx + side * w * .2) + ',' + n(cy - up * 1.1) + ' ' + n(I[0]) + ',' + n(I[1] - 4) + 'Z';
      out += fill(fold, s.base) + line('M' + n(I[0]) + ',' + n(cy - up - 8) + 'Q' + n(cx + side * w * .3) + ',' + n(cy - up - 14) + ' ' + n(O[0] + side * 4) + ',' + n(O[1] - 2), 4, INK, 'opacity=".75"');
    }
    if (X.squint > .3) out += line('M' + n(cx - side * w * .6) + ',' + n(cy + lo + 10) + 'Q' + cx + ',' + n(cy + lo + 16) + ' ' + n(cx + side * w * .9) + ',' + n(cy + lo + 6), 3.5, dark);
    if (X.bags) out += line('M' + n(cx - side * w * .7) + ',' + n(cy + lo + 14) + 'Q' + cx + ',' + n(cy + lo + 24) + ' ' + n(cx + side * (w + 4)) + ',' + n(cy + lo + 10), 4, s.deep, 'opacity=".8"');
    return out;
  }
  function drawBrow(ctx, cx, side, B, X, raise) {
    var hc = ctx.hair || HAIR.black, light = hc === HAIR.white || hc === HAIR.gray || hc === HAIR.blond;
    var ix = cx - side * 36, ox = cx + side * B.len, y = 392 + B.y;
    var iy = y + X.bi, oy = y + X.bo + (raise || 0) + (B.sharp ? 4 : 0);
    var arch = B.arch + (X.arch || 0) + (raise ? -raise * .3 : 0);
    var top = [], bot = [];
    for (var k = 0; k <= 8; k++) {
      var t = k / 8, x = ix + (ox - ix) * t;
      var bump = B.sharp ? (t < B.peak ? t / B.peak : (1 - t) / (1 - B.peak)) : Math.sin(Math.PI * Math.min(1, t / (B.peak * 2)));
      var cyv = iy + (oy - iy) * t - arch * bump;
      var th = B.ti + (B.to - B.ti) * t;
      top.push([x, cyv - th * .55]); bot.push([x, cyv + th * .45]);
    }
    var pts = jag(top, B.bushy ? 3 : 1.5, 'bt' + side + B.len).concat(bot.reverse());
    var col = light ? hc.shade : hc.base;
    var strokes = '';
    for (var j = 0; j < 7; j++) { var p = top[j]; strokes += 'M' + n(p[0]) + ',' + n(p[1] + B.ti * .4) + 'l' + (side * 9) + ',-' + n(6 + B.ti * .2); }
    return fill(poly(pts), col) + line(poly(pts), 3) + line(strokes, 2.5, light ? hc.base : INK, 'opacity=".6"');
  }
  function drawNose(ctx, N) {
    var s = ctx.skin, G = geom(ctx), t = G.tip, w = N.w, hk = N.hook;
    var midY = (410 + t) / 2;
    var plane = poly([[518, 410], [518 + N.bridge * .5 + hk * .6, midY - 10], [512 + w * .55 + hk, t - 12], [512 + w * .9, t + 2], [512 + w * .3, t + 10], [512 + 4, t - 8]]);
    var cast = poly([[512 + w * .2, t + 16], [512 + w * 1.15, t + 6], [512 + w * 1.3, t + 26], [512 + w * .2, t + 30]]);
    var ridge = 'M524,414Q' + n(530 + hk * 1.3) + ',' + n(midY) + ' ' + n(512 + w * .55 + hk * .6) + ',' + n(t - 10);
    var tipD = 'M' + n(512 + w * .55 + hk * .6) + ',' + n(t - 10) + 'C' + n(512 + w * .95) + ',' + n(t - 6) + ' ' + n(512 + w * .9) + ',' + n(t + 14) + ' ' + n(512 + w * .45) + ',' + n(t + 14);
    var alaR = 'M' + n(512 + w * .95) + ',' + n(t - 14) + 'C' + n(512 + w * 1.15) + ',' + n(t - 4) + ' ' + n(512 + w * 1.05) + ',' + n(t + 14) + ' ' + n(512 + w * .62) + ',' + n(t + 12);
    var alaL = 'M' + n(512 - w * .95) + ',' + n(t - 12) + 'C' + n(512 - w * 1.12) + ',' + n(t - 2) + ' ' + n(512 - w * 1.02) + ',' + n(t + 14) + ' ' + n(512 - w * .6) + ',' + n(t + 12);
    var under = 'M' + n(512 - w * .55) + ',' + n(t + 12) + 'Q512,' + n(t + 22 + (N.round ? 4 : 0)) + ' ' + n(512 + w * .5) + ',' + n(t + 13);
    var nost = '<ellipse cx="' + n(512 - w * .42) + '" cy="' + n(t + 9) + '" rx="' + n(4 + w * .12) + '" ry="5" fill="' + INK + '" transform="rotate(-14 ' + n(512 - w * .42) + ' ' + n(t + 9) + ')"/>' +
      '<ellipse cx="' + n(512 + w * .42) + '" cy="' + n(t + 9) + '" rx="' + n(4 + w * .12) + '" ry="5.5" fill="' + INK + '" transform="rotate(14 ' + n(512 + w * .42) + ' ' + n(t + 9) + ')"/>';
    return fill(plane, s.shade) + fill(cast, s.deep, 'opacity=".85"') +
      fill(poly([[503, 424], [510, 424], [506, t - 22], [498, t - 26]]), s.light) +
      fill(smooth([[506, t - 10], [516, t - 12], [516, t - 2], [506, t]]), s.light, 'opacity=".8"') +
      line(ridge, 5, INK, 'opacity=".8"') + line(tipD, 7) + line(alaR, 7) + line(alaL, 5) + line(under, 4, INK, 'opacity=".7"') + nost +
      line('M504,' + n(t + 26) + 'L500,' + n(G.my - 14) + 'M520,' + n(t + 26) + 'L524,' + n(G.my - 14), 3, s.shade);
  }
  function drawMouth(ctx, M, X) {
    var s = ctx.skin, G = geom(ctx), my = G.my, w = M.w + (X.widen || 0);
    var press = X.press || 1, ut = M.ut * press, lt = M.lt * (X.press ? .75 : 1);
    var L = [512 - w, my + M.cd + X.cl], R = [512 + w, my + M.cd + X.cr];
    var cmid = my + X.curve;
    var mid = 'M' + n(L[0]) + ',' + n(L[1]) + 'C' + n(512 - w * .5) + ',' + n(cmid) + ' ' + n(512 + w * .5) + ',' + n(cmid) + ' ' + n(R[0]) + ',' + n(R[1]);
    var midBack = 'C' + n(512 + w * .5) + ',' + n(cmid) + ' ' + n(512 - w * .5) + ',' + n(cmid) + ' ' + n(L[0]) + ',' + n(L[1]);
    var upperLip = mid + 'C' + n(512 + w * .6) + ',' + n(cmid - ut) + ' ' + n(530) + ',' + n(my - ut - 4) + ' 512,' + n(my - ut + 2) + 'C' + n(494) + ',' + n(my - ut - 4) + ' ' + n(512 - w * .6) + ',' + n(cmid - ut) + ' ' + n(L[0]) + ',' + n(L[1]) + 'Z';
    var drop = X.open ? 22 : 0;
    var lowerLip = 'M' + n(R[0]) + ',' + n(R[1]) + midBack.replace(/^C/, 'C') + 'C' + n(512 - w * .55) + ',' + n(cmid + lt * 1.6 + drop) + ' ' + n(512 + w * .55) + ',' + n(cmid + lt * 1.6 + drop) + ' ' + n(R[0]) + ',' + n(R[1]) + 'Z';
    var out = '';
    out += fill(poly([[512 - w * .6, cmid + lt + 6 + drop], [512 + w * .7, cmid + lt + 4 + drop], [512 + w * .3, cmid + lt + 26 + drop], [512 - w * .3, cmid + lt + 24 + drop]]), s.deep, 'opacity=".8"');
    if (X.open) {
      var open = mid + 'C' + n(512 + w * .55) + ',' + n(cmid + drop + 10) + ' ' + n(512 - w * .55) + ',' + n(cmid + drop + 10) + ' ' + n(L[0]) + ',' + n(L[1]) + 'Z';
      out += fill(lowerLip, s.lip) + shape(open, '#2a0f0b', 6) +
        fill('M' + n(L[0] + 8) + ',' + n(L[1] + 1) + 'C' + n(512 - w * .5) + ',' + n(cmid + 2) + ' ' + n(512 + w * .5) + ',' + n(cmid + 2) + ' ' + n(R[0] - 8) + ',' + n(R[1] + 1) + 'L' + n(R[0] - 14) + ',' + n(R[1] + 10) + 'C' + n(512 + w * .5) + ',' + n(cmid + 13) + ' ' + n(512 - w * .5) + ',' + n(cmid + 13) + ' ' + n(L[0] + 14) + ',' + n(L[1] + 10) + 'Z', '#e8dcc6') +
        line('M' + n(512 + w * .35) + ',' + n(cmid + 3) + 'v9', 2, '#9c8f7a');
    } else {
      out += fill(lowerLip, s.lip) + fill(poly([[512 - w * .45, cmid + lt * .5], [512 - w * .05, cmid + lt * .6], [512 - w * .25, cmid + lt * .95]]), s.light, 'opacity=".55"');
    }
    out += fill(upperLip, s.deep, 'opacity=".55"') + fill(upperLip, s.lip, 'opacity=".55"');
    out += line(mid, X.open ? 5 : 7) + line('M' + n(L[0] - 3) + ',' + n(L[1] - 5) + 'l5,8M' + n(R[0] + 3) + ',' + n(R[1] - 5) + 'l-5,8', 4);
    if (X.open) out += line('M' + n(L[0] - 22) + ',' + n(L[1] - 40) + 'Q' + n(L[0] - 18) + ',' + n(L[1] - 6) + ' ' + n(L[0] - 4) + ',' + n(L[1] + 4) + 'M' + n(R[0] + 22) + ',' + n(R[1] - 40) + 'Q' + n(R[0] + 18) + ',' + n(R[1] - 6) + ' ' + n(R[0] + 4) + ',' + n(R[1] + 4), 5);
    return out;
  }
  function featureTraits(table, part) {
    return Object.keys(table).map(function (id) { return { id: id, label: table[id].label, tier: table[id].tier, parts: {} }; });
  }
  var EYES = featureTraits(EYE_TYPES), BROWS = featureTraits(BROW_TYPES), NOSES = featureTraits(NOSE_TYPES), MOUTHS = featureTraits(MOUTH_TYPES);
  // The expression draws the whole face so every feature trait agrees with it.
  function drawFace(X) {
    return function (ctx) {
      var t = ctx.traits;
      var E = EYE_TYPES[t.eyes] || EYE_TYPES.almond, B = BROW_TYPES[t.brows] || BROW_TYPES.straight;
      var N = NOSE_TYPES[t.nose] || NOSE_TYPES.straight, M = MOUTH_TYPES[t.mouth] || MOUTH_TYPES.even;
      var out = drawNose(ctx, N) + drawEye(ctx, 452, -1, E, X) + drawEye(ctx, 572, 1, E, X) +
        drawBrow(ctx, 452, -1, B, X, X.raiseL) + drawBrow(ctx, 572, 1, B, X, X.raiseR) + drawMouth(ctx, M, X);
      if (X.furrow) out += line('M500,' + (380 + B.y) + 'l-4,22M524,' + (380 + B.y) + 'l4,22', 3.5, ctx.skin.deep);
      return out;
    };
  }
  var EXPRESSIONS = Object.keys(EXPR).map(function (id) { return { id: id, label: EXPR[id].label, tier: EXPR[id].tier, parts: { face: drawFace(EXPR[id]) } }; });

  // ---------- age lines ----------
  var AGES = [
    { id: 'young', label: 'Young', tier: 'common', parts: {} },
    { id: 'seasoned', label: 'Seasoned', tier: 'common', parts: { face: function (ctx) {
      var s = ctx.skin, G = geom(ctx), t = G.tip, my = G.my, w = G.mw;
      return line('M' + n(512 - G.nw - 6) + ',' + n(t - 4) + 'Q' + n(512 - w - 26) + ',' + n(my - 20) + ' ' + n(512 - w - 14) + ',' + n(my + 16), 5, s.shade) +
        line('M' + n(512 + G.nw + 6) + ',' + n(t - 4) + 'Q' + n(512 + w + 26) + ',' + n(my - 20) + ' ' + n(512 + w + 14) + ',' + n(my + 16), 6, s.deep) +
        line('M' + n(512 - G.nw - 4) + ',' + n(t) + 'Q' + n(512 - w - 20) + ',' + n(my - 16) + ' ' + n(512 - w - 12) + ',' + n(my + 8), 3, INK, 'opacity=".6"') +
        line('M450,330Q512,318 574,330', 3.5, s.shade, 'opacity=".9"');
    } } },
    { id: 'weathered', label: 'Weathered', tier: 'uncommon', parts: { face: function (ctx) {
      var s = ctx.skin, G = geom(ctx), t = G.tip, my = G.my, w = G.mw, h = ctx.head;
      var fold = function (side, wt) {
        var x0 = 512 + side * (G.nw + 6), x1 = 512 + side * (w + 30), x2 = 512 + side * (w + 18);
        return fill(poly([[x0, t - 8], [x1, my - 10], [x2, my + 30], [x2 - side * 8, my + 28], [x1 - side * 10, my - 8], [x0 - side * 4, t]]), side > 0 ? s.deep : s.shade, 'opacity=".85"') +
          line('M' + n(x0 - side * 3) + ',' + n(t - 2) + 'Q' + n(x1 - side * 6) + ',' + n(my - 10) + ' ' + n(x2 - side * 6) + ',' + n(my + 26), wt, INK, 'opacity=".7"');
      };
      var jowl = 'M' + n(512 - w - 20) + ',' + n(my + 44) + 'q8,26 26,40M' + n(512 + w + 20) + ',' + n(my + 44) + 'q-8,26 -26,40';
      return fold(-1, 3.5) + fold(1, 4.5) +
        line('M436,322Q512,302 588,322M448,346Q512,330 576,346M462,298Q512,286 562,298', 4, s.shade) +
        line('M444,324Q512,306 580,324', 3, INK, 'opacity=".6"') +
        line('M' + (edgeAt(h, 420) - 46) + ',418l20,-10M' + (edgeAt(h, 430) - 44) + ',434l22,0M' + (edgeAt(h, 440) - 46) + ',450l20,10', 3.5, INK, 'opacity=".75"') +
        line('M' + (1024 - edgeAt(h, 420) + 46) + ',418l-20,-10M' + (1024 - edgeAt(h, 430) + 44) + ',434l-22,0', 3.5, INK, 'opacity=".75"') +
        line('M420,466Q452,482 486,466M538,466Q572,482 604,466', 4, s.deep, 'opacity=".8"') +
        line(jowl, 4, s.deep) + line('M500,' + n(h.chin + 60) + 'l-6,40M532,' + n(h.chin + 60) + 'l6,40', 4, ctx.skin.deep);
    } } }
  ];

  // ---------- facial hair ----------
  // Placed from the nose and mouth traits and the jaw, so it fits every face.
  function beardPath(ctx) {
    var h = ctx.head, G = geom(ctx), t = G.tip;
    var right = h.pts.filter(function (p) { return p[1] > t; }).map(function (p) {
      var k = (p[1] - t) / 250;
      return [512 + (p[0] - 512) * 1.05, p[1] + 8 + k * 30];
    });
    return mirror([[512, t + 16], [512 + G.nw + 10, t + 4], [edgeAt(h, t - 30) * 1.0 - 4, t - 40]].concat(right));
  }
  function stache(ctx, droop) {
    var c = ctx.hair, G = geom(ctx), t = G.tip, my = G.my, w = G.mw;
    var right = [[512, t + 20], [530, t + 15], [512 + w * .78, t + 24], [512 + w + 8 + droop * .5, my + droop], [512 + w - 4, my + droop + 6], [512 + w * .62, my - 2], [512, my - 8]];
    var d = poly(jag(mirror(right), 2, 'st' + w));
    var cl = clip(ctx, 'stache', d);
    return '<defs>' + cl.def + '</defs>' + fill(d, c.base) +
      g(fill(poly([[516, t], [700, t], [700, my + 60], [520, my + 60]]), c.shade) + line(hatch(440, t + 18, 590, my + 10, 10, -2.4, 14, 'stc'), 2.5, c.light, 'opacity=".5"'), 'clip-path="' + cl.url + '"') +
      line(d, 6);
  }
  function beardShade(ctx, d, name) {
    var c = ctx.hair, cl = clip(ctx, name, d);
    cl.def = cl.def.replace('<path ', '<path clip-rule="evenodd" ');
    return '<defs>' + cl.def + '</defs>' + g(fill(poly([[548, 400], [760, 400], [760, 900], [520, 900], [560, 700]]), c.shade) +
      line(hatch(380, 440, 660, 760, 14, -2.2, 18, name), 3, c.light, 'opacity=".4"'), 'clip-path="' + cl.url + '"');
  }
  var FACIAL_HAIR = [
    { id: 'none', label: 'Clean shaven', tier: 'common', parts: {} },
    { id: 'stubble', label: 'Stubble', tier: 'common', parts: { facialHair: function (ctx) {
      var h = ctx.head, G = geom(ctx), c = clip(ctx, 'stub', headPath(h)), dots = '';
      var r = prng('stubble');
      for (var i = 0; i < 260; i++) {
        var x = 360 + r() * 304, y = G.tip - 20 + r() * (h.chin - G.tip + 30);
        if (y < G.tip + 18 && Math.abs(x - 512) < G.nw + 14) continue;
        if (Math.abs(y - G.my) < 16 && Math.abs(x - 512) < G.mw + 4) continue;
        if (y < G.tip + 30 && Math.abs(x - 512) > edgeAt(h, y) - 512 - 30) continue;
        dots += 'M' + n(x) + ',' + n(y) + 'l1,2';
      }
      var mouth = 'M' + n(512 - G.mw - 10) + ',' + n(G.my) + 'Q512,' + n(G.my - 26) + ' ' + n(512 + G.mw + 10) + ',' + n(G.my) + 'Q512,' + n(G.my + G.lip + 20) + ' ' + n(512 - G.mw - 10) + ',' + n(G.my) + 'Z';
      var wash = clip(ctx, 'stubw', smooth(beardPath(ctx)) + mouth);
      wash.def = wash.def.replace('<path ', '<path clip-rule="evenodd" ');
      return '<defs>' + c.def + wash.def + '</defs>' + g(g(fill('M300,300H760V800H300Z', '#3c4a63', 'opacity=".26"'), 'clip-path="' + wash.url + '"') +
        line(dots, 3.2, ctx.hair.shade, 'stroke-linecap="round" stroke-dasharray="0.1 9" opacity=".7"'), 'clip-path="' + c.url + '"');
    } } },
    { id: 'mustache', label: 'Mustache', tier: 'common', parts: { facialHair: function (ctx) { return stache(ctx, 16); } } },
    { id: 'goatee', label: 'Goatee', tier: 'uncommon', parts: { facialHair: function (ctx) {
      var c = ctx.hair, G = geom(ctx), my = G.my, ch = ctx.head.chin;
      var top = my + G.lip + 8;
      var d = smooth(jag([[512, top], [534, top + 2], [550, (top + ch) / 2 + 8], [538, ch + 2], [512, ch + 14], [486, ch + 2], [474, (top + ch) / 2 + 8], [490, top + 2]], 2, 'gt'));
      return stache(ctx, 0) + fill(d, c.base) + beardShade(ctx, d, 'goat') + line(d, 6);
    } } },
    { id: 'full-beard', label: 'Full beard', tier: 'uncommon', parts: { facialHair: function (ctx) {
      var c = ctx.hair, G = geom(ctx), my = G.my, w = G.mw + 8;
      var outline = smooth(jag(beardPath(ctx), 5, 'fb'));
      var mouth = 'M' + (512 - w) + ',' + my + 'C' + (512 - w * .5) + ',' + (my - 14) + ' ' + (512 + w * .5) + ',' + (my - 14) + ' ' + (512 + w) + ',' + my + 'C' + (512 + w * .6) + ',' + (my + 30) + ' ' + (512 - w * .6) + ',' + (my + 30) + ' ' + (512 - w) + ',' + my + 'Z';
      return fill(outline + mouth, c.base, 'fill-rule="evenodd"') + beardShade(ctx, outline + mouth, 'beard') + line(outline, 9) + line(mouth, 4) + stache(ctx, 6);
    } } }
  ];

  // ---------- hair ----------
  // Each style: back (behind the head), front (over the forehead) and hat (what shows under a hat).
  function sideburns(ctx, big) {
    var c = ctx.hair, w = big || 0;
    var r = poly([[646, 330], [672 + w, 340], [676 + w, 420], [662, 436], [652, 380]]);
    return g(shape(r, c.base, 7) + shape(poly(mx([[646, 330], [672 + w, 340], [676 + w, 420], [662, 436], [652, 380]])), c.base, 7), fit(ctx));
  }
  var HAIR_STYLES = [
    { id: 'none', label: 'Bald', tier: 'common', parts: { hairFront: function (ctx) {
      if (ctx.traits.mask === 'ski-mask' || ctx.traits.mask === 'balaclava') return '';
      return g(fill(poly([[440, 240], [500, 222], [470, 262]]), '#fff', 'opacity=".35"'), fit(ctx));
    } } },
    { id: 'buzz', label: 'Buzz cut', tier: 'common', parts: { hairFront: function (ctx) {
      var c = ctx.hair, ticks = '';
      for (var x = 400; x <= 624; x += 22) ticks += 'M' + x + ',' + (250 + Math.abs(x - 512) * 0.08) + 'l5,10';
      return g(hairMass(ctx, smooth(mirror([[512, 192], [590, 200], [648, 248], [672, 318], [676, 386], [662, 394], [650, 330], [612, 298], [560, 288], [512, 294]])), 9, 'buzz') +
        line(ticks, 4, c.light, 'opacity=".7"') + fill(poly([[560, 210], [650, 260], [660, 320], [610, 290]]), c.shade), fit(ctx));
    }, hat: sideburns } },
    { id: 'slick-back', label: 'Slick back', tier: 'common', parts: { hairFront: function (ctx) {
      var c = ctx.hair;
      return g(hairMass(ctx, smooth(mirror([[512, 164], [602, 172], [664, 222], [686, 300], [682, 384], [664, 394], [652, 326], [626, 286], [580, 272], [540, 280], [512, 298]])), 10, 'slick') +
        line('M472,280C456,236 470,196 512,176M500,292C494,240 510,200 560,180M540,280C548,230 580,204 630,210M600,276C620,250 640,240 668,262', 5, c.light) +
        fill(poly([[600, 190], [670, 240], [684, 330], [640, 290]]), c.shade), fit(ctx));
    }, hat: sideburns } },
    { id: 'cornrows', label: 'Cornrows', tier: 'uncommon', parts: {
      hairBack: function (ctx) {
        var c = ctx.hair, b = '';
        [396, 424, 600, 628].forEach(function (x) { b += line('M' + x + ',420L' + (x + (x < 512 ? -24 : 24)) + ',760', 22) + line('M' + x + ',420L' + (x + (x < 512 ? -24 : 24)) + ',760', 13, c.base); });
        return g(b, fit(ctx));
      },
      hairFront: function (ctx) {
        var c = ctx.hair, rows = '';
        [-120, -80, -40, 0, 40, 80, 120].forEach(function (dx) {
          var x0 = 512 + dx, x1 = 512 + dx * 1.25;
          rows += line('M' + x0 + ',292Q' + (512 + dx * 1.1) + ',230 ' + x1 + ',196', 5, c.shade);
          for (var t = 0; t < 4; t++) { var y = 280 - t * 22, x = x0 + (x1 - x0) * (t / 4); rows += line('M' + (x - 7) + ',' + (y - 6) + 'L' + x + ',' + y + 'L' + (x + 7) + ',' + (y - 6), 3.5, c.light); }
        });
        return g(hairMass(ctx, smooth(mirror([[512, 190], [592, 198], [650, 246], [672, 318], [676, 388], [662, 394], [650, 330], [612, 300], [560, 290], [512, 294]])), 9, 'rows') + rows, fit(ctx));
      }, hat: function (ctx) { return sideburns(ctx); } } },
    { id: 'long', label: 'Long hair', tier: 'common', parts: {
      hairBack: function (ctx) {
        var c = ctx.hair;
        return g(hairMass(ctx, smooth(mirror([[512, 172], [624, 188], [694, 262], [716, 380], [718, 520], [736, 690], [714, 790], [640, 784], [512, 760]])), 11, 'longb') +
          fill(poly([[640, 470], [716, 470], [736, 690], [714, 790], [660, 780]]), c.shade) +
          line('M700,420Q716,600 704,770M340,420Q320,600 336,770M680,500Q690,640 670,780M362,500Q350,640 370,780', 4, c.shade), fit(ctx));
      },
      hairFront: function (ctx) {
        var c = ctx.hair;
        var right = smooth([[516, 204], [612, 214], [670, 282], [690, 400], [694, 560], [678, 610], [650, 560], [648, 420], [624, 320], [570, 270], [516, 250]]);
        var left = smooth(mx([[516, 204], [612, 214], [670, 282], [690, 400], [694, 560], [678, 610], [650, 560], [648, 420], [624, 320], [570, 270], [516, 250]]));
        return g(hairMass(ctx, left, 9, 'longl') + hairMass(ctx, right, 9, 'longr') +
          fill(poly([[640, 300], [676, 330], [690, 520], [660, 540]]), c.shade) + line('M560,238Q620,262 650,340M470,238Q410,262 380,340', 4, c.light) +
          line('M600,250Q664,330 672,560M574,250Q640,310 660,440M424,250Q360,330 352,560M450,250Q384,310 364,440', 4, c.shade), fit(ctx));
      },
      hat: function (ctx) {
        var c = ctx.hair;
        return g(shape(smooth([[640, 330], [690, 360], [694, 560], [678, 610], [650, 560], [648, 420]]), c.base, 9) +
          shape(smooth(mx([[640, 330], [690, 360], [694, 560], [678, 610], [650, 560], [648, 420]])), c.base, 9), fit(ctx));
      } } },
    { id: 'locs', label: 'Locs', tier: 'uncommon', parts: {
      hairBack: function (ctx) {
        var c = ctx.hair, b = '';
        for (var i = 0; i < 9; i++) {
          var x = 352 + i * 40, bend = (x - 512) * 0.18;
          b += line('M' + x + ',300Q' + (x + bend) + ',560 ' + (x + bend * 1.6) + ',' + (740 + (i % 3) * 18), 34) + line('M' + x + ',300Q' + (x + bend) + ',560 ' + (x + bend * 1.6) + ',' + (740 + (i % 3) * 18), 24, i % 2 ? c.base : c.shade);
        }
        return g(b, fit(ctx));
      },
      hairFront: function (ctx) {
        var c = ctx.hair, f = '';
        var cap = hairMass(ctx, smooth(mirror([[512, 176], [600, 186], [660, 238], [684, 320], [684, 400], [662, 404], [646, 330], [600, 292], [512, 296]])), 9, 'locs');
        [[420, 240, 380, 420], [452, 230, 432, 330], [572, 230, 592, 330], [604, 240, 650, 430], [640, 260, 676, 470], [384, 260, 352, 470]].forEach(function (l) {
          f += line('M' + l[0] + ',' + l[1] + 'Q' + ((l[0] + l[2]) / 2) + ',' + (l[1] + 40) + ' ' + l[2] + ',' + l[3], 30) + line('M' + l[0] + ',' + l[1] + 'Q' + ((l[0] + l[2]) / 2) + ',' + (l[1] + 40) + ' ' + l[2] + ',' + l[3], 20, c.base);
        });
        return g(cap + f + line('M470,200Q512,190 556,200', 4, c.light), fit(ctx));
      },
      hat: function (ctx) {
        var c = ctx.hair, f = '';
        [[650, 330, 676, 470], [628, 336, 640, 420], [374, 330, 348, 470], [396, 336, 384, 420]].forEach(function (l) {
          f += line('M' + l[0] + ',' + l[1] + 'L' + l[2] + ',' + l[3], 30) + line('M' + l[0] + ',' + l[1] + 'L' + l[2] + ',' + l[3], 20, c.base);
        });
        return g(f, fit(ctx));
      } } },
    { id: 'bun', label: 'Bun', tier: 'uncommon', parts: {
      hairBack: function (ctx) {
        var c = ctx.hair;
        return g(shape(smooth([[512, 108], [560, 120], [576, 160], [556, 200], [512, 210], [468, 200], [448, 160], [464, 120]]), c.base, 10) +
          line('M478,140Q512,124 548,146M472,172Q512,160 552,180', 4, c.light), fit(ctx));
      },
      hairFront: function (ctx) {
        var c = ctx.hair;
        return g(hairMass(ctx, smooth(mirror([[512, 186], [596, 194], [654, 244], [676, 322], [678, 400], [662, 406], [648, 330], [606, 290], [540, 276], [512, 282]])), 9, 'bun') +
          line('M512,282Q470,240 430,250M512,282Q560,236 610,252M512,190V280', 4, c.light) +
          fill(poly([[590, 200], [660, 250], [676, 330], [640, 300]]), c.shade), fit(ctx));
      }, hat: sideburns } },
    { id: 'curly-top', label: 'Curly top', tier: 'common', parts: { hairFront: function (ctx) {
      var c = ctx.hair, p = [], k;
      for (k = 0; k <= 14; k++) {
        var a = Math.PI * (k / 14), r = (k % 2 ? 182 : 196);
        p.push([512 + Math.cos(Math.PI - a) * r * 0.98, 330 - Math.sin(a) * r * 0.92]);
      }
      p = p.concat([[668, 392], [650, 330], [600, 300], [540, 292], [512, 300], [484, 292], [424, 300], [374, 330], [356, 392]]);
      var curls = '';
      [[440, 220], [500, 196], [566, 204], [620, 240], [400, 270], [640, 300], [470, 260], [550, 250]].forEach(function (q) { curls += line('M' + (q[0] - 12) + ',' + q[1] + 'a12,12 0 1 1 12,12', 4, c.light); });
      return g(hairMass(ctx, smooth(p), 10, 'curly') + curls, fit(ctx));
    }, hat: function (ctx) { return sideburns(ctx, 14); } } },
    { id: 'afro', label: 'Afro', tier: 'rare', parts: {
      hairBack: function (ctx) {
        var c = ctx.hair, p = [];
        for (var k = 0; k < 28; k++) {
          var a = (k / 28) * Math.PI * 2, r = (k % 2 ? 246 : 262);
          p.push([512 + Math.cos(a) * r * 1.02, 330 + Math.sin(a) * r * 0.84]);
        }
        return g(hairMass(ctx, smooth(p), 12, 'afro'), fit(ctx));
      },
      hairFront: function (ctx) {
        var c = ctx.hair;
        return g(fill(smooth(mirror([[512, 160], [640, 180], [700, 260], [700, 360], [672, 396], [650, 330], [600, 300], [540, 292], [512, 300]])), c.base) +
          line('M356,392Q374,330 424,300Q470,290 512,300Q554,290 600,300Q650,330 668,392', 8) +
          line('M450,230a14,14 0 1 1 14,14M560,220a14,14 0 1 1 14,14M610,280a14,14 0 1 1 14,14M410,290a14,14 0 1 1 14,14', 4, c.light), fit(ctx));
      }, hat: function (ctx) { return sideburns(ctx, 20); } } },
    { id: 'receding', label: 'Receding', tier: 'uncommon', parts: {
      hairFront: function (ctx) {
        var c = ctx.hair;
        var r = poly([[620, 270], [660, 300], [684, 360], [686, 420], [670, 440], [660, 380], [640, 330], [604, 300]]);
        return g(shape(r, c.base, 8) + shape(poly(mx([[620, 270], [660, 300], [684, 360], [686, 420], [670, 440], [660, 380], [640, 330], [604, 300]])), c.base, 8) +
          line('M500,226Q512,214 530,228M486,240Q500,226 516,236', 4, c.base) +
          line('M676,330L700,322M676,370L704,372M348,330L324,322M348,370L320,372', 5, c.base), fit(ctx));
      }, hat: function (ctx) { return sideburns(ctx, 10); } } }
  ];
  var HAIR_COLORS = Object.keys(HAIR).map(function (id) { return { id: id, label: HAIR[id].label, tier: id === 'auburn' || id === 'white' ? 'uncommon' : 'common', parts: {} }; });
  var SKIN_TONES = Object.keys(SKIN).map(function (id) { return { id: id, label: SKIN[id].label, tier: 'common', parts: {} }; });

  // ---------- clothing ----------
  // Shared torso silhouette.
  var TORSO = 'M-20,1034L-20,930C0,880 60,846 140,826L300,788C360,772 410,760 440,744L584,744C614,760 664,772 724,788L884,826C964,846 1024,880 1044,930L1044,1034Z';
  // Every garment gets the same light: angular folds, a hatched shadow side, a cool rim on the right shoulder.
  var FOLDS = fill(poly([[700, 776], [1044, 900], [1044, 1040], [770, 1040], [742, 940], [716, 860]]), '#0b0806', 'opacity=".42"') +
    fill(poly([[790, 820], [860, 838], [826, 1040], [772, 1040]]), '#0b0806', 'opacity=".35"') +
    fill(poly([[236, 856], [300, 840], [250, 1040], [196, 1040]]), '#0b0806', 'opacity=".26"') +
    fill(poly([[580, 812], [660, 800], [612, 884]]), '#0b0806', 'opacity=".22"') +
    fill(poly([[380, 900], [440, 880], [420, 1040], [380, 1040]]), '#0b0806', 'opacity=".14"') +
    fill(poly([[100, 864], [262, 814], [240, 834], [96, 890]]), '#fff', 'opacity=".16"') +
    fill(poly([[300, 806], [410, 780], [392, 796], [292, 822]]), '#fff', 'opacity=".14"') +
    fill(poly([[330, 900], [360, 890], [340, 980]]), '#fff', 'opacity=".1"');
  function torso(ctx, base, shade, extra, pattern) {
    var c = clip(ctx, 'torso', TORSO);
    return '<defs>' + c.def + '</defs>' + fill(TORSO, base) +
      g((pattern || '') + fill(poly([[700, 776], [1044, 900], [1044, 1040], [770, 1040], [742, 940], [716, 860]]), shade) +
        line('M196,1040C214,950 244,900 290,872', 8, shade) + line('M828,1040C810,950 780,900 734,872', 6, INK, 'opacity=".5"') + (extra || '') + FOLDS +
        line(hatch(760, 850, 1020, 1030, 22, .6, 22, 'torso'), 3, '#0b0806', 'opacity=".35"') +
        '', 'clip-path="' + c.url + '"') + rim(ctx, TORSO, 'trim', 40, 18, 'M600,600H1012V1000H600Z', .85) + line(TORSO, 13);
  }
  function vNeck(ctx, color, depth) {
    return fill(poly([[440, 744], [584, 744], [552, 820], [512, 744 + depth], [472, 820]]), color);
  }
  function collarFlaps(base, shade, spread) {
    var s = spread || 0;
    var r = poly([[566, 726], [626 + s, 760], [604 + s, 830], [540, 880], [548, 790]]);
    var l = poly(mx([[566, 726], [626 + s, 760], [604 + s, 830], [540, 880], [548, 790]]));
    return shape(l, base, 8) + shape(r, shade, 8);
  }
  function lapels(base, shade, top, depth) {
    var r = poly([[572, top], [650, 780], [700, 800], [640, 860], [670, 880], [528, depth]]);
    return shape(poly(mx([[572, top], [650, 780], [700, 800], [640, 860], [670, 880], [528, depth]])), base, 8) + shape(r, shade, 8);
  }
  function pattern(ctx, name, w, h, body) {
    var id = ctx.uid + '-' + name;
    return { def: '<pattern id="' + id + '" width="' + w + '" height="' + h + '" patternUnits="userSpaceOnUse">' + body + '</pattern>', url: 'url(#' + id + ')' };
  }
  function racingHood(ctx) {
    if (ctx.traits.headwear === 'hood-up') return '';
        // Hood bunched around the neck, flame lining showing on both sides, like the interview jacket.
        var outer = 'M318,806C292,716 344,636 424,622C470,616 554,616 600,622C680,636 732,716 706,806C640,842 384,842 318,806Z';
        var hole = 'M452,640C476,636 548,636 572,640L590,784C556,796 468,796 434,784Z';
        var fl = function (side) {
          var m = function (p) { return side > 0 ? p : [1024 - p[0], p[1]]; };
          return fill(poly([[580, 636], [626, 630], [672, 660], [700, 720], [700, 800], [604, 792], [592, 700]].map(m)), '#e56b25') +
            fill(poly([[588, 650], [630, 646], [612, 680], [662, 676], [636, 716], [690, 722], [640, 760], [692, 790], [604, 786], [596, 700]].map(m)), '#f3b632') +
            fill(poly([[600, 700], [640, 690], [618, 730], [652, 740], [606, 770]].map(m)), '#c9302a');
        };
        return shape(outer + hole, '#232125', 10, 'fill-rule="evenodd"') + fl(1) + fl(-1) +
          fill(poly([[640, 640], [700, 700], [706, 806], [650, 826], [660, 740]]), '#0f0e10', 'opacity=".8"') +
          fill(poly([[360, 680], [420, 640], [400, 700], [352, 750]]), '#4a4652') +
          line(hole, 6);
  }
  var CLOTHING = [
    { id: 'plain-tee', label: 'Plain tee', tier: 'common', neckline: 'crew', pin: [700, 900], parts: {
      clothing: function (ctx) { return torso(ctx, '#e6dcc6', '#b9ad95'); },
      collar: function () { return shape('M436,744C460,800 564,800 588,744L604,752C580,830 444,830 420,752Z', '#d6cab2', 7); } } },
    { id: 'denim', label: 'Denim shirt', tier: 'common', neckline: 'collar', pin: [712, 912], parts: {
      clothing: function (ctx) {
        return torso(ctx, '#5e7fa5', '#41607f', line('M512,860V1040', 6) + '<circle cx="522" cy="900" r="7" fill="#d9d2c3"/><circle cx="522" cy="980" r="7" fill="#d9d2c3"/>' +
          shape(poly([[640, 860], [770, 852], [776, 940], [646, 950]]), '#5476a0', 6) + shape(poly(mx([[640, 860], [770, 852], [776, 940], [646, 950]])), '#5476a0', 6) +
          line('M70,980L180,930M854,930L964,980', 5, '#2d4560')) + vNeck(ctx, ctx.skin.shade, 120);
      },
      collar: function () { return collarFlaps('#6e8fb3', '#4d6d90', 10); } } },
    { id: 'flannel', label: 'Flannel', tier: 'common', neckline: 'collar', pin: [712, 912], parts: {
      clothing: function (ctx) {
        var p = pattern(ctx, 'plaid', 96, 96, '<rect width="96" height="96" fill="#a8382b"/><rect y="30" width="96" height="30" fill="#5d1c16" opacity=".75"/><rect x="34" width="28" height="96" fill="#5d1c16" opacity=".6"/><rect y="78" width="96" height="6" fill="#e0a165" opacity=".8"/><rect x="80" width="6" height="96" fill="#e0a165" opacity=".7"/><rect x="8" width="4" height="96" fill="#1d0f0c" opacity=".7"/>');
        return '<defs>' + p.def + '</defs>' + torso(ctx, '#a8382b', '#3a120d', '', fill(TORSO, p.url)) +
          vNeck(ctx, '#e3d6bb', 110) + line('M512,850V1040', 6) + '<circle cx="522" cy="920" r="7" fill="#e3d6bb" stroke="' + INK + '" stroke-width="3"/>';
      },
      collar: function (ctx) {
        var p = pattern(ctx, 'plaid2', 96, 96, '<rect width="96" height="96" fill="#b8473a"/><rect y="30" width="96" height="30" fill="#5d1c16" opacity=".7"/><rect x="34" width="28" height="96" fill="#5d1c16" opacity=".55"/>');
        return '<defs>' + p.def + '</defs>' + collarFlaps(p.url, '#6e221a', 14);
      } } },
    { id: 'work-shirt', label: 'Work shirt', tier: 'common', neckline: 'collar', pin: [716, 900], parts: {
      clothing: function (ctx) {
        return torso(ctx, '#b29a6b', '#7f6a43', line('M512,850V1040', 6) +
          shape(poly([[650, 860], [776, 856], [780, 950], [654, 956]]), '#a68d5e', 6) +
          shape(smooth([[300, 880], [370, 872], [384, 902], [370, 932], [300, 936], [282, 906]]), '#efe7d6', 6) +
          line('M306,904H366', 4, '#7f6a43')) + vNeck(ctx, ctx.skin.shade, 100);
      },
      collar: function () { return collarFlaps('#c2aa7a', '#8b7550', 6); } } },
    { id: 'pinstripes', label: 'Pinstripe suit', tier: 'rare', neckline: 'open', pin: [664, 872], parts: {
      clothing: function (ctx) {
        var p = pattern(ctx, 'pin', 30, 30, '<rect width="30" height="30" fill="#33343b"/><rect x="14" width="2.4" height="30" fill="#a9a8a2" opacity=".85"/>');
        return '<defs>' + p.def + '</defs>' + torso(ctx, '#33343b', '#16161b', '', fill(TORSO, p.url)) +
          fill(poly([[446, 744], [578, 744], [580, 900], [512, 1040], [444, 900]]), '#e9e3d4') + vNeck(ctx, ctx.skin.shade, 90) +
          fill(poly([[300, 840], [360, 834], [356, 852], [306, 858]]), '#e9e3d4');
      },
      collar: function (ctx) {
        var p = pattern(ctx, 'pin2', 30, 30, '<rect width="30" height="30" fill="#3c3d45"/><rect x="14" width="2.4" height="30" fill="#b5b4ae" opacity=".85"/>');
        return '<defs>' + p.def + '</defs>' + collarFlaps('#f1ece0', '#cfc7b5', 0) + lapels(p.url, '#1d1d22', 760, 1040);
      } } },
    { id: 'navy-suit', label: 'Navy suit and tie', tier: 'uncommon', neckline: 'tie', pin: [664, 872], parts: {
      clothing: function (ctx) {
        return torso(ctx, '#223358', '#121c33') + fill(poly([[446, 744], [578, 744], [580, 900], [512, 1040], [444, 900]]), '#ece7dc') +
          shape(poly([[494, 790], [530, 790], [546, 960], [512, 1040], [478, 960]]), '#8c2333', 6) + shape(poly([[488, 760], [536, 760], [530, 796], [494, 796]]), '#8c2333', 6) +
          line('M500,840L540,820M496,900L544,878', 5, '#5a1520');
      },
      collar: function () { return collarFlaps('#f4f0e7', '#d2cbbb', -4) + lapels('#2b3e67', '#14203b', 770, 1040); } } },
    { id: 'hoodie', label: 'Hoodie', tier: 'common', neckline: 'hood', hood: { base: '#8b8883', shade: '#5f5c58', inner: '#45423f' }, pin: [700, 920], parts: {
      clothing: function (ctx) {
        return torso(ctx, '#8b8883', '#5f5c58', line('M486,800L478,940M538,800L546,940', 6, '#d8d3ca') + '<circle cx="478" cy="944" r="8" fill="#d8d3ca"/><circle cx="546" cy="944" r="8" fill="#d8d3ca"/>');
      },
      collar: function (ctx) {
        if (ctx.traits.headwear === 'hood-up') return '';
        return shape('M380,760C380,690 440,690 512,700C584,690 644,690 644,760C620,800 404,800 380,760Z', '#9b9892', 9) + fill('M430,752C460,730 564,730 594,752C570,770 454,770 430,752Z', '#4a4744');
      } } },
    { id: 'track-jacket', label: 'Track jacket', tier: 'uncommon', neckline: 'zip', pin: [700, 900], parts: {
      clothing: function (ctx) {
        var st = 'M430,776C380,792 300,808 150,846C80,866 20,900 -20,950', st2 = 'M594,776C644,792 724,808 874,846C944,866 1004,900 1044,950';
        return torso(ctx, '#a92a31', '#6a161b', line(st, 44, '#efe8da') + line(st, 12, '#203461') + line(st2, 44, '#efe8da') + line(st2, 12, '#203461')) +
          line('M512,790V1040', 7) + line('M512,800V1040', 3, '#d8c27a');
      },
      collar: function () { return shape('M434,736L590,736L604,800L512,812L420,800Z', '#a92a31', 8) + line('M420,786L604,786', 6, '#efe8da'); } } },
    { id: 'blazer', label: 'Camel blazer', tier: 'uncommon', neckline: 'open', pin: [664, 872], parts: {
      clothing: function (ctx) {
        return torso(ctx, '#b98b55', '#86602f') + fill(poly([[440, 744], [584, 744], [588, 920], [512, 1040], [436, 920]]), '#ece2cf') + vNeck(ctx, ctx.skin.shade, 70);
      },
      collar: function () { return lapels('#c79a63', '#8f6735', 752, 1000); } } },
    { id: 'racing-jacket', label: 'Racing jacket', tier: 'epic', neckline: 'zip', hood: { base: '#232125', shade: '#121113', inner: '#d4612a' }, pin: [716, 900], parts: {
      clothing: function (ctx) {
        var dots = '';
        for (var i = 0; i < 5; i++) for (var j = 0; j < 4; j++) { dots += '<circle cx="' + (150 + i * 26 + j * 10) + '" cy="' + (850 + j * 24 - i * 8) + '" r="5" fill="' + INK + '"/>'; dots += '<circle cx="' + (874 - i * 26 - j * 10) + '" cy="' + (850 + j * 24 - i * 8) + '" r="5" fill="' + INK + '"/>'; }
        return torso(ctx, '#232125', '#0f0e10',
          fill('M90,834C160,812 230,796 300,786L296,960L80,990Z', '#e9e3d5') + fill('M934,834C864,812 794,796 724,786L728,960L944,990Z', '#e9e3d5') + dots +
          fill(poly([[560, 790], [700, 780], [660, 840], [740, 830], [640, 900], [690, 900], [580, 960]]), '#e56b25') +
          fill(poly([[580, 820], [660, 816], [620, 860], [680, 856], [604, 900]]), '#f3b632') +
          fill(poly([[464, 790], [330, 800], [380, 846], [300, 850], [420, 900], [360, 906], [456, 960]]), '#e56b25') +
          fill(poly([[448, 830], [370, 830], [410, 864], [350, 870], [430, 900]]), '#f3b632') +
          shape(poly([[640, 950], [760, 944], [764, 1000], [644, 1006]]), '#e9e3d5', 6) + text(702, 992, 46, INK, '07')) +
          line('M512,790V1040', 7) + line('M512,800V1040', 3, '#c9c3b5') + racingHood(ctx);
      },
      collar: function (ctx) {
        return shape('M430,740L594,740L606,804L512,814L418,804Z', '#232125', 8);
      } } },
    { id: 'western-jacket', label: 'Western jacket', tier: 'rare', neckline: 'collar', pin: [716, 900], parts: {
      clothing: function (ctx) {
        return torso(ctx, '#7c4c2b', '#4e2d18', line('M80,900C200,860 300,880 380,930L440,880M944,900C824,860 724,880 644,930L584,880', 6, '#e7d5ae') +
          '<circle cx="540" cy="930" r="8" fill="#e7d5ae" stroke="' + INK + '" stroke-width="3"/><circle cx="540" cy="1000" r="8" fill="#e7d5ae" stroke="' + INK + '" stroke-width="3"/>' + line('M512,860V1040', 6)) +
          vNeck(ctx, '#d9cbb0', 110);
      },
      collar: function () { return collarFlaps('#8f5a35', '#5a341d', 22); } } }
  ];
  CLOTHING.forEach(function (c) { if (!c.tier) c.tier = 'common'; });

  // ---------- masks ----------
  function maskShape(ctx) {
    var h = ctx.head;
    // Knit over the ears and a taller, tapered crown.
    var p = h.pts.map(function (q) {
      var x = 512 + (q[0] - 512) * 1.06, y = q[1] - (q[1] < 420 ? 12 : 0) + (q[1] > 560 ? 8 : 0);
      if (q[1] < 300) { x = 512 + (x - 512) * .97; y -= 14 * (300 - q[1]) / 100; }
      if (q[1] >= 380 && q[1] <= 530) x = Math.max(x, h.ear + 36);
      return [x, y];
    });
    p[p.length - 1] = [512, h.chin + 12];
    var head = mirror(p);
    return smooth(head);
  }
  var MASKS = [
    { id: 'none', label: 'No mask', tier: 'common', parts: {} },
    { id: 'ski-mask', label: 'Ski mask', tier: 'epic', forces: { hair: 'none', facialHair: 'none', earrings: 'none' }, parts: { mask: function (ctx) {
      var base = '#1c1f30', mid = '#2a3048', light = '#3d4668', shade = '#0e1019', core = '#06070c';
      var h = ctx.head, G = geom(ctx), t = G.tip, my = G.my;
      var d = maskShape(ctx), c = clip(ctx, 'ski', d);
      var E = function (y, k) { return 512 + (edgeAt(h, y) - 512) * k; };
      var neck = 'M432,600L592,600L606,800L418,800Z';
      var plane = jag([[520, h.top - 30], [E(300, .34), 300], [E(380, .5), 380], [E(420, .36), 420], [E(480, .58), 480], [E(560, .42), 560], [E(620, .3), 620], [530, h.chin + 30]], 6, 'skip').concat([[780, h.chin + 40], [780, h.top - 40]]);
      var ribs = '';
      for (var x = 392; x <= 632; x += 20) ribs += 'M' + x + ',' + (h.top + 40 + Math.abs(x - 512) * .5) + 'Q' + (512 + (x - 512) * 1.08) + ',440 ' + (512 + (x - 512) * .9) + ',' + (h.chin + 10);
      return '<defs>' + c.def + '</defs>' + shape(neck, base, 9) +
        g(fill('M520,600H640V800H540Z', shade) + line('M436,640Q512,628 588,640M430,690Q512,678 594,690M426,740Q512,728 598,740', 3, light, 'opacity=".35"')) +
        shape(d, base, 12) + g(
          line(ribs, 3, light, 'opacity=".08"') +
          fill(poly(plane), shade) +
          fill(poly(jag([[E(300, .9), 300], [E(520, .82), 520], [E(640, .4), 640], [530, h.chin + 30], [780, h.chin + 40], [780, 300]], 5, 'skik')), core, 'opacity=".75"') +
          // lit planes: forehead, brow ledge, cheekbone, nose ridge and tip, upper lip, chin
          fill(smooth([[1024 - E(300, .86), 300], [470, h.top + 30], [520, h.top + 20], [506, 330], [1024 - E(380, .5), 372]]), mid) +
          '' +
          fill(poly([[408, 396], [500, 384], [506, 398], [414, 412]]), mid) +
          fill(smooth([[1024 - E(470, .92), 466], [1024 - E(470, .44), 462], [1024 - E(540, .5), 524], [1024 - E(560, .86), 560]]), mid) +
          fill(smooth([[1024 - E(470, .82), 474], [1024 - E(470, .56), 470], [1024 - E(510, .76), 498]]), light, 'opacity=".45"') +
          fill(poly([[500, 410], [516, 404], [520, t - 16], [494, t - 8]]), mid) +
          fill(poly([[502, 420], [510, 418], [508, t - 24], [498, t - 22]]), light) +
          fill(smooth([[494, t - 14], [530, t - 18], [540, t + 6], [512, t + 16], [486, t + 6]]), mid) +
          fill(poly([[536, t - 10], [560, t + 4], [540, t + 22], [520, t + 14]]), shade) +
          fill(poly([[506, t - 8], [518, t - 10], [514, t + 4], [502, t + 4]]), light) +
          fill(poly([[480, t + 22], [540, t + 22], [544, my - 10], [478, my - 8]]), mid, 'opacity=".7"') +
          fill(poly([[486, h.chin - 40], [520, h.chin - 44], [512, h.chin - 18], [482, h.chin - 20]]), mid) +
          // eye hollows and the mouth press
          fill(poly([[408, 418], [496, 412], [498, 440], [470, 452], [416, 446]]), core, 'opacity=".9"') +
          fill(poly([[528, 412], [618, 418], [612, 448], [556, 452], [526, 440]]), core) +
          line('M418,432Q452,422 488,430', 3, light, 'opacity=".5"') +
          fill(poly([[512 - G.mw, my - 2], [512 + G.mw, my - 4], [512 + G.mw * .7, my + 8], [512 - G.mw * .6, my + 8]]), core, 'opacity=".8"') +
          fill(poly([[512 - G.mw * .5, my + 22], [512 + G.mw * .6, my + 20], [512 + G.mw * .3, my + 40], [512 - G.mw * .3, my + 38]]), shade) +
          line('M512,' + (h.top - 6) + 'Q518,' + (h.top + 60) + ' 512,' + (h.top + 120), 4, core, 'opacity=".7"'),
          'clip-path="' + c.url + '"') + rim(ctx, d, 'skir', 34, 15, 560, .6) + line(smooth(h.pts.slice(3).map(function (q) { return [512 + (q[0] - 512) * 1.06, q[1]]; }), false), 18) +
        line('M418,790Q512,772 606,790', 6, light, 'opacity=".6"');
    } } },
    { id: 'balaclava', label: 'Balaclava', tier: 'rare', forces: { hair: 'none', facialHair: 'none', earrings: 'none' }, parts: { mask: function (ctx) {
      var base = '#2b2a2c', shade = '#171618';
      var d = maskShape(ctx);
      var slit = 'M404,404C440,388 584,388 620,404L622,468C584,478 440,478 402,468Z';
      var c = clip(ctx, 'bala', d);
      return '<defs>' + c.def + '</defs>' + shape('M436,600L588,600L604,800L420,800Z', base, 9) +
        shape(d + slit, base, 12, 'fill-rule="evenodd"') +
        g(fill(poly([[590, 170], [720, 300], [720, 720], [544, 720], [560, 640], [604, 560], [626, 480], [622, 400], [610, 330]]), shade), 'clip-path="' + c.url + '"') +
        line(slit, 9) + line('M470,560Q512,552 554,560', 4, '#4a484c');
    } } },
    { id: 'bandana-mask', label: 'Bandana mask', tier: 'rare', forces: { facialHair: 'none' }, parts: { mask: function (ctx) {
      var col = ctx.maskColor || '#26385f';
      var d = smooth([[380, 470], [512, 486], [644, 470], [672, 520], [640, 640], [600, 720], [512, 800], [424, 720], [384, 640], [352, 520]]);
      var dots = '';
      [[440, 560], [512, 600], [584, 560], [470, 670], [554, 670], [512, 730], [420, 510], [604, 510]].forEach(function (q) { dots += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="9" fill="none" stroke="#efe6d2" stroke-width="4"/><circle cx="' + q[0] + '" cy="' + q[1] + '" r="3" fill="#efe6d2"/>'; });
      return shape(d, col, 11) + fill(poly([[560, 486], [650, 474], [668, 520], [620, 690], [560, 600]]), '#000', 'opacity=".28"') + dots +
        line('M392,540Q512,560 632,540', 4, '#000', 'opacity=".35"');
    } } }
  ];

  // ---------- necklaces ----------
  var JEWELRY = [
    { id: 'none', label: 'None', tier: 'common', parts: {} },
    { id: 'gold-chain', label: 'Gold chain', tier: 'rare', excludes: { clothing: ['navy-suit'] }, parts: { jewelry: function () {
      var d = 'M440,736C450,840 480,900 512,904C544,900 574,840 584,736';
      return line(d, 30) + line(d, 20, '#d8a321') + line(d, 8, '#f6d66b', 'stroke-dasharray="10 12"') + line(d, 4, '#8a6410', 'stroke-dasharray="3 19" stroke-dashoffset="4"');
    } } },
    { id: 'pearls', label: 'Pearls', tier: 'uncommon', parts: { jewelry: function () {
      var s = '';
      for (var i = 0; i <= 12; i++) {
        var t = i / 12, x = 448 + t * 128, y = 742 + Math.sin(t * Math.PI) * 58;
        s += '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="11" fill="#f1ece0" stroke="' + INK + '" stroke-width="4"/><circle cx="' + n(x - 3) + '" cy="' + n(y - 3) + '" r="3" fill="#fff"/>';
      }
      return s;
    } } },
    { id: 'cross', label: 'Cross pendant', tier: 'uncommon', parts: { jewelry: function () {
      return line('M450,740C462,800 490,836 512,840C534,836 562,800 574,740', 5, '#c9a43c') +
        shape('M504,842H520V864H536V878H520V914H504V878H488V864H504Z', '#d8b24a', 5);
    } } },
    { id: 'bolo', label: 'Bolo tie', tier: 'rare', requires: { clothing: ['denim', 'flannel', 'work-shirt', 'western-jacket'] }, parts: { jewelry: function () {
      return line('M480,750L500,830L494,960M544,750L524,830L530,960', 6) +
        '<circle cx="494" cy="964" r="7" fill="#c8c3b6" stroke="' + INK + '" stroke-width="3"/><circle cx="530" cy="964" r="7" fill="#c8c3b6" stroke="' + INK + '" stroke-width="3"/>' +
        shape(smooth([[512, 790], [544, 806], [548, 836], [512, 856], [476, 836], [480, 806]]), '#c8c3b6', 6) + '<circle cx="512" cy="824" r="13" fill="#3aa39a" stroke="' + INK + '" stroke-width="4"/>';
    } } }
  ];

  // ---------- earrings ----------
  function lobes(ctx) { var e = ctx.head.ear; return [[e + 12, 506], [1024 - e - 12, 506]]; }
  var EARRINGS = [
    { id: 'none', label: 'None', tier: 'common', parts: {} },
    { id: 'studs', label: 'Diamond studs', tier: 'uncommon', parts: { earrings: function (ctx) {
      return lobes(ctx).map(function (p) { return shape(poly([[p[0], p[1] - 10], [p[0] + 9, p[1]], [p[0], p[1] + 10], [p[0] - 9, p[1]]]), '#e8f2f4', 4) + '<circle cx="' + (p[0] - 2) + '" cy="' + (p[1] - 3) + '" r="2.5" fill="#fff"/>'; }).join('');
    } } },
    { id: 'hoops', label: 'Gold hoops', tier: 'uncommon', parts: { earrings: function (ctx) {
      return lobes(ctx).map(function (p) { return '<circle cx="' + p[0] + '" cy="' + (p[1] + 30) + '" r="30" fill="none" stroke="' + INK + '" stroke-width="13"/><circle cx="' + p[0] + '" cy="' + (p[1] + 30) + '" r="30" fill="none" stroke="#d8a321" stroke-width="6"/>'; }).join('');
    } } }
  ];

  // ---------- eyewear ----------
  var EYEWEAR = [
    { id: 'none', label: 'None', tier: 'common', parts: {} },
    { id: 'aviators', label: 'Aviators', tier: 'rare', parts: { eyewear: function (ctx) {
      function lens(cx) {
        var d = smooth([[cx - 52, 410], [cx, 402], [cx + 52, 410], [cx + 48, 450], [cx + 10, 476], [cx - 36, 466]]);
        return shape(d, '#2f3d33', 9) + fill(poly([[cx - 40, 416], [cx - 6, 412], [cx - 34, 452]]), '#7d8f80', 'opacity=".7"') + line(d, 4, '#d8a321');
      }
      var e = ctx.head.ear;
      return line('M' + (1024 - e) + ',416L400,414M624,414L' + e + ',416', 6) + lens(452) + lens(572) + line('M500,410Q512,402 524,410M496,424H528', 5);
    } } },
    { id: 'square-shades', label: 'Square shades', tier: 'uncommon', parts: { eyewear: function (ctx) {
      var e = ctx.head.ear;
      function lens(cx) { return shape('M' + (cx - 54) + ',404H' + (cx + 50) + 'L' + (cx + 46) + ',462H' + (cx - 50) + 'Z', '#141414', 12) + fill(poly([[cx - 40, 412], [cx - 10, 412], [cx - 36, 450]]), '#5b5b5b', 'opacity=".6"'); }
      return line('M' + (1024 - e) + ',414L398,410M626,410L' + e + ',414', 10) + lens(452) + lens(572) + line('M500,414H524', 10);
    } } },
    { id: 'readers', label: 'Gold readers', tier: 'common', parts: { eyewear: function (ctx) {
      var e = ctx.head.ear;
      function lens(cx) { var d = 'M' + (cx - 40) + ',412Q' + cx + ',402 ' + (cx + 40) + ',412L' + (cx + 36) + ',452Q' + cx + ',462 ' + (cx - 36) + ',452Z'; return fill(d, '#fff', 'opacity=".14"') + line(d, 9) + line(d, 4, '#d8a321') + line('M' + (cx - 26) + ',420L' + (cx - 14) + ',444', 3, '#fff', 'opacity=".8"'); }
      return line('M' + (1024 - e) + ',418L412,414M612,414L' + e + ',418', 5) + lens(452) + lens(572) + line('M492,418Q512,408 532,418', 5);
    } } },
    { id: 'rose-tints', label: 'Rose tints', tier: 'rare', parts: { eyewear: function (ctx) {
      var e = ctx.head.ear;
      function lens(cx) { return '<circle cx="' + cx + '" cy="' + (EYE_Y - 2) + '" r="40" fill="#d9707f" fill-opacity=".62" stroke="' + INK + '" stroke-width="9"/><circle cx="' + cx + '" cy="' + (EYE_Y - 2) + '" r="40" fill="none" stroke="#d8a321" stroke-width="4"/>' + line('M' + (cx - 22) + ',414L' + (cx - 30) + ',436', 4, '#fff', 'opacity=".7"'); }
      return line('M' + (1024 - e) + ',420L412,420M612,420L' + e + ',420', 5) + lens(452) + lens(572) + line('M492,422Q512,410 532,422', 5);
    } } }
  ];

  // ---------- headwear ----------
  function brimShadow() { return fill('M352,346C440,336 584,336 672,346L664,404C600,390 424,390 360,404Z', INK, 'opacity=".3"'); }
  function cap(color, shade, label, labelColor) {
    return function (ctx) {
      var crown = smooth([[512, 150], [602, 158], [664, 206], [688, 282], [690, 336], [512, 330], [334, 336], [336, 282], [360, 206], [422, 158]]);
      var brim = 'M318,330C380,310 644,310 706,330C716,354 702,376 680,380C620,362 404,362 344,380C322,376 308,354 318,330Z';
      var c = clip(ctx, 'crown', crown);
      return g(brimShadow() + '<defs>' + c.def + '</defs>' + fill(crown, color) +
        g(fill(poly([[590, 140], [720, 240], [720, 340], [640, 336], [620, 230]]), shade) + line('M512,150V330M430,170Q450,250 440,332M594,170Q574,250 584,332', 4, shade), 'clip-path="' + c.url + '"') + rim(ctx, crown, 'crim', 30, 13, 590, .8) +
        line(crown, 11) + '<circle cx="512" cy="152" r="9" fill="' + shade + '" stroke="' + INK + '" stroke-width="5"/>' +
        (label ? text(512, 290, 62, labelColor, label, 'letter-spacing="2"') : '') +
        shape(brim, shade, 10) + line('M352,346C440,334 584,334 672,346', 4, INK, 'opacity=".6"'), fit(ctx));
    };
  }
  function bandana(color) {
    return function (ctx) {
      var top = smooth(mirror([[512, 168], [604, 178], [668, 230], [690, 310], [684, 344], [512, 318]]));
      var dots = '';
      [[440, 220], [512, 200], [584, 220], [640, 280], [384, 280], [470, 280], [554, 280]].forEach(function (q) { dots += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="10" fill="none" stroke="#efe6d2" stroke-width="4"/><circle cx="' + q[0] + '" cy="' + q[1] + '" r="3.5" fill="#efe6d2"/>'; });
      return g(shape(top, color, 11) + dots + line('M344,330Q512,300 680,330', 8, '#000', 'opacity=".3"') +
        shape(smooth([[684, 300], [748, 330], [770, 390], [730, 370], [700, 350]]), color, 8) +
        shape(smooth([[690, 320], [730, 400], [720, 460], [700, 410]]), color, 8), fit(ctx));
    };
  }
  var HEADWEAR = [
    { id: 'none', label: 'None', tier: 'common', parts: {} },
    { id: 'red-cap', label: 'Red MAGA cap', tier: 'uncommon', parts: { headwear: cap('#b52a2a', '#7c1717', 'MAGA', '#f2e7d0') } },
    { id: 'union-cap', label: 'Union cap', tier: 'uncommon', parts: { headwear: cap('#223a63', '#13223d', 'UNION', '#f2e7d0') } },
    { id: 'black-cap', label: 'Black cap', tier: 'common', parts: { headwear: cap('#26262a', '#111113') } },
    { id: 'cowboy-hat', label: 'Cowboy hat', tier: 'rare', parts: { headwear: function (ctx) {
      var crown = smooth([[512, 166], [574, 146], [624, 166], [644, 236], [650, 306], [512, 304], [374, 306], [380, 236], [400, 166], [450, 146]]);
      var brim = 'M210,330C250,286 420,300 512,302C604,300 774,286 814,330C800,362 712,352 660,350C604,374 420,374 364,350C312,352 224,362 210,330Z';
      return g(brimShadow() + fill(crown, '#c49b5f') + fill(poly([[580, 150], [640, 200], [650, 300], [600, 300]]), '#94713e') + rim(ctx, crown, 'cwr', 30, 13, 580, .8) + line(crown, 11) +
        line('M470,170Q512,200 554,170', 6) + fill('M378,270H646V304H378Z', '#3b2616') + line('M378,270H646M378,304H646', 6) +
        shape(brim, '#b48b51', 11) + fill('M600,352C700,350 790,350 814,330C800,362 712,352 660,350Z', '#94713e'), fit(ctx));
    } } },
    { id: 'fedora', label: 'Fedora', tier: 'rare', parts: { headwear: function (ctx) {
      var crown = smooth([[512, 182], [580, 160], [630, 180], [650, 250], [656, 312], [512, 314], [368, 312], [374, 250], [394, 180], [444, 160]]);
      var brim = 'M282,330C320,300 440,308 512,310C584,308 704,300 742,330C724,362 640,354 600,350C560,366 464,366 424,350C384,354 300,362 282,330Z';
      return g(brimShadow() + fill(crown, '#3a3d44') + fill(poly([[590, 166], [650, 230], [656, 310], [610, 310]]), '#24262b') + rim(ctx, crown, 'fdr', 30, 13, 580, .8) + line(crown, 11) + line('M480,186Q512,214 544,186', 6) +
        fill('M370,278H654V312H370Z', '#7b2f2f') + line('M370,278H654M370,312H654', 6) + shape(brim, '#2e3136', 11), fit(ctx));
    } } },
    { id: 'beanie', label: 'Rust beanie', tier: 'common', parts: { headwear: function (ctx) {
      var dome = smooth(mirror([[512, 150], [604, 160], [668, 214], [690, 290], [688, 330], [512, 330]]));
      var ribs = '';
      for (var x = 346; x <= 680; x += 24) ribs += 'M' + x + ',296V352';
      return g(fill(dome, '#b9582c') + fill(poly([[600, 160], [690, 260], [690, 320], [640, 300]]), '#863d1c') + rim(ctx, dome, 'bnr', 30, 13, 590, .8) + line(dome, 11) +
        shape('M330,292C420,276 604,276 694,292L700,350C604,338 420,338 324,350Z', '#a84d25', 10) + line(ribs, 4, '#7a3618'), fit(ctx));
    } } },
    { id: 'bandana-navy', label: 'Navy bandana', tier: 'uncommon', parts: { headwear: bandana('#26385f') } },
    { id: 'bandana-crimson', label: 'Crimson bandana', tier: 'uncommon', parts: { headwear: bandana('#9e2431') } },
    { id: 'hood-up', label: 'Hood up', tier: 'uncommon', requires: { clothing: ['hoodie', 'racing-jacket'] }, forces: { earrings: 'none' }, parts: {
      headBack: function (ctx) {
        var hd = ctx.hood;
        return g(shape(smooth(mirror([[512, 120], [650, 138], [742, 246], [772, 420], [770, 640], [724, 790], [512, 800]])), hd.base, 12), fit(ctx));
      },
      headwear: function (ctx) {
        var hd = ctx.hood;
        var outer = smooth(mirror([[512, 124], [646, 140], [738, 248], [768, 420], [764, 640], [720, 794], [512, 804]]));
        var inner = smooth(mirror([[512, 176], [616, 192], [680, 266], [704, 400], [694, 560], [640, 680], [512, 730]]));
        return g(shape(outer + inner, hd.base, 12, 'fill-rule="evenodd"') +
          fill(poly([[650, 150], [770, 420], [760, 660], [700, 560], [704, 400], [680, 266]]), hd.shade) +
          rim(ctx, outer, 'hdr', 34, 15, 600, .8) + line(inner, 16, hd.inner, 'opacity=".9"') + line(inner, 8), fit(ctx));
      } } }
  ];

  // ---------- political signals (pinned to the garment) ----------
  function at(ctx, body) {
    var p = ctx.clothing.pin;
    return '<g transform="translate(' + p[0] + ' ' + p[1] + ')">' + body + '</g>';
  }
  var SIGNALS = [
    { id: 'none', label: 'None', tier: 'common', parts: {} },
    { id: 'vote-pin', label: 'Vote pin', tier: 'common', parts: { signal: function (ctx) {
      return at(ctx, '<circle r="40" fill="#f1ead8" stroke="' + INK + '" stroke-width="7"/><circle r="32" fill="none" stroke="#b52a2a" stroke-width="6"/>' + text(0, 10, 25, '#203461', 'VOTE'));
    } } },
    { id: 'flag-pin', label: 'Flag pin', tier: 'common', parts: { signal: function (ctx) {
      var stripes = '';
      for (var i = 0; i < 4; i++) stripes += '<rect x="-30" y="' + (-20 + i * 12) + '" width="60" height="6" fill="#b52a2a"/>';
      return at(ctx, '<rect x="-30" y="-20" width="60" height="42" fill="#f1ead8"/>' + stripes + '<rect x="-30" y="-20" width="26" height="22" fill="#203461"/><rect x="-30" y="-20" width="60" height="42" fill="none" stroke="' + INK + '" stroke-width="6"/>');
    } } },
    { id: 'campaign-button', label: 'Campaign button', tier: 'uncommon', parts: { signal: function (ctx) {
      return at(ctx, '<circle r="44" fill="#203461" stroke="' + INK + '" stroke-width="7"/>' + fill('M0,-30L8,-8L30,-8L12,6L18,28L0,14L-18,28L-12,6L-30,-8L-8,-8Z', '#f1ead8'));
    } } },
    { id: 'union-pin', label: 'Union pin', tier: 'uncommon', parts: { signal: function (ctx) {
      var teeth = '';
      for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; teeth += '<rect x="-8" y="-46" width="16" height="16" fill="#b8b4aa" stroke="' + INK + '" stroke-width="4" transform="rotate(' + (a * 180 / Math.PI) + ')"/>'; }
      return at(ctx, teeth + '<circle r="34" fill="#b8b4aa" stroke="' + INK + '" stroke-width="6"/><circle r="14" fill="#2a2a2a"/>' + line('M-22,22L22,-22', 8, '#203461'));
    } } },
    { id: 'raised-fist', label: 'Raised fist button', tier: 'rare', parts: { signal: function (ctx) {
      return at(ctx, '<circle r="44" fill="#e8b830" stroke="' + INK + '" stroke-width="7"/>' +
        fill('M-14,30V2C-18,-2 -18,-14 -10,-18L-10,-24C-10,-30 -2,-30 -2,-24L-2,-28C-2,-34 6,-34 6,-28L6,-26C6,-32 14,-32 14,-26L14,-20C20,-20 20,-12 16,-8L14,2V30Z', INK));
    } } }
  ];

  // ---------- registry ----------
  var TIERS = { common: { label: 'Common', weight: 50 }, uncommon: { label: 'Uncommon', weight: 30 }, rare: { label: 'Rare', weight: 12 }, epic: { label: 'Epic', weight: 6 }, legendary: { label: 'Legendary', weight: 2 } };

  // Generation order: a trait may force only categories after it in this list, and may
  // require only categories before it. noneWeight is the draw weight of "none" in an
  // optional category, so most characters stay ordinary (docs/art.md, docs/game.md).
  var CATEGORIES = [
    { id: 'background', label: 'Scene', traits: BACKGROUNDS.map(function (b) { return { id: b.id, label: b.label, tier: b.tier, parts: { background: function (ctx) { return b.draw(ctx) + halftone(ctx, '#0d0a12'); } } }; }) },
    { id: 'skin', label: 'Skin', traits: SKIN_TONES },
    { id: 'head', label: 'Face shape', traits: HEAD_TRAITS },
    { id: 'age', label: 'Age', traits: AGES },
    { id: 'eyes', label: 'Eyes', traits: EYES },
    { id: 'brows', label: 'Brows', traits: BROWS },
    { id: 'nose', label: 'Nose', traits: NOSES },
    { id: 'mouth', label: 'Mouth', traits: MOUTHS },
    { id: 'clothing', label: 'Clothing', traits: CLOTHING },
    { id: 'mask', label: 'Mask', optional: true, noneWeight: 450, traits: MASKS },
    { id: 'headwear', label: 'Headwear', optional: true, noneWeight: 300, traits: HEADWEAR },
    { id: 'hair', label: 'Hair', traits: HAIR_STYLES },
    { id: 'hairColor', label: 'Hair color', traits: HAIR_COLORS },
    { id: 'expression', label: 'Expression', traits: EXPRESSIONS },
    { id: 'facialHair', label: 'Facial hair', optional: true, noneWeight: 90, traits: FACIAL_HAIR },
    { id: 'jewelry', label: 'Neck', optional: true, noneWeight: 160, traits: JEWELRY },
    { id: 'earrings', label: 'Earrings', optional: true, noneWeight: 150, traits: EARRINGS },
    { id: 'eyewear', label: 'Eyewear', optional: true, noneWeight: 220, traits: EYEWEAR },
    { id: 'signal', label: 'Pin', optional: true, noneWeight: 120, traits: SIGNALS }
  ];

  // Hair is drawn by its own rule: under a hat only the "hat" part shows.
  var HAT_COVERS_HAIR = { 'red-cap': 1, 'union-cap': 1, 'black-cap': 1, 'cowboy-hat': 1, fedora: 1, beanie: 1, 'bandana-navy': 1, 'bandana-crimson': 1 };
  // The hood hides hair behind the head; what shows at the temples is the hat part.
  var HIDES_HAIR_BACK = { 'hood-up': 1 };

  var api = {
    version: 2,
    CANVAS: CANVAS, EYE_Y: EYE_Y, INK: INK,
    SLOTS: SLOTS, CATEGORIES: CATEGORIES, TIERS: TIERS,
    SKIN: SKIN, HAIR: HAIR, HEADS: HEADS, EYE_TYPES: EYE_TYPES, BROW_TYPES: BROW_TYPES, NOSE_TYPES: NOSE_TYPES, MOUTH_TYPES: MOUTH_TYPES, EXPRESSIONS: EXPR,
    HAT_COVERS_HAIR: HAT_COVERS_HAIR, RIM: RIM, BG_LIGHT: BG_LIGHT, HIDES_HAIR_BACK: HIDES_HAIR_BACK,
    helpers: { smooth: smooth, mirror: mirror, poly: poly, line: line, fill: fill, shape: shape, g: g }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.DR = root.DR || {}; root.DR.kit = api; }
})(typeof self !== 'undefined' ? self : this);
