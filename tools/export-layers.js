// Writes every trait as its own transparent SVG layer under art/traits/<category>/<id>.svg,
// plus art/traits/manifest.json. All layers share the 1024 viewBox (2048 px export), so
// they stack with identical bounds in any editor. Colour-only traits (skin, hair colour)
// appear in the manifest as palettes. Layers that take skin or hair colour are drawn with
// the reference palette below.
//   node tools/export-layers.js
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../js/characters.js');
const out = path.join(__dirname, '..', 'art', 'traits');
const reference = C.BASE.find(b => b.id === 'denim').traits;
const manifest = { version: C.kit.version, canvas: { viewBox: 1024, exportPx: 2048, eyeLine: '42%' }, slots: C.kit.SLOTS, reference: C.encode(reference), categories: [] };
fs.rmSync(out, { recursive: true, force: true });
for (const cat of C.categories) {
  const entry = { id: cat.id, label: cat.label, optional: !!cat.optional, traits: [] };
  for (const t of cat.traits) {
    const traits = C.resolve({ ...reference, [cat.id]: t.id }, cat.id).traits;
    const parts = C.layers(traits, { uid: cat.id + '-' + t.id, only: cat.id });
    const slots = C.kit.SLOTS.filter(s => parts[s]);
    const item = { id: t.id, label: t.label, tier: t.tier || 'common', slots };
    for (const k of ['requires', 'excludes', 'forces']) if (t[k]) item[k] = t[k];
    if (cat.id === 'skin') item.palette = C.kit.SKIN[t.id];
    if (cat.id === 'hairColor') item.palette = C.kit.HAIR[t.id];
    if (slots.length) {
      const file = path.join(out, cat.id, t.id + '.svg');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const body = slots.map(s => '<g data-slot="' + s + '">' + parts[s] + '</g>').join('');
      fs.writeFileSync(file, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="2048" height="2048"><title>' + cat.label + ': ' + t.label + '</title>' + body + '</svg>\n');
      item.file = path.posix.join('art/traits', cat.id, t.id + '.svg');
    }
    entry.traits.push(item);
  }
  manifest.categories.push(entry);
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('wrote', manifest.categories.reduce((n, c) => n + c.traits.filter(t => t.file).length, 0), 'layers to art/traits');

// Proposed flat looks for review, kept out of art/portraits until approved (docs/art.md, Incoming batch).
const incoming = path.join(__dirname, '..', 'art', 'incoming', 'character-kit-01');
fs.rmSync(incoming, { recursive: true, force: true });
fs.mkdirSync(incoming, { recursive: true });
const flat = (name, traits) => fs.writeFileSync(path.join(incoming, name + '.svg'), C.toSVG(traits, { size: 2048, uid: name, title: C.describe(traits) }) + '\n');
for (const b of C.BASE) flat(b.id, b.traits);
// "First portrait delivery": one person, work shirt -> suit -> suit with campaign hat, then the same hat on a second face.
const person = { ...C.BASE[0].traits, clothing: 'work-shirt', signal: 'none', facialHair: 'none' };
const delivery = [
  ['delivery-1-work-shirt', person],
  ['delivery-2-suit', { ...person, clothing: 'navy-suit' }],
  ['delivery-3-suit-hat', { ...person, clothing: 'navy-suit', headwear: 'red-cap' }],
  ['delivery-4-hat-second-face', { ...C.BASE.find(b => b.id === 'organizer').traits, headwear: 'red-cap' }]
];
for (const [name, t] of delivery) flat(name, C.resolve(t).traits);
console.log('wrote', C.BASE.length + delivery.length, 'review looks to art/incoming/character-kit-01');
