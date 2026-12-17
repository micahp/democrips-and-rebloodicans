> **Current default:** [Illustrated art1 picker](illustrated-picker.md). This document describes the archived procedural v1/v2 prototype only.

# Character kit

Reusable portrait traits in the GTA Vice City / Chinatown Wars direction from [docs/art.md](art.md), measured against the interview benchmark, the code that assembles them, and twelve base characters. In the prototype, players pick a base character or build their own. Later, the same code can feed minting. Nothing here touches the vote math.

![Base characters](../art/incoming/character-kit-01/base-characters.png)

![Benchmark next to the kit's masked guest](../art/incoming/character-kit-01/benchmark-side-by-side.png)

![Benchmark next to four base characters](../art/incoming/character-kit-01/benchmark-and-set.png)

## Run it

- Open [legacy-character-picker.html](../legacy-character-picker.html). **Choose** shows the base characters. **Create** has a control for every trait, plus a seed box, Shuffle and Download PNG (2048 px). The pick shows in the campaign panel and is saved in the address (`#c=v2-…`; older `v1-` links still open), so a link opens the same character.
- `npm test` runs the checks in `tests/` (Node 18 or newer, no install).
- `npm run layers` rebuilds `art/traits/` and `art/incoming/character-kit-01/` from the code.

## How a portrait is built

Every trait is vector art on the same 1024 canvas, exported at 2048 px. The eyes sit at 42% from the top (y 432), as [docs/art.md](art.md) proposes. A trait can draw into more than one slot. Slots are painted back to front:

`background, headBack, hairBack, neck, clothing, head, face, facialHair, mask, collar, jewelry, earrings, hairFront, eyewear, headwear, signal`, then a finish layer of light grain, a key-light gradient and a vignette.

Hair and headwear are drawn once and scaled onto each face shape. Any hat fits any head without nudging. Pins attach to an anchor on each garment, so a pin follows the lapel or the chest pocket.

The art follows the handoff and the GTA direction, as one rendering for every layer:

- Thick black ink outline, heavier on the shadow side and under the jaw. Few interior lines.
- Cel shading: light from the upper left, a hard terminator, two or three values per material, and near-black spotted shadows (under the jaw, eye sockets, hair core). No scratchy hatching on skin.
- Saturated dusk scenes (sunset streaks, neon pink, teal, broadcast blue) with comic halftone in the lower corner.
- A coloured rim light on the shadow side of every head, neck, hair mass, hat and garment. Its colour comes from the scene (pink at the gulf palms, teal at the water tower, orange at the port), which ties figure and background together the way the loading-screen art does.
- Faces are built from separate traits (face shape, eyes, brows, nose, mouth, age, expression), so two characters rarely share a face.

All of it is original drawing. Nothing copies Rockstar's artwork, characters, logos or type.

| Category | Traits |
|---|---|
| Scene | water tower, port cranes, courthouse, capitol dome, the block, ranch, gulf palms, broadcast, flat sand, flat slate |
| Skin | 6 tones |
| Face shape | square jaw, oval, round, long, heart, high cheekbones, broad |
| Age | young, seasoned, weathered |
| Eyes | almond, hooded, round, narrow, deep-set, downturned |
| Brows | straight, arched, thick, thin, angled, low and heavy |
| Nose | straight, broad, aquiline, button, long, wide bridge |
| Mouth | even, full, thin, wide, small, downturned |
| Clothing | plain tee, denim, flannel, work shirt, pinstripes, navy suit, hoodie, track jacket, blazer, racing jacket, western jacket |
| Mask | ski mask, balaclava, bandana mask |
| Headwear | MAGA cap, union cap, black cap, cowboy hat, fedora, beanie, navy bandana, crimson bandana, hood up |
| Hair | bald, buzz cut, slicked back, cornrows, long, locs, bun, curly top, afro, receding |
| Hair color | 6 colors |
| Expression | steady, stern, smug, tired, intense, grin |
| Facial hair | stubble, mustache, goatee, full beard |
| Neck | gold chain, pearls, cross, bolo |
| Earrings | studs, hoops |
| Eyewear | aviators, square shades, readers, rose tints |
| Pin | vote pin, flag pin, campaign button, union pin, raised fist |

Every layer is in [art/traits/](../art/traits/) as a transparent SVG, with [manifest.json](../art/traits/manifest.json) listing slots, tiers, palettes and rules. An illustrator can redraw any file in place, keeping the canvas and the eye line.

## Rules

A trait can require, exclude or force another. For example, hood up needs a hoodie or the racing jacket and hides earrings. A ski mask hides hair, facial hair and earrings. A bolo needs a collared shirt. A gold chain doesn't go on the navy suit. When a player changes one trait in Create, the others are fixed to match and the page says what changed. Seeded generation never makes an invalid character.

Traits describe the look only. Nothing in the kit refers to party, job, wealth or votes, and a test checks that. Picking a different character leaves the same election result.

## Codes, DNA and rarity

- **Code**: `v2-` and one base-36 digit per category, in table order (19 digits). It is short, readable, and round-trips exactly. Existing codes stay valid if new traits are added at the end of a category. Version 2 added the eyes, brows, nose and mouth categories; a `v1-` code still opens, with the default features.
- **DNA**: 16 hex characters from a hash of the full trait list. It is a stable unique ID for a combination.
- **Seed**: any word or number gives the same character on every machine (`generate('houston')`).
- **Rarity**: each trait has a tier (common, uncommon, rare, epic, legendary) that sets how often it is drawn. A character's rarity adds up how unlikely each of its traits is. Over random seeds, about 50% come out Common, 30% Uncommon, 12% Rare, 6% Epic and 2% Legendary. These weights are exploratory, like the rarity labels on the concept boards.
- `metadata(traits)` returns token-style JSON (name, description, attributes, code, dna, rarity) for later minting work.

## Base characters

Descriptive IDs, never a party or a job. Saves keep the ID when the art changes.

| ID | Look | Rarity |
|---|---|---|
| denim | Denim jacket, buzz cut, vote pin, port cranes | Common |
| pinstripes | Pinstripes, gold chain, goatee, broad face | Rare |
| flannel | Flannel and a MAGA cap, water tower | Common |
| masked-guest | Ski mask and racing jacket, broadcast set (a nod to the interview benchmark, no likeness) | Rare |
| union-hall | Work shirt and union cap | Common |
| courthouse | Blazer, pearls, readers, white bun | Epic |
| ranch | Western jacket, cowboy hat, bolo, long weathered face | Legendary |
| the-block | Hoodie, locs, hoops | Common |
| tracksuit | Track jacket, aviators, gold chain, gulf palms | Legendary |
| organizer | Plain tee, afro, hoops, grin, vote pin | Uncommon |
| night-shift | Hood up and a bandana mask | Rare |
| beltway | Navy suit and flag pin | Common |

## Review batch

[art/incoming/character-kit-01/](../art/incoming/character-kit-01/) holds a flat SVG of each base character and the four composites for the "first portrait delivery" test in [docs/art.md](art.md): one person in a work shirt, then a suit, then a suit with a campaign hat, then the same hat on a second face.

![First portrait delivery](../art/incoming/character-kit-01/first-portrait-delivery.png)

Nothing has moved to `art/portraits/`. The three flattened placeholders are still in the picker under "Earlier flattened portraits" for comparison.

## Code

- [js/traits.js](../js/traits.js): the trait art, slots, palettes and rules.
- [js/characters.js](../js/characters.js): seeded generation, rule checks, codes, DNA, rarity, metadata and rendering.
- [js/picker.js](../js/picker.js): the Choose and Create screen.

Both libraries work as plain scripts in the browser (`DR.kit`, `DR.characters`) and as Node modules.

