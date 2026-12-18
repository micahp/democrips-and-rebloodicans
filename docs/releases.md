# Releases users can actually use

Starting point: 28962dba041510f3e20948f358095a346fe0f113. The approved atlas cells, code versions, and 288 combinations are unchanged. Ship vertical slices and let the artist scale from the same catalog.

| Release | User outcome | Completion evidence |
|---|---|---|
| 1. Creator and guest game | Customize and download a PFP, share a URL, save a collection, register in Texas, earn the first $100 | Same code restores same appearance; selected portrait crosses into game; guest cash survives refresh |
| 2A. Testnet collection | Mint an approved edition from a real wallet and view ownership | Real testnet transaction and receipt; metadata/PNG resolve from pinned storage; transfer appears in both wallets |
| 2B. Persistent account | Sign in on another device and restore citizen, appearance and balances | Two-device runtime test; authoritative ledger, retries and concurrent actions cannot duplicate rewards |
| 3. Daily economy | Choose between jobs and build toward the first business | Earn/spend transaction history; business pays documented income once per interval |
| 4. Crews and contested elections | Join a crew, register a candidate, vote in Texas | Two or more players, a real shared ballot, one eligible vote each, reproducible count, tie and succession rules |
| 5. Government | An elected governor allocates a treasury | Visible, bounded costs and public records; no overdraw or unapproved changes |
| 6. Optional conflict and expansion | Compete over territory and ultimately additional states | Measure retention and scarce population; model permanent loss and succession before enabling it |

Release 1 is a **guest prototype**, suitable for PFP creation and local play. Release 2A should proceed alongside 2B. Do not wait for the game or the production art drop to exercise the testnet flow. Chain, edition policy, pricing and production permissions remain open. Incoming art can be tested without real payments.

## User stories and acceptance criteria

### Release 1: portrait and first job

As a visitor arriving from a social media illustration, I want to see all approved base and special portraits without guessing that there are more below the first row.

```gherkin
Given I open the illustrated character creator on a phone
Then I see the nine-portrait roster near the top of the page
And the roster contains all six base characters and all three special portraits
When I open Customize or change a trait
Then the roster stays visible and the currently selected identity remains highlighted
And each special portrait offers only the illustrated traits available to it
```

As a visitor arriving from a social media illustration, I want to customize and export a portrait without an account or wallet.

```gherkin
Given I select a portrait, outfit, headwear and background that exist in the catalog
When I download the PNG or share the portrait URL
Then the export and restored URL represent the same versioned portrait
And neither action creates an NFT
```

As a creator, I want my selected appearance to be available when I play, and my character's resources to survive a change of appearance.

```gherkin
Given I have saved a portrait and registered a fictional Texas citizen
When I complete a shift and reload the game
Then I retain 100 fictional dollars and two of three energy
When I select a different valid portrait
Then my citizen name, affiliation, cash and energy remain unchanged
```

```gherkin
Given I have used my three energy on the current UTC day
When I try a fourth job
Then I cannot earn additional cash
When I return on the next UTC day
Then I regain three energy
```

These guest rules trust the browser clock and storage. They are for playtesting and must never control shared balances, mint eligibility, payouts or ownership.

### Release 2A: turn artwork into a collectible

As an artist or operator, I want a repeatable batch preparation workflow before activating a collection.

1. Open the creator, choose a look and export its collectible draft JSON. It contains the rendered PNG as a data URI, canonical trait attributes and the catalog revision. The displayed 1024px image is upscaled from the atlas cell.
2. Prepare an isolated batch with:

   ```sh
   node tools/prepare-collection.js /tmp/dr-batch first.draft.json second.draft.json
   ```

3. Review the image files, metadata and manifest. Paths are relative; images and metadata carry SHA-256 hashes. Duplicate code/image or a different catalog revision is rejected. The batch rejects obvious malformed PNG headers/trailers and noncanonical dimensions, but does not establish that arbitrary imported bytes depict the declared traits. Review composites visually or render them from trusted masters in the production pipeline.
4. Before publishing, replace relative image references with immutable uploaded URIs, verify downloads against the image hashes, then hash the finalized metadata. The operator workflow now verifies pinned bytes and supports explicitly deploying a testnet-only contract; no live deployment or storage pinning has occurred. See [testnet pilot instructions](testnet-pilot.md).

```gherkin
Given an edition prepared from rights-cleared artwork and a deployed testnet contract
When a tester connects a wallet and mints
Then a successful receipt identifies the collection and token ID
And its token metadata resolves to the exact reviewed PNG
When the tester transfers the token to a second wallet
Then ownership and gallery display update after confirmation
And a game citizen keeps its fictional identity regardless of who holds a portrait
```

### Release 2B: persistent account and game

```gherkin
Given the same authenticated citizen on two devices
When both devices submit the same job request ID
Then the server records one reward and one energy debit
And both devices see the same resulting balances
Given the client loses its connection after submission
When it retries with the original request ID
Then the server returns the prior result without another debit
```

Before live minting: exercise rejection, disconnect, duplicate submission, wrong-chain and failed transaction UI, and obtain an independent contract review. Testnet drafts have no production sale authorization.

## First pilot

Use a small invited group and real phones. Measure creator exports and repeat game visits separately. Ask whether visitors share their portrait or return to play. Avoid increasing the collection supply or introducing paid permanent-risk game actions until there is evidence for them. See [pilot](pilot.md) for multiplayer experiment targets.

## Verification status

The original procedural and illustrated model/controller tests and the new collection, guest-game and batch tests run under Node. A full browser and device test with the actual web assets is still required. Browser storage is local to an origin. Shareable links work when the same code is hosted on a reachable static site. These steps are not a production deployment.

## Release 2 implementation checkpoint

The persistent account is implemented with SQLite and tested across two HTTP sessions and a server restart. The testnet-only ERC-721 contract is tested on a local EVM, including mint and transfer. Neither the public account service nor an actual Base Sepolia contract is deployed. Live testnet receipt, actual pinned art, browser/wallet device checks and a public HTTPS pilot remain acceptance gates. No approved atlas or character code changed.

## Texas election and government pilot implementation

The shared Texas race now runs on the persistent citizen service at `/texas.html`. A single race starts on the first authenticated visit. Two days of candidacy registration precede five days of voting, followed by a seven-day term. Eligible accounts are fixed by the registration cutoff. Ballots are private until counting (the voter can see their own choice), and duplicate submissions cannot change a ballot. A tie or zero turnout leaves the treasury in caretaker status. Only a uniquely elected governor may allocate the $100,000 treasury during the term.

Candidates choose a promise from three projects. Enacting a project permanently unlocks a new job for citizens, subject to the existing daily energy limit. Funding and rewards are stored in SQLite and cannot be duplicated through retries. A public spending ledger is visible to signed-in citizens. The existing character picker, minting infrastructure and guest game remain independent.

See [Texas multiplayer pilot](texas-pilot.md) for limitations, verification and local playtest instructions.
