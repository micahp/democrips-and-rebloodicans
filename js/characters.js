/*
 * Democrips & Rebloodicans: character engine.
 *
 * Puts traits from js/traits.js together into a character:
 *   generate(seed)      deterministic character from any string seed (future minting input)
 *   resolve(traits)     fixes a hand-built combination so every rule holds
 *   validate(traits)    lists rule violations (empty array = valid)
 *   toSVG(traits)       layered SVG, back to front, identical 1024 bounds for every layer
 *   encode / decode     short code that round-trips a character (URL hash, saves)
 *   dna(traits)         stable hash of the canonical trait list
 *   metadata(traits)    token-style JSON (name, attributes, dna, rarity) for a later mint
 *   rasterize(svg, px)  browser only: PNG data URL through a canvas
 *
 * Appearance only. Nothing here reads or writes party, beliefs, office, residence,
 * wealth or vote math. A portrait can be swapped without changing any game result.
 */
(function (root) {
  'use strict';
  var kit = (typeof module !== 'undefined' && module.exports) ? require('./traits.js') : root.DR.kit;
  var CATS = kit.CATEGORIES;
  var BY_CAT = {}, CAT_INDEX = {};
  CATS.forEach(function (c, i) {
    CAT_INDEX[c.id] = i;
    BY_CAT[c.id] = {};
    c.traits.forEach(function (t, j) { t.index = j; t.category = c.id; BY_CAT[c.id][t.id] = t; });
  });

  // ---------- deterministic randomness ----------
  // cyrb128 string hash -> sfc32 generator. Same seed, same character, on every platform.
  function cyrb128(str) {
    var h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
    for (var i = 0, k; i < str.length; i++) {
      k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    h1 ^= (h2 ^ h3 ^ h4); h2 ^= h1; h3 ^= h1; h4 ^= h1;
    return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
  }
  function sfc32(a, b, c, d) {
    return function () {
      a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
      var t = (a + b) | 0;
      a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11);
      d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
  }
  function rng(seed) { var h = cyrb128('democrips:' + String(seed)); return sfc32(h[0], h[1], h[2], h[3]); }
  function hex(str) { return cyrb128(str).map(function (x) { return ('00000000' + x.toString(16)).slice(-8); }).join(''); }

  // ---------- rules ----------
  function list(v) { return v ? (Array.isArray(v) ? v : [v]) : null; }
  // Can `trait` sit beside the traits already picked?
  function allowed(trait, picks) {
    var cat = trait.category, k, other, r, e;
    for (k in picks) {
      other = BY_CAT[k] && BY_CAT[k][picks[k]];
      if (!other || k === cat) continue;
      r = other.requires && list(other.requires[cat]);
      e = other.excludes && list(other.excludes[cat]);
      if (r && r.indexOf(trait.id) < 0) return false;
      if (e && e.indexOf(trait.id) >= 0) return false;
      r = trait.requires && list(trait.requires[k]);
      e = trait.excludes && list(trait.excludes[k]);
      if (r && r.indexOf(picks[k]) < 0) return false;
      if (e && e.indexOf(picks[k]) >= 0) return false;
    }
    return true;
  }
  function forcedBy(picks) {
    var f = {};
    CATS.forEach(function (c) {
      var t = picks[c.id] && BY_CAT[c.id][picks[c.id]];
      if (t && t.forces) for (var k in t.forces) f[k] = { value: t.forces[k], by: t };
    });
    return f;
  }
  function weight(t) {
    if (t.weight != null) return t.weight;
    var c = CATS[CAT_INDEX[t.category]];
    if (t.id === 'none' && c.noneWeight) return c.noneWeight;
    return kit.TIERS[t.tier || 'common'].weight;
  }

  function generate(seed) {
    var r = rng(seed), picks = {}, forced = {};
    CATS.forEach(function (c) {
      if (forced[c.id]) { picks[c.id] = forced[c.id]; }
      else {
        var cands = c.traits.filter(function (t) { return allowed(t, picks); });
        var total = cands.reduce(function (s, t) { return s + weight(t); }, 0), x = r() * total, i = 0;
        while (i < cands.length - 1 && (x -= weight(cands[i])) >= 0) i++;
        picks[c.id] = cands[i].id;
      }
      var t = BY_CAT[c.id][picks[c.id]];
      if (t.forces) for (var k in t.forces) forced[k] = t.forces[k];
    });
    return picks;
  }

  // Repairs a hand-built combination in category order. The category the person just
  // changed (`keep`) wins; anything that no longer fits is cleared or swapped.
  function resolve(input, keep) {
    var picks = {}, notes = [], forced = {};
    var order = CATS.slice();
    if (keep && CAT_INDEX[keep] != null) {
      // Check the kept choice against everything else by placing it first.
      order = [CATS[CAT_INDEX[keep]]].concat(CATS.filter(function (c) { return c.id !== keep; }));
    }
    order.forEach(function (c) {
      var want = input[c.id], t = want && BY_CAT[c.id][want];
      if (forced[c.id]) {
        if (want && want !== forced[c.id].value) notes.push(BY_CAT[c.id][want].label + ' removed: ' + forced[c.id].by.label + ' covers it');
        picks[c.id] = forced[c.id].value;
      } else if (t && allowed(t, picks)) {
        picks[c.id] = want;
      } else {
        var cands = c.traits.filter(function (x) { return allowed(x, picks); });
        var none = cands.filter(function (x) { return x.id === 'none'; })[0];
        var pick = none || cands[0];
        if (t) notes.push(t.label + ' swapped for ' + pick.label + ': ' + reason(t, picks));
        picks[c.id] = pick.id;
      }
      var chosen = BY_CAT[c.id][picks[c.id]];
      if (chosen.forces) for (var k in chosen.forces) {
        forced[k] = { value: chosen.forces[k], by: chosen };
        // A force can reach back to a category already placed (when `keep` reordered).
        if (picks[k] != null && picks[k] !== chosen.forces[k]) {
          notes.push(BY_CAT[k][picks[k]].label + ' removed: ' + chosen.label + ' covers it');
          picks[k] = chosen.forces[k];
        }
      }
    });
    var out = {};
    CATS.forEach(function (c) { out[c.id] = picks[c.id]; });
    return { traits: out, notes: notes };
  }
  function reason(t, picks) {
    for (var k in picks) {
      var o = BY_CAT[k][picks[k]];
      if (t.requires && t.requires[k] && list(t.requires[k]).indexOf(picks[k]) < 0) return 'needs ' + list(t.requires[k]).map(function (id) { return BY_CAT[k][id].label; }).join(' or ');
      if (t.excludes && t.excludes[k] && list(t.excludes[k]).indexOf(picks[k]) >= 0) return 'does not go with ' + o.label;
      if (o.excludes && o.excludes[t.category] && list(o.excludes[t.category]).indexOf(t.id) >= 0) return 'does not go with ' + o.label;
      if (o.requires && o.requires[t.category]) return o.label + ' needs ' + list(o.requires[t.category]).map(function (id) { return BY_CAT[t.category][id].label; }).join(' or ');
    }
    return 'does not fit';
  }

  function validate(picks) {
    var errs = [];
    CATS.forEach(function (c) {
      if (!picks || !picks[c.id]) errs.push('missing ' + c.id);
      else if (!BY_CAT[c.id][picks[c.id]]) errs.push('unknown ' + c.id + ': ' + picks[c.id]);
    });
    if (errs.length) return errs;
    CATS.forEach(function (c) {
      var t = BY_CAT[c.id][picks[c.id]], others = {};
      for (var k in picks) if (k !== c.id) others[k] = picks[k];
      if (!allowed(t, others)) errs.push(c.id + ' ' + t.id + ' breaks a pairing rule');
    });
    var f = forcedBy(picks);
    for (var k in f) if (picks[k] !== f[k].value) errs.push(k + ' must be ' + f[k].value + ' with ' + f[k].by.id);
    return errs;
  }

  // ---------- codes and dna ----------
  function canonical(picks) { return CATS.map(function (c) { return c.id + '=' + picks[c.id]; }).join(';'); }
  function encode(picks) {
    return 'v' + kit.version + '-' + CATS.map(function (c) { return BY_CAT[c.id][picks[c.id]].index.toString(36); }).join('');
  }
  function decode(code) {
    var m = /^v(\d+)-([0-9a-z]+)$/.exec(String(code || '').trim());
    // v1 codes predate the eyes, brows, nose and mouth traits (inserted after age, same order
    // otherwise): they open with the default features so old saves and links still work.
    if (m && +m[1] === 1 && m[2].length === CATS.length - 4) m = [m[0], String(kit.version), m[2].slice(0, 4) + '0000' + m[2].slice(4)];
    if (!m || +m[1] !== kit.version || m[2].length !== CATS.length) return null;
    var picks = {};
    for (var i = 0; i < CATS.length; i++) {
      var t = CATS[i].traits[parseInt(m[2][i], 36)];
      if (!t) return null;
      picks[CATS[i].id] = t.id;
    }
    return validate(picks).length ? null : picks;
  }
  function dna(picks) { return hex(canonical(picks)).slice(0, 16); }

  // ---------- rarity ----------
  // Score = sum of -log2(share of the trait within its category). Thresholds put roughly
  // 50 / 30 / 12 / 6 / 2 percent of seeded characters in each tier (see tests). Exploratory.
  var RARITY_CUTS = [['legendary', 50.39], ['epic', 47.96], ['rare', 45.78], ['uncommon', 42.72], ['common', -1]];
  function rarity(picks) {
    var score = 0;
    CATS.forEach(function (c) {
      var total = c.traits.reduce(function (s, t) { return s + weight(t); }, 0);
      score += -Math.log2(weight(BY_CAT[c.id][picks[c.id]]) / total);
    });
    for (var i = 0; i < RARITY_CUTS.length; i++) if (score >= RARITY_CUTS[i][1]) return { score: Math.round(score * 100) / 100, tier: RARITY_CUTS[i][0], label: kit.TIERS[RARITY_CUTS[i][0]].label };
  }

  function metadata(picks, opts) {
    opts = opts || {};
    var attrs = [];
    CATS.forEach(function (c) {
      var t = BY_CAT[c.id][picks[c.id]];
      if (c.optional && t.id === 'none') return;
      attrs.push({ trait_type: c.label, value: t.label });
    });
    var r = rarity(picks);
    return {
      schema: 'democrips-character/' + kit.version,
      name: opts.name || 'Citizen ' + dna(picks).slice(0, 6).toUpperCase(),
      description: 'A fictional portrait. Appearance only: it confers no votes, party, office or odds.',
      seed: opts.seed == null ? null : String(opts.seed),
      code: encode(picks),
      dna: dna(picks),
      rarity: r.label,
      attributes: attrs.concat([{ trait_type: 'Rarity', value: r.label }])
    };
  }

  // ---------- rendering ----------
  var counter = 0;
  function context(picks, uid) {
    var c = BY_CAT;
    var clothing = c.clothing[picks.clothing];
    var d = dna(picks);
    return {
      uid: uid,
      traits: picks,
      skin: kit.SKIN[picks.skin],
      rim: kit.BG_LIGHT[picks.background] || kit.RIM,
      hair: kit.HAIR[picks.hairColor],
      head: c.head[picks.head].shape,
      clothing: clothing,
      hood: clothing.hood || { base: '#5d5a56', shade: '#3c3a37', inner: '#2a2826' },
      detailRng: function () { return rng('detail:' + d); }
    };
  }
  // Paper grain, blotchy paint and a vignette over everything, so every portrait shares one finish.
  function finish(ctx) {
    var u = ctx.uid;
    return '<defs><filter id="' + u + '-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" result="n"/>' +
      '<feColorMatrix in="n" type="matrix" values="0 0 0 0 .09 0 0 0 0 .07 0 0 0 0 .05 0 0 0 -2.2 1.25"/></filter>' +
      '<filter id="' + u + '-blot" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="3" seed="3" result="n"/>' +
      '<feColorMatrix in="n" type="matrix" values="0 0 0 0 .08 0 0 0 0 .05 0 0 0 0 .1 0 0 0 -3 1.9"/></filter>' +
      '<linearGradient id="' + u + '-key" x1="0" y1="0" x2="1" y2=".3"><stop offset=".45" stop-color="#140f1c" stop-opacity="0"/><stop offset="1" stop-color="#140f1c" stop-opacity=".3"/></linearGradient>' +
      '<radialGradient id="' + u + '-vig" cx=".5" cy=".45" r=".75"><stop offset=".58" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></radialGradient></defs>' +
      '<rect width="1024" height="1024" fill="url(#' + u + '-key)"/>' +
      '<rect width="1024" height="1024" filter="url(#' + u + '-blot)" opacity=".05"/>' +
      '<rect width="1024" height="1024" filter="url(#' + u + '-grain)" opacity=".16"/><rect width="1024" height="1024" fill="url(#' + u + '-vig)"/>';
  }
  // Returns {slot: svgFragment} so callers can export each layer on its own.
  function layers(picks, opts) {
    opts = opts || {};
    var uid = opts.uid || ('dr' + (++counter) + '-' + dna(picks).slice(0, 6));
    var ctx = context(picks, uid), out = {};
    var hat = kit.HAT_COVERS_HAIR[picks.headwear], noBack = kit.HIDES_HAIR_BACK[picks.headwear];
    kit.SLOTS.forEach(function (slot) {
      var s = '';
      CATS.forEach(function (c) {
        if (opts.only && opts.only !== c.id) return;
        var t = BY_CAT[c.id][picks[c.id]], fn = t.parts[slot];
        if (c.id === 'hair') {
          if (slot === 'hairFront') fn = hat ? t.parts.hat : t.parts.hairFront;
          if (slot === 'hairBack' && noBack) fn = null;
        }
        if (fn) s += fn(ctx);
      });
      if (s) out[slot] = s;
    });
    if (!opts.only) out.finish = finish(ctx);
    return out;
  }
  function wrap(body, size, title) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="' + size + '" height="' + size + '">' + (title ? '<title>' + title + '</title>' : '') + body + '</svg>';
  }
  function toSVG(picks, opts) {
    opts = opts || {};
    var l = layers(picks, opts), body = '';
    kit.SLOTS.concat(['finish']).forEach(function (slot) { if (l[slot]) body += '<g data-slot="' + slot + '">' + l[slot] + '</g>'; });
    return wrap(body, opts.size || 1024, opts.title);
  }
  function describe(picks) {
    return CATS.map(function (c) { var t = BY_CAT[c.id][picks[c.id]]; return c.optional && t.id === 'none' ? null : t.label; }).filter(Boolean).join(', ');
  }

  // Browser only: draw an SVG string to a PNG data URL.
  function rasterize(svg, px) {
    return new Promise(function (ok, fail) {
      var img = new Image();
      img.onload = function () {
        var cv = document.createElement('canvas');
        cv.width = cv.height = px || 2048;
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        ok(cv.toDataURL('image/png'));
      };
      img.onerror = fail;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  // ---------- base characters ----------
  // Descriptive IDs (never a party or a job). Saves keep the ID when the art changes.
  var BASE = [
    { id: 'denim', name: 'Denim', traits: { background: 'port-cranes', skin: 'olive', head: 'angular', age: 'seasoned', eyes: 'almond', brows: 'straight', nose: 'straight', mouth: 'even', clothing: 'denim', mask: 'none', headwear: 'none', hair: 'buzz', hairColor: 'black', expression: 'steady', facialHair: 'stubble', jewelry: 'none', earrings: 'none', eyewear: 'none', signal: 'vote-pin' } },
    { id: 'pinstripes', name: 'Pinstripes', traits: { background: 'the-block', skin: 'umber', head: 'broad', age: 'seasoned', eyes: 'hooded', brows: 'heavy', nose: 'broad', mouth: 'full', clothing: 'pinstripes', mask: 'none', headwear: 'none', hair: 'slick-back', hairColor: 'black', expression: 'smug', facialHair: 'goatee', jewelry: 'gold-chain', earrings: 'studs', eyewear: 'none', signal: 'none' } },
    { id: 'flannel', name: 'Flannel', traits: { background: 'water-tower', skin: 'peach', head: 'square', age: 'weathered', eyes: 'downturned', brows: 'thick', nose: 'button', mouth: 'thin', clothing: 'flannel', mask: 'none', headwear: 'red-cap', hair: 'receding', hairColor: 'gray', expression: 'tired', facialHair: 'mustache', jewelry: 'none', earrings: 'none', eyewear: 'none', signal: 'none' } },
    { id: 'masked-guest', name: 'Masked guest', traits: { background: 'broadcast', skin: 'umber', head: 'square', age: 'seasoned', eyes: 'almond', brows: 'straight', nose: 'straight', mouth: 'even', clothing: 'racing-jacket', mask: 'ski-mask', headwear: 'none', hair: 'none', hairColor: 'black', expression: 'stern', facialHair: 'none', jewelry: 'none', earrings: 'none', eyewear: 'none', signal: 'none' } },
    { id: 'union-hall', name: 'Union hall', traits: { background: 'port-cranes', skin: 'bronze', head: 'round', age: 'seasoned', eyes: 'deep-set', brows: 'thick', nose: 'wide', mouth: 'wide', clothing: 'work-shirt', mask: 'none', headwear: 'union-cap', hair: 'buzz', hairColor: 'black', expression: 'stern', facialHair: 'full-beard', jewelry: 'none', earrings: 'none', eyewear: 'none', signal: 'union-pin' } },
    { id: 'courthouse', name: 'Courthouse', traits: { background: 'courthouse', skin: 'porcelain', head: 'heart', age: 'weathered', eyes: 'narrow', brows: 'thin', nose: 'aquiline', mouth: 'thin', clothing: 'blazer', mask: 'none', headwear: 'none', hair: 'bun', hairColor: 'white', expression: 'intense', facialHair: 'none', jewelry: 'pearls', earrings: 'none', eyewear: 'readers', signal: 'campaign-button' } },
    { id: 'ranch', name: 'Ranch', traits: { background: 'ranch', skin: 'olive', head: 'long', age: 'weathered', eyes: 'deep-set', brows: 'angled', nose: 'long', mouth: 'downturned', clothing: 'western-jacket', mask: 'none', headwear: 'cowboy-hat', hair: 'receding', hairColor: 'white', expression: 'stern', facialHair: 'mustache', jewelry: 'bolo', earrings: 'none', eyewear: 'none', signal: 'none' } },
    { id: 'the-block', name: 'The block', traits: { background: 'the-block', skin: 'ebony', head: 'oval', age: 'young', eyes: 'almond', brows: 'arched', nose: 'wide', mouth: 'full', clothing: 'hoodie', mask: 'none', headwear: 'none', hair: 'locs', hairColor: 'black', expression: 'steady', facialHair: 'none', jewelry: 'none', earrings: 'hoops', eyewear: 'none', signal: 'raised-fist' } },
    { id: 'tracksuit', name: 'Tracksuit', traits: { background: 'gulf-palms', skin: 'bronze', head: 'square', age: 'young', eyes: 'narrow', brows: 'angled', nose: 'straight', mouth: 'small', clothing: 'track-jacket', mask: 'none', headwear: 'none', hair: 'cornrows', hairColor: 'black', expression: 'smug', facialHair: 'goatee', jewelry: 'gold-chain', earrings: 'studs', eyewear: 'aviators', signal: 'none' } },
    { id: 'organizer', name: 'Organizer', traits: { background: 'capitol-dome', skin: 'umber', head: 'round', age: 'young', eyes: 'almond', brows: 'arched', nose: 'broad', mouth: 'wide', clothing: 'plain-tee', mask: 'none', headwear: 'none', hair: 'afro', hairColor: 'brown', expression: 'grin', facialHair: 'none', jewelry: 'none', earrings: 'hoops', eyewear: 'none', signal: 'vote-pin' } },
    { id: 'night-shift', name: 'Night shift', traits: { background: 'flat-slate', skin: 'peach', head: 'long', age: 'young', eyes: 'hooded', brows: 'straight', nose: 'straight', mouth: 'even', clothing: 'hoodie', mask: 'bandana-mask', headwear: 'hood-up', hair: 'buzz', hairColor: 'auburn', expression: 'intense', facialHair: 'none', jewelry: 'none', earrings: 'none', eyewear: 'none', signal: 'none' } },
    { id: 'beltway', name: 'Beltway', traits: { background: 'capitol-dome', skin: 'porcelain', head: 'oval', age: 'seasoned', eyes: 'round', brows: 'straight', nose: 'button', mouth: 'wide', clothing: 'navy-suit', mask: 'none', headwear: 'none', hair: 'slick-back', hairColor: 'blond', expression: 'grin', facialHair: 'none', jewelry: 'none', earrings: 'none', eyewear: 'none', signal: 'flag-pin' } }
  ];

  var api = {
    kit: kit, categories: CATS, byCat: BY_CAT,
    rng: rng, generate: generate, resolve: resolve, validate: validate, allowed: allowed,
    encode: encode, decode: decode, dna: dna, canonical: canonical,
    rarity: rarity, metadata: metadata, describe: describe,
    layers: layers, toSVG: toSVG, rasterize: rasterize,
    BASE: BASE
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.DR = root.DR || {}; root.DR.characters = api; }
})(typeof self !== 'undefined' ? self : this);
