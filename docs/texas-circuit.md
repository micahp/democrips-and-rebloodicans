# The Texas Circuit

Open [road.html](../road.html) in a browser or serve it with npm start. This isolated solo prototype stores progress in localStorage. It has no wallet, payments, account write or election dependency. The server-backed election remains on texas.html.

![State map](images/texas-circuit.png)
![Alief](images/texas-alief.png)

The design uses real Texas names alongside local nicknames. All players open in Alief, Houston. At 3 respect choose Austin or Dallas. At 8 respect open the remaining city. The nine jobs offer a $60 tradeoff for two extra respect. Buying a business requires completing its local job. It accrues once per full 24 hours up to seven days, and six energy refreshes at UTC midnight. Travel is free. The schematics compress geography for readability. The public build uses original synthesized audio. No recorded commercial game sounds are included.

## What to measure

Can a new player choose a route and buy a business without help? Can they explain their tradeoff? Compare the two routes and ask what brought them back the next day. Current repeatable jobs can be farmed, and higher payouts may make some options obsolete. Test this before adding more territory.

Potential shared layer: pool optional contributions toward a neighborhood event. Solo jobs should always pay even if no one else contributes. Local saves are editable and must never be imported as trusted rewards. A shared release needs server-side purchases, income timestamps and energy reconciliation with the existing shift system.

## Map art direction

Use the full-color Texas atlas in art/illustrated/texas-atlas.webp. Each city needs a distinct silhouette, bold black freeway hierarchy, irregular white parcels, saturated green open space and blue water. Preserve Houston’s loop, bayou and docks, Austin’s winding river, and Dallas’s floodplain and lake. Keep mission icons independent and verify their positions at 320 and 393 CSS pixels. Avoid tiled rectangular grids, beige highways and generic circular badges. This is stylized game geography, not street navigation. Font licenses are in texas-font-licenses.txt.

## Houston expansion

[Map builder handoff](houston-map.md) · [Location inventory](houston-locations.csv)
