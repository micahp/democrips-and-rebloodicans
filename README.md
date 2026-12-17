# Democrips & Rebloodicans

*The game is real.* — working tagline

Who gets in the room? Who pays for the campaign? Who lives with the decision?

An illustrated political satire project inspired by Kendrick Lamar’s **Hood Politics**. The feed puts historical photographs in conversation with the news. The portraits let people wear their politics, or confound expectations. The game asks how far an ordinary voter can go in a country where parties operate like rival syndicates.

[Editorial archive](docs/editorial.md) · [Art direction and handoff](docs/art.md) · [Character kit](docs/characters.md) · [Game design](docs/game.md) · [Pilot and open decisions](docs/pilot.md)

![Masked interview, illustrated from the submitted frame](art/editorial/interview.png)

## Start here

Serve the repository over HTTP (for example, `python -m http.server 8000` from the checkout). Open [index.html](index.html) for the standalone character creator. Choose a background, face, outfit, headwear and eyewear, then export the image or share the code. [game.html](game.html) is a separate fictional Texas election demo; a portrait is optional.

![Actual runtime combinations using independently illustrated heads, garments, hats and glasses](art/modular/preview.jpg)

The [character creator](docs/illustrated-picker.md) has two catalogs: 1,152 combinations of independently selectable illustrated layers, and 216 signature portrait variants preserved from the previous picker. Signature portraits include Obama, Trump, the masked Ye interview look, and other character identities. The [legacy procedural prototype](legacy-character-picker.html) remains an archive.

Run `npm test` for model and controller tests. The local election prototype still uses a simulated opponent and resets on reload. Multiplayer, persistence, permanent loss, blockchain and payments remain design work.

The archive includes third-party reference material and AI illustrations. Inclusion records the creative process. It grants no commercial rights to source images, likenesses or marks. Check attribution, usage rights and context before distribution or minting.


## Main stylistic reference

![Main stylistic reference: trait system and character concept](art/concepts/traits.png)
