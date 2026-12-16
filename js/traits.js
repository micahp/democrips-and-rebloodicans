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
  var SKIN = {
    porcelain: { label: 'Porcelain', base: '#f0c8a2', shade: '#cb9572', light: '#fbe2c8' },
    peach: { label: 'Peach', base: '#e2a676', shade: '#b4724c', light: '#f3c79e' },
    olive: { label: 'Olive', base: '#c68e5f', shade: '#94603b', light: '#dcae7f' },
    bronze: { label: 'Bronze', base: '#a56b43', shade: '#74472a', light: '#c38b5d' },
    umber: { label: 'Umber', base: '#7b4a2e', shade: '#52301c', light: '#97643f' },
    ebony: { label: 'Ebony', base: '#5a3521', shade: '#3a2113', light: '#77492e' }
  };
  var HAIR = {
    black: { label: 'Black', base: '#2a211c', shade: '#120d0a', light: '#4a3b31' },
    brown: { label: 'Brown', base: '#563521', shade: '#331e12', light: '#7a5034' },
    auburn: { label: 'Auburn', base: '#86401f', shade: '#57240f', light: '#ad5b31' },
    blond: { label: 'Blond', base: '#cfa45c', shade: '#97713a', light: '#e8c985' },
    gray: { label: 'Gray', base: '#9b958d', shade: '#68635c', light: '#c6c0b6' },
    white: { label: 'White', base: '#dcd5c8', shade: '#a59d90', light: '#f4efe5' }
  };

  // ---------- head geometry ----------
  // Right half outlines, top centre to chin. hw = half width at the temples.
  var HEADS = {
    square: { top: 205, hw: 156, ear: 668, chin: 658, pts: [[512, 205], [590, 214], [646, 258], [668, 336], [668, 432], [661, 500], [644, 562], [610, 612], [562, 646], [512, 658]] },
    oval: { top: 200, hw: 156, ear: 666, chin: 664, pts: [[512, 200], [590, 210], [648, 258], [670, 338], [666, 432], [652, 508], [624, 578], [578, 632], [512, 664]] },
    round: { top: 210, hw: 166, ear: 676, chin: 650, pts: [[512, 210], [600, 220], [660, 272], [680, 356], [676, 446], [656, 526], [614, 596], [562, 636], [512, 650]] },
    long: { top: 190, hw: 146, ear: 656, chin: 684, pts: [[512, 190], [584, 198], [638, 246], [658, 326], [656, 432], [648, 520], [628, 600], [586, 656], [512, 684]] }
  };
  function headPath(h) { return smooth(mirror(h.pts)); }
  // Transform that fits hair and headwear drawn for the square head onto any head.
  function fit(ctx) {
    var h = ctx.head;
    var sx = h.hw / 156, dy = h.top - 205;
    return 'transform="translate(512 ' + dy + ') scale(' + n(sx * 1000) / 1000 + ' 1) translate(-512 0)"';
  }

  // ---------- slots, back to front ----------
  var SLOTS = ['background', 'headBack', 'hairBack', 'neck', 'clothing', 'head', 'face', 'facialHair', 'mask', 'collar', 'jewelry', 'earrings', 'hairFront', 'eyewear', 'headwear', 'signal'];

  // ---------- backgrounds ----------
  function bgFlat(c) { return '<rect width="1024" height="1024" fill="' + c + '"/>'; }
  var BACKGROUNDS = [
    { id: 'water-tower', label: 'Water tower', tier: 'common', draw: function () {
      var dark = '#2d5a57';
      return bgFlat('#4f8f8a') +
        fill(poly([[0, 1024], [0, 860], [60, 846], [120, 862], [180, 840], [240, 858], [300, 850], [300, 1024]]), dark) +
        fill(poly([[724, 1024], [724, 860], [800, 838], [880, 852], [960, 834], [1024, 846], [1024, 1024]]), dark) +
        g(fill(smooth([[800, 560], [836, 520], [890, 508], [944, 520], [980, 560], [980, 640], [800, 640]]), dark) +
          fill(poly([[816, 640], [964, 640], [956, 664], [824, 664]]), dark) +
          line('M832,664L806,880M948,664L974,880M890,664L890,880M818,760L962,760M810,840L970,840', 12, dark) +
          line('M820,680L960,830M960,680L820,830', 6, dark) +
          fill(poly([[884, 470], [896, 470], [904, 508], [876, 508]]), dark));
    } },
    { id: 'port-cranes', label: 'Port cranes', tier: 'common', draw: function () {
      var dark = '#6e3b2c';
      return bgFlat('#d7834f') + fill('M0,0H1024V300H0Z', '#e09a62') +
        fill(poly([[0, 1024], [0, 880], [1024, 880], [1024, 1024]]), '#7c4535') +
        line('M60,880L60,520M130,880L130,520M60,520L330,520M30,520L60,470L130,470L130,520M95,520L300,600M60,700L130,700', 16, dark) +
        line('M60,600L130,700M130,600L60,700M60,780L130,880M130,780L60,880', 6, dark) +
        line('M900,880L900,560M960,880L960,560M720,560L1024,560M900,560L930,500L960,560M960,640L760,560', 16, dark) +
        line('M900,640L960,760M960,640L900,760', 6, dark) +
        fill(poly([[0, 880], [280, 880], [280, 840], [200, 840], [200, 812], [110, 812], [110, 840], [0, 840]]), dark) +
        fill(poly([[1024, 880], [790, 880], [790, 846], [870, 846], [870, 820], [1024, 820]]), dark);
    } },
    { id: 'courthouse', label: 'Courthouse', tier: 'uncommon', draw: function () {
      var dark = '#8ea4b6', darker = '#6f879b';
      var cols = '';
      [40, 110, 180, 250, 774, 844, 914, 984].forEach(function (x) { cols += fill('M' + (x - 18) + ',640H' + (x + 18) + 'V900H' + (x - 18) + 'Z', darker); });
      return bgFlat('#b8c9d6') +
        fill(poly([[-40, 640], [512, 470], [1064, 640]]), dark) + fill('M0,620H1024V650H0Z', darker) +
        cols + fill('M0,900H1024V1024H0Z', darker) + fill('M0,880H1024V910H0Z', dark);
    } },
    { id: 'capitol-dome', label: 'Capitol dome', tier: 'uncommon', draw: function () {
      var dark = '#2f4c74';
      return bgFlat('#46699a') +
        fill(smooth([[60, 700], [80, 560], [150, 490], [230, 470], [310, 490], [380, 560], [400, 700]]), dark) +
        fill('M50,700H410V1024H50Z', dark) + fill('M220,470H240V400H220Z', dark) + fill(smooth([[230, 360], [246, 384], [230, 402], [214, 384]]), dark) +
        line('M100,720V1000M160,720V1000M220,720V1000M280,720V1000M340,720V1000', 10, '#3b5d8a') +
        fill('M0,960H1024V1024H0Z', '#253d5e');
    } },
    { id: 'the-block', label: 'The block', tier: 'common', draw: function () {
      var mortar = '';
      for (var y = 0; y < 1024; y += 56) {
        mortar += 'M0,' + y + 'H1024';
        for (var x = (y / 56) % 2 ? 0 : 60; x < 1024; x += 120) mortar += 'M' + x + ',' + y + 'V' + (y + 56);
      }
      return bgFlat('#9c4a37') + line(mortar, 5, '#7f3829', 'opacity=".8"') +
        fill('M0,0H1024V180H0Z', '#7f3829', 'opacity=".35"');
    } },
    { id: 'ranch', label: 'Ranch', tier: 'uncommon', draw: function (ctx) {
      var dark = '#5c3a24';
      var grad = '<linearGradient id="' + ctx.uid + '-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d98f4a"/><stop offset="1" stop-color="#eac07a"/></linearGradient>';
      return '<defs>' + grad + '</defs><rect width="1024" height="1024" fill="url(#' + ctx.uid + '-sky)"/>' +
        fill(poly([[0, 1024], [0, 900], [1024, 880], [1024, 1024]]), '#8b5a32') +
        line('M0,930L1024,910M0,980L1024,960', 8, dark) + line('M60,880V1010M260,876V1010M760,870V1000M960,866V1000', 10, dark) +
        line('M880,880L900,520M940,880L920,520M890,720L930,720M884,800L936,800', 10, dark) +
        g(line('M910,520L850,450M910,520L980,470M910,520L960,600M910,520L860,590', 14, dark) + '<circle cx="910" cy="520" r="18" fill="' + dark + '"/>');
    } },
    { id: 'gulf-palms', label: 'Gulf palms', tier: 'rare', draw: function (ctx) {
      var dark = '#3b2442';
      var grad = '<linearGradient id="' + ctx.uid + '-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b4a8f"/><stop offset=".7" stop-color="#d4708a"/><stop offset="1" stop-color="#e9a06b"/></linearGradient>';
      function palm(x, y, h, s) {
        var top = [x + s * 30, y - h];
        var fr = '';
        [[-140, 30], [-100, -40], [-20, -70], [70, -50], [140, 10], [120, 60]].forEach(function (f) {
          fr += fill(smooth([top, [top[0] + f[0] * .55, top[1] + f[1] * .55 - 26], [top[0] + f[0], top[1] + f[1]], [top[0] + f[0] * .5, top[1] + f[1] * .5 + 6]], true), dark);
        });
        return line('M' + x + ',' + y + 'Q' + (x + s * 10) + ',' + (y - h / 2) + ' ' + top[0] + ',' + top[1], 22, dark) + fr;
      }
      return '<defs>' + grad + '</defs><rect width="1024" height="1024" fill="url(#' + ctx.uid + '-dusk)"/>' +
        palm(110, 1024, 520, 1) + palm(930, 1024, 600, -1) + fill('M0,960H1024V1024H0Z', dark);
    } },
    { id: 'broadcast', label: 'Broadcast streaks', tier: 'epic', draw: function () {
      return bgFlat('#284a92') +
        fill('M-60,170C200,90 420,210 700,120C860,70 980,110 1100,60L1100,190C900,240 700,190 470,280C260,360 80,280 -60,330Z', '#9fbfe6') +
        fill('M-60,420C180,360 360,470 620,400C820,350 960,420 1100,380L1100,470C900,520 760,460 560,520C330,590 120,500 -60,560Z', '#e9efe9', 'opacity=".85"') +
        fill('M560,1100C700,900 820,760 1100,640L1100,1100Z', '#b72c3f') +
        fill('M700,1100C820,980 900,880 1100,820L1100,1100Z', '#8c1f30') +
        line('M512,0V1024M0,512H1024', 6, INK, 'opacity=".55"');
    } },
    { id: 'flat-sand', label: 'Flat sand', tier: 'common', draw: function () { return bgFlat('#d7c39a'); } },
    { id: 'flat-slate', label: 'Flat slate', tier: 'common', draw: function () { return bgFlat('#5f6b73'); } }
  ];

  // ---------- head, neck and ears ----------
  function drawNeck(ctx) {
    var s = ctx.skin;
    var d = poly([[446, 590], [578, 590], [594, 790], [430, 790]]);
    var c = clip(ctx, 'neck', d);
    return '<defs>' + c.def + '</defs>' + fill(d, s.base) +
      g(fill(poly([[540, 590], [600, 590], [600, 800], [556, 800], [548, 700]]), s.shade) +
        fill(smooth([[430, 600], [512, 690], [600, 600], [600, 560], [430, 560]]), s.shade), 'clip-path="' + c.url + '"') +
      line('M446,600L432,760M578,600L592,760', 9);
  }
  function drawEar(cx, side, s) {
    // side = 1 for viewer-right ear
    var p = [[cx - side * 6, 392], [cx + side * 26, 382], [cx + side * 42, 410], [cx + side * 38, 456], [cx + side * 24, 500], [cx - side * 8, 508]];
    var d = smooth(p, false) + 'Z';
    return shape(d, side > 0 ? s.shade : s.base, 9) +
      line('M' + (cx + side * 8) + ',408Q' + (cx + side * 30) + ',414 ' + (cx + side * 24) + ',452Q' + (cx + side * 16) + ',470 ' + (cx + side * 8) + ',482', 5);
  }
  function drawHead(ctx) {
    var s = ctx.skin, h = ctx.head, d = headPath(h);
    var c = clip(ctx, 'head', d);
    var ears = drawEar(h.ear - 6, 1, s) + drawEar(1024 - h.ear + 6, -1, s);
    var shade = g(
      fill(poly([[586, 180], [720, 300], [720, 720], [540, 720], [552, 652], [598, 586], [622, 500], [610, 452], [626, 404], [606, 330]]), s.shade) +
      fill(poly([[400, 380], [500, 372], [470, 398], [410, 404]]), s.shade) +
      fill(poly([[530, 376], [628, 384], [612, 404], [548, 398]]), s.shade) +
      fill(poly([[404, 250], [470, 222], [500, 236], [448, 300], [396, 330]]), s.light) +
      fill(poly([[396, 470], [430, 462], [418, 520], [392, 512]]), s.light) +
      fill(poly([[478, 600], [546, 600], [534, 622], [490, 622]]), s.shade) +
      fill(poly([[492, 640], [532, 640], [526, 652], [498, 652]]), s.shade),
      'clip-path="' + c.url + '"');
    var nose = fill(poly([[520, 438], [534, 496], [548, 526], [526, 540], [512, 520]]), s.shade) +
      line('M532,470L548,522', 5) +
      line('M482,524C486,542 502,546 512,538C522,546 538,542 542,524', 6) +
      fill(poly([[486, 548], [538, 548], [528, 562], [496, 562]]), s.shade);
    // variable contour: heavier ink on the shadow side
    var heavy = line(smooth(h.pts.slice(2), false), 18);
    return '<defs>' + c.def + '</defs>' + ears + fill(d, s.base) + shade + nose + line(d, 11) + heavy;
  }
  var HEAD_TRAITS = Object.keys(HEADS).map(function (id) {
    return { id: id, label: { square: 'Square jaw', oval: 'Oval', round: 'Round', long: 'Long' }[id], tier: id === 'long' ? 'uncommon' : 'common', shape: HEADS[id],
      parts: { neck: drawNeck, head: drawHead } };
  });

  // ---------- age lines ----------
  var AGES = [
    { id: 'young', label: 'Young', tier: 'common', parts: {} },
    { id: 'seasoned', label: 'Seasoned', tier: 'common', parts: { face: function (ctx) {
      return line('M486,548Q458,566 462,602M538,548Q566,566 562,602', 5, ctx.skin.shade) + line('M492,552Q470,568 472,594', 3.5, INK, 'opacity=".7"');
    } } },
    { id: 'weathered', label: 'Weathered', tier: 'uncommon', parts: { face: function (ctx) {
      var sh = ctx.skin.shade;
      return line('M432,318Q512,300 592,318M446,342Q512,328 578,342', 5, sh) +
        line('M444,320Q512,304 580,320', 3.5, INK, 'opacity=".75"') +
        line('M394,422L376,412M396,438L374,436M630,422L648,412M628,438L650,436', 4, INK, 'opacity=".8"') +
        line('M422,462Q452,478 484,462M540,462Q572,478 602,462', 4, sh) +
        line('M484,546Q450,568 456,612M540,546Q574,568 568,612', 6, sh) +
        line('M488,550Q462,570 466,604M536,550Q562,570 558,604', 4, INK, 'opacity=".75"');
    } } }
  ];

  // ---------- expressions ----------
  function eye(ctx, cx, side, lid, low) {
    var cy = EYE_Y, s = ctx.skin;
    var white = 'M' + (cx - 34) + ',' + cy + 'C' + (cx - 18) + ',' + (cy - 17) + ' ' + (cx + 18) + ',' + (cy - 17) + ' ' + (cx + 34) + ',' + (cy - 1) + 'C' + (cx + 16) + ',' + (cy + 12) + ' ' + (cx - 16) + ',' + (cy + 12) + ' ' + (cx - 34) + ',' + cy + 'Z';
    var c = clip(ctx, 'eye' + side, white);
    var ly = cy - 15 + lid * 22, ctl = 2 * ly - cy;
    var lowY = cy + 12 - (low || 0) * 10;
    var ix = cx - side * 3;
    return '<defs>' + c.def + '</defs>' + fill(white, PAPER) +
      g('<circle cx="' + ix + '" cy="' + (cy + 1) + '" r="12" fill="#3b2a1d"/><circle cx="' + ix + '" cy="' + (cy + 1) + '" r="5.5" fill="' + INK + '"/>' +
        '<circle cx="' + (ix + 4) + '" cy="' + (cy - 4) + '" r="2.6" fill="#fff"/>' +
        fill('M' + (cx - 40) + ',' + (cy - 26) + 'H' + (cx + 40) + 'V' + (cy - 1) + 'H' + (cx + 35) + 'Q' + cx + ',' + ctl + ' ' + (cx - 35) + ',' + (cy + 1) + 'H' + (cx - 40) + 'Z', s.shade) +
        (low ? fill('M' + (cx - 40) + ',' + (cy + 20) + 'V' + (cy + 4) + 'Q' + cx + ',' + (2 * lowY - cy - 4) + ' ' + (cx + 40) + ',' + (cy + 2) + 'V' + (cy + 20) + 'Z', s.base) : ''),
        'clip-path="' + c.url + '"') +
      line('M' + (cx - 35) + ',' + (cy + 1) + 'Q' + cx + ',' + ctl + ' ' + (cx + 35) + ',' + (cy - 1), 7) +
      line('M' + (cx - 28) + ',' + (cy + 7) + 'Q' + cx + ',' + (lowY + 4) + ' ' + (cx + 28) + ',' + (cy + 5), 3, INK, 'opacity=".8"') +
      line('M' + (cx - 30) + ',' + (cy - 22) + 'Q' + cx + ',' + (cy - 34) + ' ' + (cx + 32) + ',' + (cy - 20), 3.5, INK, 'opacity=".7"');
  }
  function brow(ctx, cx, side, inner, outer) {
    // side -1 = viewer-left eye (inner end at larger x)
    var ix = cx - side * 34, ox = cx + side * 44, y = 392;
    var iy = y + inner, oy = y + outer;
    var mxp = (ix + ox) / 2, my = (iy + oy) / 2 - 7;
    var d = poly([[ix, iy - 9], [mxp, my - 8], [ox, oy - 4], [ox + side * 2, oy + 4], [mxp, my + 7], [ix, iy + 10]]);
    return shape(d, ctx.hair ? ctx.hair.shade : INK, 3);
  }
  var MOUTHS = {
    flat: function (s) { return line('M466,590C490,584 534,584 558,590', 6) + line('M484,604Q512,614 540,604', 5, s.shade); },
    smirk: function (s) { return line('M466,594C492,590 532,586 560,572', 6) + line('M562,566L570,584', 4) + line('M486,606Q514,614 540,604', 5, s.shade); },
    frown: function (s) { return line('M466,600C490,586 534,586 558,600', 6) + line('M486,610Q512,616 538,610', 5, s.shade); },
    tight: function (s) { return line('M472,592L552,592', 7) + line('M466,584L470,600M554,584L558,600', 4) + line('M488,606L536,606', 5, s.shade); },
    grin: function () {
      return shape('M456,578C490,592 534,592 568,578C556,622 468,622 456,578Z', '#3a1410', 6) +
        fill('M464,584C494,594 530,594 560,584L556,596C528,604 496,604 468,596Z', PAPER) +
        line('M444,566Q452,580 458,578M580,566Q572,580 566,578', 5);
    }
  };
  function expression(cfg) {
    return function (ctx) {
      var s = ctx.skin;
      return eye(ctx, 452, -1, cfg.lid, cfg.low) + eye(ctx, 572, 1, cfg.lid, cfg.low) +
        brow(ctx, 452, -1, cfg.bi, cfg.bo + (cfg.raiseL || 0)) + brow(ctx, 572, 1, cfg.bi, cfg.bo + (cfg.raiseR || 0)) +
        (cfg.bags ? line('M424,458Q452,472 482,458M542,458Q572,472 600,458', 4, s.shade) : '') +
        MOUTHS[cfg.mouth](s);
    };
  }
  var EXPRESSIONS = [
    { id: 'steady', label: 'Steady', tier: 'common', cfg: { lid: .35, bi: 2, bo: 0, mouth: 'flat' } },
    { id: 'stern', label: 'Stern', tier: 'common', cfg: { lid: .42, bi: 10, bo: -4, mouth: 'tight' } },
    { id: 'smug', label: 'Smug', tier: 'uncommon', cfg: { lid: .5, bi: 2, bo: 0, raiseL: -14, mouth: 'smirk' } },
    { id: 'tired', label: 'Tired', tier: 'uncommon', cfg: { lid: .58, bi: -6, bo: 6, mouth: 'frown', bags: true } },
    { id: 'intense', label: 'Intense', tier: 'rare', cfg: { lid: .22, low: .5, bi: 16, bo: -8, mouth: 'tight' } },
    { id: 'grin', label: 'Grin', tier: 'rare', cfg: { lid: .25, low: .4, bi: -6, bo: -8, mouth: 'grin' } }
  ].map(function (e) { return { id: e.id, label: e.label, tier: e.tier, parts: { face: expression(e.cfg) } }; });

  // ---------- facial hair ----------
  function beardPath(ctx) {
    // Follows the chosen jaw so the beard fits every head.
    var h = ctx.head.pts;
    var right = h.filter(function (p) { return p[1] >= 470; }).map(function (p) {
      var k = (p[1] - 470) / 250;
      return [512 + (p[0] - 512) * 1.04, p[1] + 10 + k * 24];
    });
    var hx = 512 + (h[4][0] - 512) * 1.04;
    return mirror([[512, 560], [560, 556], [604, 526], [hx, 468]].concat(right));
  }
  function stache(ctx, w) {
    var c = ctx.hair;
    var d = poly([[512, 552], [544, 548], [566, 562], [570 + w, 600 + w], [556, 604], [546, 584], [512, 576], [478, 584], [468, 604], [454 - w, 600 + w], [458, 562], [480, 548]]);
    return shape(d, c.base, 6) + line('M490,560L484,578M512,558V574M534,560L540,578', 3.5, c.shade);
  }
  var FACIAL_HAIR = [
    { id: 'none', label: 'Clean shaven', tier: 'common', parts: {} },
    { id: 'stubble', label: 'Stubble', tier: 'common', parts: { facialHair: function (ctx) {
      var h = ctx.head, c = clip(ctx, 'stub', headPath(h)), dots = '';
      var r = ctx.detailRng();
      for (var i = 0; i < 260; i++) {
        var x = 380 + r() * 264, y = 500 + r() * 180;
        if (y < 572 && Math.abs(x - 512) < 70) continue;
        if (y > 572 && y < 616 && Math.abs(x - 512) < 52) continue;
        dots += 'M' + n(x) + ',' + n(y) + 'l2,4';
      }
      return '<defs>' + c.def + '</defs>' + g(line(dots, 3, ctx.hair.shade, 'opacity=".8"'), 'clip-path="' + c.url + '"');
    } } },
    { id: 'mustache', label: 'Mustache', tier: 'common', parts: { facialHair: function (ctx) { return stache(ctx, 14); } } },
    { id: 'goatee', label: 'Goatee', tier: 'uncommon', parts: { facialHair: function (ctx) {
      var c = ctx.hair;
      return stache(ctx, 0) + shape(smooth([[512, 612], [540, 616], [552, 640], [540, 676], [512, 690], [484, 676], [472, 640], [484, 616]]), c.base, 6) +
        line('M500,632L496,664M524,632L528,664', 3.5, c.shade);
    } } },
    { id: 'full-beard', label: 'Full beard', tier: 'uncommon', parts: { facialHair: function (ctx) {
      var c = ctx.hair, outline = smooth(beardPath(ctx));
      var mouth = 'M466,592C490,580 534,580 558,592C548,614 476,614 466,592Z';
      return shape(outline + mouth, c.base, 9, 'fill-rule="evenodd"') + stache(ctx, 4) +
        line('M440,560L452,600M584,560L572,600M470,640L480,676M554,640L544,676M512,630V680', 4, c.shade) +
        line('M466,592C490,584 534,584 558,592', 6);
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
      return g(fill(poly([[440, 240], [500, 222], [470, 262]]), '#fff', 'opacity=".35"'), fit(ctx));
    } } },
    { id: 'buzz', label: 'Buzz cut', tier: 'common', parts: { hairFront: function (ctx) {
      var c = ctx.hair, ticks = '';
      for (var x = 400; x <= 624; x += 22) ticks += 'M' + x + ',' + (250 + Math.abs(x - 512) * 0.08) + 'l5,10';
      return g(shape(smooth(mirror([[512, 192], [590, 200], [648, 248], [672, 318], [676, 386], [662, 394], [650, 330], [612, 298], [560, 288], [512, 294]])), c.base, 9) +
        line(ticks, 4, c.light, 'opacity=".7"') + fill(poly([[560, 210], [650, 260], [660, 320], [610, 290]]), c.shade), fit(ctx));
    }, hat: sideburns } },
    { id: 'slick-back', label: 'Slick back', tier: 'common', parts: { hairFront: function (ctx) {
      var c = ctx.hair;
      return g(shape(smooth(mirror([[512, 164], [602, 172], [664, 222], [686, 300], [682, 384], [664, 394], [652, 326], [626, 286], [580, 272], [540, 280], [512, 298]])), c.base, 10) +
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
        return g(shape(smooth(mirror([[512, 190], [592, 198], [650, 246], [672, 318], [676, 388], [662, 394], [650, 330], [612, 300], [560, 290], [512, 294]])), c.base, 9) + rows, fit(ctx));
      }, hat: function (ctx) { return sideburns(ctx); } } },
    { id: 'long', label: 'Long hair', tier: 'common', parts: {
      hairBack: function (ctx) {
        var c = ctx.hair;
        return g(shape(smooth(mirror([[512, 172], [624, 188], [694, 262], [716, 380], [718, 520], [736, 690], [714, 790], [640, 784], [512, 760]])), c.base, 11) +
          fill(poly([[640, 470], [716, 470], [736, 690], [714, 790], [660, 780]]), c.shade) +
          line('M700,420Q716,600 704,770M340,420Q320,600 336,770M680,500Q690,640 670,780M362,500Q350,640 370,780', 4, c.shade), fit(ctx));
      },
      hairFront: function (ctx) {
        var c = ctx.hair;
        var right = smooth([[516, 204], [612, 214], [670, 282], [690, 400], [694, 560], [678, 610], [650, 560], [648, 420], [624, 320], [570, 270], [516, 250]]);
        var left = smooth(mx([[516, 204], [612, 214], [670, 282], [690, 400], [694, 560], [678, 610], [650, 560], [648, 420], [624, 320], [570, 270], [516, 250]]));
        return g(shape(right, c.base, 9) + shape(left, c.base, 9) +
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
        var cap = shape(smooth(mirror([[512, 176], [600, 186], [660, 238], [684, 320], [684, 400], [662, 404], [646, 330], [600, 292], [512, 296]])), c.base, 9);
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
        return g(shape(smooth(mirror([[512, 186], [596, 194], [654, 244], [676, 322], [678, 400], [662, 406], [648, 330], [606, 290], [540, 276], [512, 282]])), c.base, 9) +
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
      return g(shape(smooth(p), c.base, 10) + curls, fit(ctx));
    }, hat: function (ctx) { return sideburns(ctx, 14); } } },
    { id: 'afro', label: 'Afro', tier: 'rare', parts: {
      hairBack: function (ctx) {
        var c = ctx.hair, p = [];
        for (var k = 0; k < 28; k++) {
          var a = (k / 28) * Math.PI * 2, r = (k % 2 ? 246 : 262);
          p.push([512 + Math.cos(a) * r * 1.02, 330 + Math.sin(a) * r * 0.84]);
        }
        return g(shape(smooth(p), c.base, 12) + fill(poly([[650, 160], [760, 300], [770, 420], [690, 500], [690, 300]]), c.shade), fit(ctx));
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
  function torso(ctx, base, shade, extra, pattern) {
    var c = clip(ctx, 'torso', TORSO);
    return '<defs>' + c.def + '</defs>' + fill(TORSO, base) +
      g((pattern || '') + fill(poly([[700, 776], [1044, 900], [1044, 1040], [770, 1040], [742, 940], [716, 860]]), shade) +
        line('M196,1040C214,950 244,900 290,872', 8, shade) + line('M828,1040C810,950 780,900 734,872', 6, INK, 'opacity=".5"') + (extra || ''), 'clip-path="' + c.url + '"') + line(TORSO, 12);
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
          line('M512,790V1040', 7) + line('M512,800V1040', 3, '#c9c3b5');
      },
      collar: function (ctx) {
        var hood = ctx.traits.headwear === 'hood-up' ? '' : shape('M356,780C340,690 430,668 512,682C594,668 684,690 668,780C640,818 384,818 356,780Z', '#232125', 10) +
          fill('M404,764C420,716 470,708 512,716C554,708 604,716 620,764C584,784 440,784 404,764Z', '#e56b25') +
          fill(poly([[420, 762], [450, 722], [470, 770], [500, 718], [524, 776], [560, 722], [576, 770], [604, 730], [606, 766]]), '#f3b632') + line('M404,764C420,716 470,708 512,716C554,708 604,716 620,764', 6);
        return hood + shape('M430,740L594,740L606,804L512,814L418,804Z', '#232125', 8);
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
    var p = h.pts.map(function (q) { return [512 + (q[0] - 512) * 1.06, q[1] - (q[1] < 420 ? 12 : 0) + (q[1] > 560 ? 8 : 0)]; });
    p[p.length - 1] = [512, h.chin + 12];
    var head = mirror(p);
    return smooth(head);
  }
  var MASKS = [
    { id: 'none', label: 'No mask', tier: 'common', parts: {} },
    { id: 'ski-mask', label: 'Ski mask', tier: 'epic', forces: { hair: 'none', facialHair: 'none', earrings: 'none' }, parts: { mask: function (ctx) {
      var base = '#1f2232', shade = '#11131d', light = '#33384f';
      var d = maskShape(ctx), c = clip(ctx, 'ski', d);
      var neck = 'M436,600L588,600L604,800L420,800Z';
      return '<defs>' + c.def + '</defs>' + shape(neck, base, 9) +
        shape(d, base, 12) + g(
          fill(poly([[590, 170], [720, 300], [720, 720], [544, 720], [560, 640], [604, 560], [626, 440], [610, 330]]), shade) +
          fill(poly([[420, 240], [480, 214], [450, 290], [404, 330]]), light) +
          fill(poly([[420, 404], [500, 398], [490, 446], [426, 446]]), shade) + fill(poly([[530, 398], [610, 404], [604, 446], [536, 446]]), shade) +
          line('M430,426Q456,416 484,428M540,428Q568,416 594,426', 4, light) +
          fill(poly([[506, 440], [534, 520], [520, 548], [500, 540]]), light) +
          line('M476,596Q512,588 548,596', 5, shade) + line('M512,206Q520,320 512,380', 4, shade) +
          line('M400,260V700M430,230V720M460,214V730M490,206V740M534,206V740M564,214V730M594,230V720M624,260V700', 3, light, 'opacity=".35"'), 'clip-path="' + c.url + '"') +
        line('M420,790Q512,770 604,790', 6, light);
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
        g(fill(poly([[590, 140], [720, 240], [720, 340], [640, 336], [620, 230]]), shade) + line('M512,150V330M430,170Q450,250 440,332M594,170Q574,250 584,332', 4, shade), 'clip-path="' + c.url + '"') +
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
      return g(brimShadow() + shape(crown, '#c49b5f', 11) + fill(poly([[580, 150], [640, 200], [650, 300], [600, 300]]), '#94713e') +
        line('M470,170Q512,200 554,170', 6) + fill('M378,270H646V304H378Z', '#3b2616') + line('M378,270H646M378,304H646', 6) +
        shape(brim, '#b48b51', 11) + fill('M600,352C700,350 790,350 814,330C800,362 712,352 660,350Z', '#94713e'), fit(ctx));
    } } },
    { id: 'fedora', label: 'Fedora', tier: 'rare', parts: { headwear: function (ctx) {
      var crown = smooth([[512, 182], [580, 160], [630, 180], [650, 250], [656, 312], [512, 314], [368, 312], [374, 250], [394, 180], [444, 160]]);
      var brim = 'M282,330C320,300 440,308 512,310C584,308 704,300 742,330C724,362 640,354 600,350C560,366 464,366 424,350C384,354 300,362 282,330Z';
      return g(brimShadow() + shape(crown, '#3a3d44', 11) + line('M480,186Q512,214 544,186', 6) + fill(poly([[590, 166], [650, 230], [656, 310], [610, 310]]), '#24262b') +
        fill('M370,278H654V312H370Z', '#7b2f2f') + line('M370,278H654M370,312H654', 6) + shape(brim, '#2e3136', 11), fit(ctx));
    } } },
    { id: 'beanie', label: 'Rust beanie', tier: 'common', parts: { headwear: function (ctx) {
      var dome = smooth(mirror([[512, 150], [604, 160], [668, 214], [690, 290], [688, 330], [512, 330]]));
      var ribs = '';
      for (var x = 346; x <= 680; x += 24) ribs += 'M' + x + ',296V352';
      return g(shape(dome, '#b9582c', 11) + fill(poly([[600, 160], [690, 260], [690, 320], [640, 300]]), '#863d1c') +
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
          line(inner, 16, hd.inner, 'opacity=".9"') + line(inner, 8), fit(ctx));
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
    { id: 'background', label: 'Scene', traits: BACKGROUNDS.map(function (b) { return { id: b.id, label: b.label, tier: b.tier, parts: { background: b.draw } }; }) },
    { id: 'skin', label: 'Skin', traits: SKIN_TONES },
    { id: 'head', label: 'Face shape', traits: HEAD_TRAITS },
    { id: 'age', label: 'Age', traits: AGES },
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
    version: 1,
    CANVAS: CANVAS, EYE_Y: EYE_Y, INK: INK,
    SLOTS: SLOTS, CATEGORIES: CATEGORIES, TIERS: TIERS,
    SKIN: SKIN, HAIR: HAIR, HEADS: HEADS,
    HAT_COVERS_HAIR: HAT_COVERS_HAIR, HIDES_HAIR_BACK: HIDES_HAIR_BACK,
    helpers: { smooth: smooth, mirror: mirror, poly: poly, line: line, fill: fill, shape: shape, g: g }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.DR = root.DR || {}; root.DR.kit = api; }
})(typeof self !== 'undefined' ? self : this);
