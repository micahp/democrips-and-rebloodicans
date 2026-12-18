# Texas multiplayer pilot

## Play

Start the repository using the regular `npm start` command. Create a citizen from the character picker or sign into an existing account. Navigate to **Texas election** from the citizen page. This is a single persistent election on the same server, with a real clock, one ballot per eligible account, and a shared treasury.

For a fast local rehearsal, use a fresh database and shorter phases. Never apply this to the main data directory.

```sh
DR_DATA_DIR="$(mktemp -d)" DR_TEST_ELECTION_SECONDS=120 npm start
```

Open the app in three independent browser profiles. Create three citizens during the first two minutes after the first authenticated visit to the election. Register candidates, wait for the voting phase, vote, wait for the result, then have the winner fund a project during the term. The configured phase durations persist with the race, even on restarts. The default durations are 2 days, 5 days and 7 days; the accelerated mode sets all three to the same number of seconds.

## Runtime evidence

The HTTP integration test uses a controlled server clock and three eligible citizens plus a late registrant. It tests the cutoff, secret ballots, duplicate vote rejection, restart, unique winner, unauthorized spending, overdraw, duplicate spending, job reward retry, term expiration, tie and no-vote cases.

The mobile browser test exercised three separate browser contexts against the actual Node/SQLite server. It created accounts via the UI, filed candidacies, voted, refreshed after polls closed, enacted a budget decision, and completed a newly available shift as another citizen. The screenshots capture the server-backed UI with an accelerated clock and fictional test accounts.

![Governor's view after funding the night buses](images/texas-live-governor.jpg)

![Citizen's view after working a funded shift](images/texas-live-citizen.jpg)

## Limits

The pilot is single-state, single-election and first-past-the-post. Funding is an irreversible pilot action and project effects persist past the term; no next-election rollover, removal process, crew treasury, business ownership or account anti-Sybil protections yet. Account IDs are fictional; the app has no real voting, real-money balance or NFT eligibility. One account may have several sessions and one person may still create several accounts; a controlled invited test group is appropriate.

No public hosting or live invited-player season has been verified. The earlier static visual prototype remains at `/texas-election.html`, separate from the server-backed `/texas.html`.

Reproduce the browser smoke test with Python Playwright and Chromium installed:

```sh
CHROMIUM=/path/to/chromium python tools/check-texas-browser.py
```

Set `DR_SCREENSHOT_DIR` to capture the two runtime views. The test creates and removes its own temporary database.
