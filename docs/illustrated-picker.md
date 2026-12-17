# Standalone illustrated character creator — art3

The concept board in art/concepts/traits.png is the visual target. The default creator assembles independently illustrated, cel-shaded asset layers into downloadable PFPs, using the same image renderer for every preview and PNG export.

![Current gallery](../art/illustrated/expanded-preview.jpg)

[All 27 foreground variants](../art/illustrated/variants-preview.jpg)

## Independent layer catalog (default)

![Actual 16 combinations rendered by the shared Canvas renderer](../art/modular/preview.jpg)

| Category | Options |
| --- | --- |
| Background | 8 previous illustrated scenes |
| Face | 4 independent head + neck illustrations: close-cut/goatee, swept hair/stubble, short curls, pulled-back hair |
| Clothing | Navy suit, red track jacket, red flannel, gray hoodie |
| Headwear | None, red MAGA cap, blue Union cap |
| Eyewear | None, gold aviators, black shades |

4 × 4 × 3 × 3 × 8 = **1,152 real layer combinations**. Every trait can be changed without changing the other four. Hair and facial hair remain painted with each head for now; independently swappable hair, masks, jewelry and other accessories need more art. The four base heads are draft illustrations, not the final collection. Each option is shown as a portrait thumbnail using the current other choices.

The manifest in `art/modular/catalog.js` declares native source rects and normalized output rects. Order: background, head/neck, garment, eyewear, headwear. Tall collars use asset-specific offsets; the same overlay fits every head. New artwork lives in three transparent sheets, with 623 px head and garment cells. Scale the export to 1024 px; it is still an upscale. Preserve existing IDs/order and version codes when adding or reworking assets.

## Signature portrait catalog (art1/art2)

Nine portrait identities, three foreground variants each, eight independent backgrounds: 216 distinct rendered looks.

| Identity | Variant A | Variant B | Variant C |
| --- | --- | --- | --- |
| Obama | Navy suit | Track jacket | Gray hoodie |
| Braids | Navy suit | Track jacket | Gray hoodie |
| Wavy hair | Navy suit | Track jacket | Gray hoodie |
| Mustache | Red flannel | Canvas jacket | Flannel + red MAGA cap |
| Brunette | Denim shirt | Cream blazer | Denim + red MAGA cap |
| Trump | Navy suit / red tie | Black golf polo | Suit + red MAGA cap |
| Ginger | Olive work shirt | Charcoal hoodie | Work shirt + red MAGA cap |
| Silver blonde | Navy blazer | Rose sweater | Sweater + red MAGA cap |
| Ye / interview | Masked racing jacket and orange net | Masked black hoodie | Masked black bomber |

Backgrounds: Capitol, palm sunset, city overpass, desert sunset, broadcast backdrop, small-town main street, courthouse, Texas flag.

The interview portrait references the submitted editorial frame in art/editorial/interview.png, with its black full-face mask, racing jacket, orange net and broadcast background. The draft uses original styling without reproducing the jacket or broadcast logos.

## Picker behavior and compatibility

- Open the creator and switch to **Signature portraits** to select these legacy identities. All four categories remain available with visual options. The independent layered catalog is the default.
- The foreground is a preillustrated face/outfit/headwear variant with transparent alpha. It is not yet a fully independently swappable face, neck, hair, garment and hat layer. Five identities offer an actual MAGA cap variant. Selecting a cap with an unsupported outfit switches to the compatible illustrated outfit and reports the correction. Changing to an incompatible outfit removes the cap. Other portraits do not offer nonexistent cap assets. The Ye portrait is intentionally masked in all three variants.
- The code provides a validated catalog, asset manifest, versioned indices and deterministic selection. All existing art1 codes still reproduce the exact same art/background cell as before. New combinations use art2 codes. Plain seeds now use the currently selected catalog. Enter art1:YOUR-SEED or art2:YOUR-SEED to reproduce the respective former seed mapping. Existing v1/v2 procedural links still redirect to the legacy picker.
- Portraits and accessories are cosmetics. Public figures are collectible illustrations rather than playable real-world identities; a candidate is fictional and appearance never changes their affiliation or vote math.

## Asset delivery and QA

- Atlases: characters.webp, characters2.webp and characters3.webp are 1254×1254 transparent 3×3 character sheets; backgrounds.webp and backgrounds2.webp are 1254×1254 two-by-two backgrounds. The renderer crops a two-pixel inset around each cell to avoid dividers.
- The native portrait cell is 418 px (414 px after inset). The 1024 px PNG download is an upscale, not native high-resolution illustration. These assets prove the POC direction; final art needs high-resolution masters and compatible individual layers.
- All new art is AI-generated draft illustration based on the user-supplied concept board, preceding assets and approved interview reference. These are review assets; public figure likeness, marks and source-art rights require review before commercial release or minting. No rarity or NFT launch approval is implied.
- QA: the shared Canvas renderer rendered all 1,368 current looks at 320 px, with unique pixel hashes and every alpha channel opaque. Sixteen layered PNGs were rendered and decoded at the 1024 px export size, and their contact sheet visually reviewed. Model and simulated DOM/controller tests cover independent trait selection, old codes, constrained signature outfits, mode switching, exports, failed image loads, and optional game portrait import. An actual desktop/mobile browser session still needs verification.
- To repeat the pixel-level audit, install the optional Canvas dependency (`npm install --no-save @napi-rs/canvas`) and run `node tools/verify-pfp.cjs`. Normal `npm test` has no external dependency.

## Separate creator and game

`index.html` does not contain campaign state or mechanics. It previews square/circular avatars, saves a square PNG, and provides shareable `#c=art3-…` links. The optional **Use this portrait in the game** link passes only a cosmetic code to `game.html`. The game starts and plays without artwork and has no dependence on selected traits for affiliation, pledge or vote math. No account, minting, rarity enforcement, or blockchain is implemented.

Run the local HTML demo via a static HTTP server, then open index.html or game.html separately. Run npm test for the model and controller tests. The procedural prototype remains behind legacy-character-picker.html.
