# Democrips & Rebloodicans

*The game is real.* — working tagline

Who gets in the room? Who pays for the campaign? Who lives with the decision?

An illustrated political satire project inspired by Kendrick Lamar’s **Hood Politics**. The feed puts historical photographs in conversation with the news. The portraits let people wear their politics, or confound expectations. The game asks how far an ordinary voter can go in a country where parties operate like rival syndicates.

[Editorial archive](docs/editorial.md) · [Art direction and handoff](docs/art.md) · [Character kit](docs/characters.md) · [Game design](docs/game.md) · [Pilot and open decisions](docs/pilot.md)

![Masked interview, illustrated from the submitted frame](art/editorial/interview.png)

## Main stylistic reference

![Main stylistic reference: trait system and character concept](art/concepts/traits.png)

## Play the Texas election

The [server-backed Texas election](texas.html) supports candidacies, shared ballots, a governor, public spending and jobs unlocked by state funding. Use the existing citizen account to join. [Pilot setup and runtime screenshots](docs/texas-pilot.md).

## Texas election preview

[Open the interactive preview](texas-election.html) (standalone HTML; also available at `/texas-election.html` when running the server). Choose a candidate, view the simulated result, and try the governor's budget decision. This demo uses fictional sample votes and treasury amounts with a predetermined winner. It does not update the persistent game or blockchain.

![Texas election mobile preview](docs/images/texas-ballot.png)

## Start here

Clone this repository, run `npm ci` with Node 22.13+ (Node 24 recommended), then `npm start` and open http://127.0.0.1:8000/. The static creator and guest game also work with a static HTTP server. Choose or customize a portrait, download it, save it to your local collection, and open [the game](game.html) with your selection. Register a fictional Texas citizen and earn in-game cash from daily jobs. [Campaign practice](campaign.html) preserves the original four-turn election. `npm test` runs the checks.

![Nine illustrated portraits from the current PFP picker](art/illustrated/expanded-preview.jpg)

The [illustrated character picker](docs/illustrated-picker.md) has nine portrait identities, 36 illustrated outfit/headwear variants and eight backgrounds (288 combinations). The [legacy procedural character kit](docs/characters.md) remains available separately.

The creator and guest citizen persist on the same browser using local storage. Campaign practice resets on reload. The [persistent account pilot](account.html) stores fictional citizens and daily job rewards in SQLite; a recovery code signs in on another device using the same server. The [testnet mint page](mint.html) is disabled until a verified batch is deployed to Base Sepolia. No public deployment, live token or production sale exists yet. See [operator instructions](docs/testnet-pilot.md). See [release plan and acceptance criteria](docs/releases.md) for the path from the working guest release to testnet minting and multiplayer.

The archive includes third-party reference material and AI illustrations. Inclusion records the creative process. It grants no commercial rights to source images, likenesses or marks. Check attribution, usage rights and context before distribution or minting.


