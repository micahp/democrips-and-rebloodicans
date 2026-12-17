# Illustrator handoff

## Main style reference

![Main style reference: trait system and character concept](../art/concepts/traits.png)

This board is the main stylistic reference. New art should match its outline weight, flat cel-shaded color, and trait system. Where other boards or frames disagree with it, this one wins.

## Style era: early 3D Grand Theft Auto

Target the cover and loading-screen art of GTA III, Vice City, San Andreas,
Liberty City Stories and Chinatown Wars. Not GTA IV, V or VI.

### Is
- Comic-book illustration: heavy black ink outline that tapers, thin inner
  lines for eyelids, nose, lips, ears and neck.
- Flat color fills with hard 2–3 tone shadows that follow real bone
  structure (cheekbone, jaw, brow, eye sockets). No soft gradients.
- Slightly exaggerated faces with real proportions; each character reads
  as a specific person, not a recolored template.
- Low camera, chin up, eyes lowered; face fills about half the frame.
- Warm skin with orange shadows; clean, saturated clothing.
- One strong palette per scene (neon sunset, warm sepia, gritty city),
  with a nameable background: Capitol, palms and skyline, Texas flag,
  main street.

### Is not
- The painted IV/V/VI look: soft gradients, photoreal lighting, fine
  rendered detail.
- Geometric avatars built from shapes, single stroke width, symbol
  features, flat empty backgrounds (our feat/character-traits attempts).

### Reference
- Main style reference: art/illustrated/ and art/concepts/traits.png.
- Original work only: no Rockstar art, logos or the GTA wordmark font.

### Open questions for the trait system
- art/illustrated/ bakes each outfit into the portrait, so nothing swaps
  as a layer yet. Decide whether traits are separate layers drawn in this
  style, or whole portraits per variant.
- Real likenesses need a rights review before minting.
## Early references
the art direction is based on gta vice city/ Chinatown Wars era gta graphics

<img width="300" height="340" alt="image" src="https://github.com/user-attachments/assets/42fc569d-7ee9-4e6f-ac33-6704981af5fe" />
<img width="460" height="242" alt="image" src="https://github.com/user-attachments/assets/c36f3e8a-b875-41c6-9889-6201ee8e801c" />
<img width="240" height="309" alt="image" src="https://github.com/user-attachments/assets/e8684b92-a218-4ce9-a3c1-b38678445854" />




## Example frame

![Approved interview benchmark](../art/editorial/interview.png)

The thick dark lines. this is a distinct style people can remember and identify with doing crime lol. so it's just natural to use for a project like this. 

For editorial work, keep the original crop, gesture, cast and objects. Draw a variable heavy outer contour, fewer interior lines and angular shadow masses. Use two or three values per material. Reserve saturation for the detail that makes the picture recognizable. Leave dramatic lighting in the room where it happened. Compare the [five pairs](editorial.md) at phone size.

For general artwork, match the main style reference above.

## Supporting concept boards

| Ensemble and tone | Trait library | Portrait range |
|---|---|---|
| ![Lineup](../art/concepts/lineup.png) | ![Trait library](../art/concepts/library.png) | ![Portrait range](../art/concepts/range.png) |

Use these for information and variety only. They do not set the style. The main style reference above sets the finish. Occupation labels, rarity and faction stereotypes on the boards are exploratory.

## First portrait delivery

Draw one ordinary person three ways. Keep the face, gaze and expression fixed while changing a work shirt into a suit, then adding a campaign hat. Reuse the same hat on a second face. Send the four composites together before drawing dozens of new heads.

Proposed template for this test: square 2048 px, sRGB, chest up, straight ahead, eyes near 42% from the top. Check hats inside a circular crop. Leave the portrait free of nameplates, UI and rarity borders. Keep political text on the object. The temporary portraits vary in eye height and grain. Do not trace their geometry.

| Back to front | Examples | Fit check |
|---|---|---|
| Scene | water tower, port cranes, courthouse, block, ranch, flat color | Keep contrast behind eyes low |
| Rear hair and body | curls, locs, long hair, neck, ears | Rear hair behind collar |
| Face | jaw, nose, skin, age, expression, brow, beard | Preserve identity across outfits |
| Clothing | flannel, hoodie, union shirt, pinstripes, track jacket, blazer | Mask neckline and lapels |
| Jewelry | hoops, pearls, chain, bolo, cross | Fit neckwear to collar |
| Front hair and glasses | braids, buzz cut, bun, aviators, readers | Align temples to ears |
| Headwear | MAGA cap, union cap, cowboy hat, bandana | Supply compressed hair mask |
| Signals | vote pin, campaign button, flag, protest graphic | Attach to garment, keep removable |

A hat cannot overwrite ideology, party membership, wealth or eligibility. Test a chain over pinstripes and a red cap on an independent. Check hair under hats, earrings at jawline and chain intersections. Reject combinations that require manual nudges on every export.

## Incoming batch

1. Stage proposed work under `art/incoming/<batch>/` locally. Keep private or uncleared material outside this public repo.
2. Include editable layered masters in the artist archive and aligned transparent PNG layers with identical bounds. Export a flat square PNG for each approved look.
3. Record stable ID, creator, source or generation method, rights status, visible traits, crop and revision. Use descriptive IDs such as `denim`, never party or job as a foreign key.
4. Put approved portraits in `art/portraits/`. Change the image paths and alt text in index.html. Keep historic placeholders available for comparison. Check 48 px circles, full tiles and mobile layout.
5. Keep the same ID in saves when replacing art. An illustration change must leave simulation results unchanged.

The three temporary portraits are AI-generated composites. A first set of modular layers and proposed rarity weights is in the [character kit](characters.md), staged as `art/incoming/character-kit-01/` for review. A separate one-of-one public figure series (Obama, Clinton, Trump, Netanyahu and others) remains a proposal requiring rights review. Keep the playable identity fictional and independent of the portrait.
