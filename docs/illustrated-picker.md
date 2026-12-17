# Illustrated PFP picker — art2

The concept board in art/concepts/traits.png is the visual target. The default picker assembles imported high-detail, cel-shaded illustration assets into downloadable PFPs rather than drawing procedural avatar faces.

![Current gallery](../art/illustrated/expanded-preview.jpg)

[All 27 foreground variants](../art/illustrated/variants-preview.jpg)

## Catalog

Nine portrait identities, three foreground variants each (plus three MAGA-cap variants for the three suit identities, one per outfit), eight independent backgrounds: 288 distinct rendered looks.

| Identity | Variant A | Variant B | Variant C | Variants D–F |
| --- | --- | --- | --- | --- |
| Obama | Navy suit | Track jacket | Gray hoodie | Each outfit + red MAGA cap |
| Braids | Navy suit | Track jacket | Gray hoodie | Each outfit + red MAGA cap |
| Wavy hair | Navy suit | Track jacket | Gray hoodie | Each outfit + red MAGA cap |
| Mustache | Red flannel | Canvas jacket | Flannel + red MAGA cap |
| Brunette | Denim shirt | Cream blazer | Denim + red MAGA cap |
| Trump | Navy suit / red tie | Black golf polo | Suit + red MAGA cap |
| Ginger | Olive work shirt | Charcoal hoodie | Work shirt + red MAGA cap |
| Silver blonde | Navy blazer | Rose sweater | Sweater + red MAGA cap |
| Ye / interview | Masked racing jacket and orange net | Masked black hoodie | Masked black bomber |

Backgrounds: Capitol, palm sunset, city overpass, desert sunset, broadcast studio, small-town main street, courthouse, Texas flag.

The interview portrait references the submitted editorial frame in art/editorial/interview.png, with its black full-face mask, racing jacket, orange net and broadcast background. The draft uses original styling without reproducing the jacket or broadcast logos.

## Picker behavior and compatibility

- The complete roster stays above the Choose/Customize tabs: three special portraits (Obama, Trump, Kanye/Ye) and six original base characters (Braids, Wavy hair, Mustache/rustic man, Brunette, Ginger/young redhead, Silver blonde). The compact three-column gallery remains visible while customizing. A selected face stays highlighted after changing outfit, headwear or background. Every identity exposes only its existing illustrated combinations; the public figure portraits do not require identical traits. The old procedural picker is a separate prototype, not the illustrated roster.
- The foreground is a preillustrated face/outfit/headwear variant with transparent alpha. It is not yet a fully independently swappable face, neck, hair, garment and hat layer. Eight identities offer an actual MAGA cap variant (characters4 row 0 adds the cap over the three suit identities). Selecting a cap with an unsupported outfit switches to the compatible illustrated outfit and reports the correction. Changing to an incompatible outfit removes the cap. The Ye portrait is intentionally masked in all three variants.
- The code provides a validated catalog, asset manifest, versioned indices and deterministic selection. All existing art1 codes still reproduce the exact same art/background cell as before. Combinations added with the expanded catalog use art2 codes; the three fourth-look cap cells use art3 codes. Plain seeds now use the expanded catalog; enter art1:YOUR-SEED to reproduce the previous 36-look seed mapping. Existing v1/v2 procedural links still redirect to the legacy picker.
- Portraits and accessories are cosmetics. Public figures are collectible illustrations rather than playable real-world identities; a candidate is fictional and appearance never changes their affiliation or vote math.

## Asset delivery and QA

- Atlases: characters.webp, characters2.webp and characters3.webp are 1254×1254 transparent 3×3 character sheets; characters4.webp holds the nine cap cells for the suit identities (row 0: suit + cap, row 1: track jacket + cap, row 2: hoodie with hood down + cap). backgrounds.webp and backgrounds2.webp are 1254×1254 two-by-two backgrounds. The renderer crops a two-pixel inset around each cell to avoid dividers.
- The native portrait cell is 418 px (414 px after inset). The 1024 px PNG download is an upscale, not native high-resolution illustration. These assets prove the POC direction; final art needs high-resolution masters and compatible individual layers.
- All new art is AI-generated draft illustration based on the user-supplied concept board, preceding assets and approved interview reference. These are review assets; public figure likeness, marks and source-art rights require review before commercial release or minting. No rarity or NFT launch approval is implied.
- QA: all 288 variant/background combinations rendered successfully with the same drawImage rectangles used by the picker, yielding distinct opaque 1024×1024 PNGs (the 72 cap combinations included, inspected in square and circular crops at phone size). The presets were inspected in square and circular crops. Automated model and simulated DOM/controller tests cover code compatibility, constrained headwear/outfit changes, gallery selection, download arguments and failed image loads. An actual browser session still needs manual verification.

Run a static HTTP server, then open index.html for the separate creator. Save, copy a URL, export a PNG or collectible draft, and open game.html with a selected portrait. Saved looks are device-local previews. The draft JSON embeds the rendered PNG and catalog code. See [release plan](releases.md) for batch preparation and scope. Run npm test for the model and controller tests. The procedural prototype remains behind legacy-character-picker.html.

