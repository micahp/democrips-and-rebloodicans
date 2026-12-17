# Democrips & Rebloodicans

*The game is real.* — working tagline

Who gets in the room? Who pays for the campaign? Who lives with the decision?

An illustrated political satire project inspired by Kendrick Lamar’s **Hood Politics**. The feed puts historical photographs in conversation with the news. The portraits let people wear their politics, or confound expectations. The game asks how far an ordinary voter can go in a country where parties operate like rival syndicates.

[Editorial archive](docs/editorial.md) · [Art direction and handoff](docs/art.md) · [Character kit](docs/characters.md) · [Game design](docs/game.md) · [Pilot and open decisions](docs/pilot.md)

![Masked interview, illustrated from the submitted frame](art/editorial/interview.png)

## Main stylistic reference

![Main stylistic reference: trait system and character concept](art/concepts/traits.png)

## Start here

Download or clone this repository, then serve it with a static HTTP server (the [picker docs](docs/illustrated-picker.md) call for a static HTTP server). For example, `python -m http.server 8000` from the repository folder, then open http://localhost:8000/index.html. Choose or customize a portrait, download it, save it to your local collection, and open [the game](game.html) with your selection. Register a fictional Texas citizen and earn in-game cash from daily jobs. [Campaign practice](campaign.html) preserves the original four-turn election. `npm test` runs the checks.

![Nine illustrated portraits from the current PFP picker](art/illustrated/expanded-preview.jpg)

The [illustrated character picker](docs/illustrated-picker.md) has nine portrait identities, 36 illustrated outfit/headwear variants and eight backgrounds (288 combinations). The [legacy procedural character kit](docs/characters.md) remains available separately.

The creator and guest citizen persist on the same browser using local storage. Campaign practice resets on reload. There is no server-side account, wallet, actual mint, shared economy or cross-device ownership. See [release plan and acceptance criteria](docs/releases.md) for the path from the working guest release to testnet minting and multiplayer.

The archive includes third-party reference material and AI illustrations. Inclusion records the creative process. It grants no commercial rights to source images, likenesses or marks. Check attribution, usage rights and context before distribution or minting.


