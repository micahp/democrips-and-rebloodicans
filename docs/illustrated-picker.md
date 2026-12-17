# Illustrated PFP picker — art1

The concept board in art/concepts/traits.png is the visual target. Unlike the earlier procedural prototype, the default picker renders imported, high-detail cel-shaded illustrated assets.

- 3 face identities × 3 illustrated outfit variants × 4 independent backgrounds = 36 valid looks.
- The foreground is intentionally a preillustrated face/outfit variant with transparent alpha. It is not a separately swappable face, neck, hair and garment layer. This is a baseline to prove desirability before asking artists for modular masters.
- Both atlases use fixed square tile coordinates; the renderer crops cell edges to remove dividers. The source atlas cell is 418 px; PNG download is upscaled to 1024 px, not native 1024-xl artwork.
- AI-generated draft art based on the user-supplied concept board. These are review assets, not cleared commercial mint assets; public-figure likeness and artwork rights require review before minting.
- Face/outfit/background choices are cosmetic and independent of the campaign. No rarity or minting promise is made. Codes art1-XYZ reproduce the exact asset indices. Existing v1/v2 links route to the archived procedural picker.
- Expand the catalog by importing real artwork and revising the catalog/atlas format with a new version when necessary. Do not use a new procedural face generator to add more art. Next phase needs higher-resolution original layered artwork, cropped and aligned headwear and accessories, collision testing, and review of likenesses.

Run the existing local HTML demo via a static HTTP server; the main index opens the illustrated picker. Run node --test tests/*.test.js for model tests. The old art generator is kept on the legacy page.
