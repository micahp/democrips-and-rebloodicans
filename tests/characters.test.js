// node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/characters.js');
const kit = C.kit;

const SEEDS = Array.from({ length: 5000 }, (_, i) => 'test-' + i);

test('the same seed always builds the same character', () => {
  for (const s of SEEDS.slice(0, 500)) assert.deepEqual(C.generate(s), C.generate(s));
  assert.notDeepEqual(C.generate('a'), C.generate('b'));
});

test('known seeds stay fixed (changing these breaks saved and minted characters)', () => {
  // If a deliberate art or rule change moves these, bump kit.version and update the values.
  const snap = ['alpha', 'houston', '42'].map(s => C.encode(C.generate(s)));
  assert.deepEqual(snap, ['v2-4312211030021200000', 'v2-2531005320571300001', 'v2-9300005340012000004']);
});

test('v1 codes from before the face traits still open', () => {
  const old = C.decode('v1-430240003100000');
  assert.ok(old);
  assert.equal(old.background, 'the-block');
  assert.equal(old.clothing, 'pinstripes');
  assert.deepEqual([old.eyes, old.brows, old.nose, old.mouth], ['almond', 'straight', 'straight', 'even']);
  assert.equal(C.encode(old), 'v2-4302000040003100000');
});

test('every generated character obeys every pairing rule', () => {
  for (const s of SEEDS) {
    const t = C.generate(s);
    assert.deepEqual(C.validate(t), [], s + ' ' + JSON.stringify(t));
  }
});

test('codes round-trip and reject junk', () => {
  for (const s of SEEDS.slice(0, 1000)) {
    const t = C.generate(s);
    assert.deepEqual(C.decode(C.encode(t)), t);
  }
  for (const bad of ['', 'v1-', 'v2-000000000000000', 'v1-zzzzzzzzzzzzzzz', 'hello']) assert.equal(C.decode(bad), null, bad);
});

test('dna is stable, 16 hex characters and differs between characters', () => {
  const seen = new Set();
  for (const s of SEEDS.slice(0, 2000)) {
    const t = C.generate(s), d = C.dna(t);
    assert.match(d, /^[0-9a-f]{16}$/);
    seen.add(C.canonical(t) + '|' + d);
  }
  const dnas = new Set([...seen].map(x => x.split('|')[1]));
  const canon = new Set([...seen].map(x => x.split('|')[0]));
  assert.equal(dnas.size, canon.size, 'no two different trait lists share a dna');
});

test('rules: hood needs a hooded garment, bolo needs a collar, masks clear what they cover', () => {
  const base = C.BASE.find(b => b.id === 'denim').traits;
  let r = C.resolve({ ...base, headwear: 'hood-up' }, 'headwear');
  assert.ok(['hoodie', 'racing-jacket'].includes(r.traits.clothing) || r.traits.headwear !== 'hood-up');
  r = C.resolve({ ...base, clothing: 'navy-suit', jewelry: 'bolo' }, 'clothing');
  assert.equal(r.traits.jewelry, 'none');
  assert.ok(r.notes.some(n => /Bolo/.test(n)));
  r = C.resolve({ ...base, facialHair: 'full-beard', earrings: 'hoops', mask: 'ski-mask' }, 'mask');
  assert.equal(r.traits.facialHair, 'none');
  assert.equal(r.traits.earrings, 'none');
  assert.equal(r.traits.hair, 'none');
  assert.deepEqual(C.validate(r.traits), []);
  r = C.resolve({ ...C.BASE.find(b => b.id === 'pinstripes').traits, clothing: 'navy-suit' }, 'clothing');
  assert.equal(r.traits.jewelry, 'none', 'gold chain does not sit on a tie');
});

test('resolve always returns a valid character, whatever is thrown at it', () => {
  const r0 = C.rng('fuzz');
  for (let i = 0; i < 3000; i++) {
    const t = {};
    for (const c of C.categories) t[c.id] = c.traits[Math.floor(r0() * c.traits.length)].id;
    const keep = C.categories[Math.floor(r0() * C.categories.length)].id;
    const out = C.resolve(t, keep);
    assert.deepEqual(C.validate(out.traits), [], JSON.stringify(t));
  }
});

test('base characters are valid, unique and use descriptive ids', () => {
  const ids = new Set(), codes = new Set();
  for (const b of C.BASE) {
    assert.deepEqual(C.validate(b.traits), [], b.id);
    assert.match(b.id, /^[a-z-]+$/);
    assert.doesNotMatch(b.id, /democrip|rebloodican|independent|governor|mayor/);
    ids.add(b.id); codes.add(C.encode(b.traits));
  }
  assert.equal(ids.size, C.BASE.length);
  assert.equal(codes.size, C.BASE.length);
});

test('one hat fits several heads without hand alignment (docs/art.md)', () => {
  for (const head of Object.keys(kit.HEADS)) {
    const t = C.resolve({ ...C.BASE[0].traits, head, headwear: 'red-cap' }).traits;
    assert.equal(t.headwear, 'red-cap');
    assert.match(C.toSVG(t), /MAGA/);
  }
});

test('appearance never touches game identity', () => {
  const gameWords = /party|democrip|rebloodican|independent|pledge|vote(s|_)?count|wealth|office|eligib/i;
  for (const c of C.categories) assert.doesNotMatch(c.id, gameWords);
  const m = C.metadata(C.BASE[0].traits);
  for (const a of m.attributes) assert.doesNotMatch(a.trait_type, gameWords);
});

test('rarity tiers land near 50 / 30 / 12 / 6 / 2 percent', () => {
  const count = {};
  for (const s of SEEDS) { const r = C.rarity(C.generate(s)).tier; count[r] = (count[r] || 0) + 1; }
  const share = k => (count[k] || 0) / SEEDS.length;
  assert.ok(Math.abs(share('common') - 0.5) < 0.05, JSON.stringify(count));
  assert.ok(Math.abs(share('uncommon') - 0.3) < 0.05, JSON.stringify(count));
  assert.ok(Math.abs(share('rare') - 0.12) < 0.04, JSON.stringify(count));
  assert.ok(Math.abs(share('epic') - 0.06) < 0.03, JSON.stringify(count));
  assert.ok(share('legendary') > 0.005 && share('legendary') < 0.04, JSON.stringify(count));
});

test('every trait in every slot renders well-formed SVG on one shared canvas', () => {
  for (const c of C.categories) for (const t of c.traits) {
    const r = C.resolve({ ...C.BASE[0].traits, [c.id]: t.id }, c.id);
    const svg = C.toSVG(r.traits);
    assert.match(svg, /^<svg[^>]+viewBox="0 0 1024 1024"/);
    assert.doesNotMatch(svg, /NaN|undefined/, c.id + ':' + t.id);
    const open = (svg.match(/<g[\s>]/g) || []).length, close = (svg.match(/<\/g>/g) || []).length;
    assert.equal(open, close, c.id + ':' + t.id);
  }
});

test('metadata is token shaped and omits empty optional slots', () => {
  const m = C.metadata(C.BASE.find(b => b.id === 'flannel').traits, { name: 'Flannel', seed: 'x' });
  assert.equal(m.name, 'Flannel');
  assert.equal(m.code, C.encode(C.BASE.find(b => b.id === 'flannel').traits));
  assert.ok(m.attributes.find(a => a.trait_type === 'Headwear' && a.value === 'Red MAGA cap'));
  assert.ok(!m.attributes.find(a => a.trait_type === 'Mask'));
  assert.ok(m.attributes.find(a => a.trait_type === 'Rarity'));
});
