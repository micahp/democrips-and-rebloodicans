# Release 2: persistent citizen and testnet collection

## Run the usable local pilot

Node 22.13+ (24 recommended). Run `npm ci`, `npm test`, and `npm start`. Visit http://127.0.0.1:8000/ and choose a portrait. In the guest game follow **Play with a persistent account**. Create a fictional citizen, save the single recovery code privately, work a shift, then sign in with that code in a separate browser session. The server persists cash and energy in `.data/accounts.sqlite`; the account does not import guest balances or grant ownership. The ledger enforces three jobs per UTC day and idempotency by job UUID. No real-money economy.

Run the same server behind HTTPS to test on multiple devices. Set `APP_ORIGIN` to the exact public HTTPS origin, `HOST` and `PORT` for the reverse proxy and `DR_DATA_DIR` to a durable writable volume. Never expose the SQLite directory or secrets. Before inviting the public, configure backups, edge throttling, monitoring, account recovery/revocation policy and abuse controls. The current single-node server has basic in-memory peer rate limiting and no production account recovery beyond the bearer recovery code.

## Testnet only

Default chain: Base Sepolia (84532), provisional, not a production chain decision. ERC-721 uses pinned OpenZeppelin dependencies. Testnet mint is free apart from network test gas, first-come-first-served per configured edition. There is no sale, token reward, gameplay entitlement or wagering. All portraits are cosmetic. The owner configures editions before a permanent lock; one token per portrait code; minting stays closed until lock. Standard ERC-721 transfer changes wallet ownership independently of citizen identity. The deployment CLI and browser pilot accept at most 100 editions.

1. Review rights-cleared artwork and export collectible drafts from creator. Keep the existing portrait codes and artwork unchanged. Prepare the offline batch:
   ```sh
   node tools/prepare-collection.js /tmp/dr-batch first.draft.json
   ```
2. Visually review the 1024px rendered PNG and staged metadata. Upload the PNG to an IPFS pinning service and record its immutable `ipfs://...` URI. Generate the exact final metadata bytes:
   ```sh
   node tools/verify-pinned.js metadata /tmp/dr-batch art1-000 /tmp/final.json ipfs://IMAGE_CID
   ```
3. Pin that JSON without altering bytes. Create a local bindings JSON array containing `code`, `imageUri`, and `metadataUri` for each staged edition. Verify the actual downloaded bytes:
   ```sh
   node tools/verify-pinned.js verify /tmp/dr-batch bindings.json /tmp/verified.json
   ```
   Optional `IPFS_GATEWAY` specifies a trusted HTTPS gateway URL ending in slash. This is a content check, not rights clearance or proof of pin longevity.
4. Get an independent contract review and use a dedicated funded **testnet-only** deployer. Set `BASE_SEPOLIA_RPC` and `TESTNET_PRIVATE_KEY` securely in the operator environment, never in git, a command shared in chat, or the public frontend. The explicit command re-verifies pinned bytes, deploys, configures and locks the collection, then writes a new config file:
   ```sh
   node tools/deploy-testnet.js /tmp/dr-batch bindings.json /tmp/mint-config.json --confirm-testnet
   ```
   If interrupted, inspect the printed deployment address and chain before retrying. Do not blindly redeploy. Copy the confirmed public config into `mint-config.json` only after verifying network and deployed address. The committed config has a null address and disables transactions.
5. On a wallet-enabled browser, open Mint. Connect, switch to Base Sepolia, choose an edition, mint, confirm the receipt, inspect pinned metadata, and transfer to a second test wallet. Verify both balances and owner after confirmation. Check rejection, disconnect, wrong chain, pending/failing transaction and duplicate mint. A live receipt and actual verified art are required before calling 2A complete.

## Evidence / remaining gates

Local automated evidence includes an actual Ganache EVM deployment, mint receipt, immutable metadata URI, duplicate mint prevention and ERC-721 transfer, plus HTTP account tests with two independent cookies, retry, energy cap, UTC reset and server restart. IPFS verification uses a deterministic fixture instead of live gateway bytes. No funded wallet, live contract, pinned production art, hosted service, real mobile wallet or actual browser rendering was verified. No real funds or NFT sale authorized. Full browser/mobile QA, public service setup, content rights and independent security review are outstanding.
