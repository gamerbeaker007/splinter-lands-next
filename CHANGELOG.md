# Changelog

All notable changes are documented here.
Format: `## [vX.Y.Z] - YYYY-MM-DD` followed by categorized entries.

> **Historical functionality** (player deed tracking, resource production analytics,
> region overview, planning tools, player efficiency, market insights, card collection)
> is described in separate posts on PeakD. Starting from v1.0.0 all new features and
> changes will also be documented here.

---

## [Unreleased]

---

## [v2.8.0] - 2027-01-01

### Added

- Resource Overview: manage the DEC–VOUCHER pool with deposit and withdrawal actions; as with the other pools, only the part past the 30-day lock can be withdrawn.
- Post-Harvest processing now supports refined resources when a matching liquidity pool is available, with exclusions grouped by resource category.

### Changed

- Account groups can add accounts while logged in as any group member; account cards switch on click, the menu shows up to 25 accounts, and the active account name appears in the desktop top bar.
- Land Manager no longer repeats the active username; building worker and queue details use compact stacked rows, and My Queue lists individual orders with their time left or finished status and the building actions. Building actions also open the work order history of that building.
- Configure Plot places Save and Reset below its stats and shows transaction progress and HiveHub links.
- Placing a work order shows your Time Crystal balance and never lets you spend more than you own.

---

## [v2.7.1] - 2026-12-31

### Fixed

- Land Manager: renting, renewing and buying cards works again in the browser of the Hive Keychain phone app. The app could not sign the approval message because it had more than one line, and ended with "Request timeout".

---

## [v2.7.0] - 2026-12-31

### Changed

- Land Manager: card listings for renting and buying are now requested with your Splinterlands login, both when a plan is made and when it is checked before sending. Splinterlands is closing these listings to anonymous requests.

---

## [v2.6.0] - 2026-12-31

### Added

- Alt accounts: the account menu lists your main account and up to 10 alt accounts. Choosing one asks for a Keychain signature, logs you in as that account, reloads the page and selects it as the player. With more than 10, "Switch other account" shows them all.
- Account settings: a new "Settings" option in the account menu shows your main and alt accounts. Add an alt account by signing in with it once; you stay logged in as your main account. Alt accounts can also be removed.

### Changed

- Land Manager: renting, renewing and buying cards now ask for one Keychain signature per action, however many cards it covers. The message shows what you approve.
- Land Manager: listings are checked with Splinterlands right before renting, renewing or buying. If one is gone, nothing is sent and you search again.
- When you switch accounts, other open tabs that still show the previous account ask you to reload.

### Fixed

- Land Manager: renting, renewing and buying are refused when the tab shows a different account than the one you are logged in with. Before, a tab left open after logging in with another account could rent or buy for that other account.
- Login: a successful sign-in right after a failed attempt no longer leaves the login dialog open with an error.
- Land Manager: an account without land no longer gets "Invalid response from Splinterlands API". The pages open with a notice that the account does not own any land.
- Land Manager – Production: title, totem and power core images in the Configure panel always fit their frame.

---

## [v2.5.1] - 2026-12-27

### Changed

- Land Manager – Harvest and Buildings: the per-region tooltip on a resource balance only lists regions that hold the resource; regions with 0 are left out.

---

## [v2.5.0] - 2026-12-27

### Added

- Player Overview – Work Order History: a new page with the work orders on a player's buildings, or on one plot. It shows rental fees (claimed, pending and unclaimed), the top 10 renters and top 10 buildings, the rent earned per item, rental charts, the player's own production and every order, with filters for building, plot and period (last 30 days by default). Rent is paid in the produced item, so DEC amounts are estimates at current Trade Hub prices.
- Player Overview – Deed: plots with a building link to their Work Order History.

### Changed

- Region Overview – Summary: Building Types lists every building with its number of plots per level (L1 to L5).
- Land Manager – Harvest and Buildings: the resource balances are grouped (base, magical, food, stone, refined, other and player balance), each group in its own named border.
- Land Manager – Rental Overview: shows 100 cards per page by default.

---

## [v2.4.4] - 2026-12-25

### Added

- Land Manager – Buildings: the actions menu of a building has "Open in Splinterlands", like the Production page.

### Changed

- Land Manager: plots on the Buildings, Production, Worksites and Upgrade Calculator pages (and in the alerts and dialogs that name a plot) are shown as territory letter, region, tract and plot with fixed digits, e.g. "W-095-07-100".

---

## [v2.4.3] - 2026-12-25

### Added

- Land Manager – Buildings: the work order dialog has a "Max" button next to the amount you want to receive. It fills in the most you can get from the resources in the chosen input region, after tax, transport and rent, and also respects your Cinder balance, the chosen Time Crystals and the building owner's limits.

### Changed

- Land Manager – Buildings: the work order dialog is wider, so all foods of a Mill fit in one row.

### Fixed

- Land Manager – Buildings: Refresh now also updates the resource and item balances at the top of the page, as does placing or claiming a work order.

---

## [v2.4.2] - 2026-12-24

### Added

- Land Manager – Buildings: "All buildings" can be filtered on affinity. Only the affinities among the found buildings are listed, with the number of buildings each. Not shown for food, as mills use Grain on every terrain.

---

## [v2.4.1] - 2026-12-21

### Added

- Land Manager – Upgrade Calculator: when several of your buildings can make an item, the plan now shows all of them. Choose "Split over all capable" (default, the work is divided so the buildings finish at about the same time) or "One building per item" (the one with the most PP/h), and overrule either one per item by picking a single building. The dropdown shows the food, stone and magic resource each building needs, and work order inputs are shown as icons (name on hover).
- Deed overview: building plots show their building level as a Roman numeral in the bottom-right corner of the card.

### Fixed

- Land Manager – Upgrade Calculator: work orders now use the building's food discount, and the inputs are listed per building, so you can see which building needs which food.

---

## [v2.4.0] - 2026-12-21

### Added

- Land Manager – Upgrade Calculator: Select a building and target level to create a complete upgrade plan.
- Calculates construction costs, blueprints, work orders and worksite resources, accounting for your existing balances across regions, wallet and unlocked liquidity pool positions.
- Automatically selects your fastest eligible buildings or finds rental alternatives on the market, factoring in PP, rent, queue times and recipe requirements.
- Accounts for the 10% kingdom tax and rental fees when calculating work orders.
- Estimates total upgrade time, accounting for overlapping resource collection and crafting, highlights the bottleneck and provides a dependency-ordered checklist.
- Supports editable balances, PP/h and net resource production to simulate different scenarios. Overrides are highlighted and can be reset.
- Buildings – Items Card: Displays your item balances, including blueprints, wagon kits and potions. Click to explore all craftable items, where they are made and what they are used for.

---

## [v2.3.2] - 2026-12-21

### Fixed

- Land Manager work order history: an order claimed by another player placing an order on the same building was shown as "instantly, on placing (Time Crystals)". Only orders that used Time Crystals and finished the moment they were placed are shown as instant now.

---

## [v2.3.1] - 2026-12-21

### Changed

- Player overview deed card: smaller worksite/building icon with its name on hover. Below it, small icons for the plot status, the magic element (magical plots) and the plot affinity's food and stone, each named on hover. The plot status boost (always 0% in Land 2.0) is no longer shown.

### Fixed

- Player overview deed card: the production boost icon shows for magical resources too.

### Removed

- Deed status production boosts (Land 2.0): a Shard Mine on an occupied plot no longer gets +100%, and Research Hut / Aura Lab no longer get a bonus on magical or occupied plots. Removed from the planner (status selector and production), the Land Manager configure panel and worksite buttons, and Deed Optimizations.

---

## [v2.3.0] - 2026-12-20

### Added

- Land Manager Production: "Open in Splinterlands" in each plot's action menu.
- Land Manager Production: Affinity column. Worksites show the plot's affinity food and stone; buildings show what their work orders use (food, the stone on an Artifice Assembly, nothing on a Mill).
- Land Manager Buildings: the Get resources dialog shows the saved strategy order as a chain, disabled strategies included. Click a strategy to switch it on or off, drag to reorder, then re-evaluate the plan (this plan only; the saved settings stay as they are).
- Land Manager Buildings: hovering "Free in" lists the queued orders with their end times and when the data was read.
- Building production calculator: fractional work order quantities (at least 1, up to 3 decimals, as SPL accepts).

### Changed

- Land Manager: resource pickers (swap target in the resource dialog, custom plans) are grouped into base, magical, elemental food, elemental stone and refined resources.

### Fixed

- Land Manager Production: the configure panel of a building plot now matches the Buildings page, with the foreman check and the work order PP note.

- Land Manager: opening a plot's configure panel no longer waits on the full production overview (up to a minute for the largest accounts). The region's DEC shortfall check reads only that region and loads alongside the panel.
- Land Manager: the production overview is read once in the background and shared by Harvest, Production and the alerts for 10 minutes. It is read again after Refresh, after any action, and live for the DEC power plan. Its timeout is now 3 minutes, up from 60 s.
- Land Manager: opening the settings dialog no longer swaps the whole page for a loading skeleton. Every page now uses the same owned-region list.

---

## [v2.2.2] - 2026-12-19

### Added

- count to production table

---

## [v2.2.1] - 2026-12-19


### Fixed

- Use the lightweight owned-deed summary for Land Manager region selectors outside Harvest instead of loading the full production overview.

## [v2.2.0] - 2026-12-17

### Added

- Planning → Deed Optimizations: for each of a player's worksite plots, the Net DEC per hour of every worksite the plot allows (terrain, magical element and occupied plots included), calculated with the workers staked on it now. Each plot shows its current worksite, the most profitable option and the gain per hour and per day, most-improved plot first. Keeps, castles and buildings are left out.
- Filter to show only plots that can be optimized (on by default), plus the land filter drawer from the deed overview (region, tract, plot and attributes).
- Option to leave SPS (Shard Mine) out as a target (on by default). A plot that already runs a Shard Mine still shows it as its current worksite.
- Each plot shows its rarity, terrain, plot status and (on magical plots) element as icons, named on hover. Icon links open the plot in Splinterlands, the planner or the Land Manager in a new tab. 25 plots load at a time, with more loading as you scroll.

### Fixed

- The SPS rate is calculated on the server again instead of loading the region data in the browser.
- The land filter drawer on the player pages (deed overview, region overview, Deed Optimizations) builds its options from the player's own deeds, so they are no longer empty for a player the database doesn't hold yet.

---

## [v2.1.4] - 2026-12-17

### Fixed

- Load player alerts again after Splinterlands made the inventory endpoint owner-only (401 without login): the inventory is read with your login token when you view your own account and skipped otherwise, so the title/totem alerts only show for your own account and a failed inventory read no longer breaks the other alerts.

---

## [v2.1.3] - 2026-12-17

### Fixed

- Parse and apply `ESSENCE` land ability boosts from `cards/get_details` in planner land-boost calculations, so ESSENCE bonus cards are handled correctly.
- Show the ESSENCE bountiful icon in planner land-boost output when an ESSENCE production boost applies.

## [v2.1.2] - 2026-12-16

### Fixed

- Recognise cards with Land abilities outside the land set (ElectroFox, Lumina Lightweaver) as foremen in the Land Manager configure panel, so a building they work in no longer shows "No foreman". Their abilities now also count for rental and purchase picks, the deed overview card tiles and the planner.

---

## [v2.1.1] - 2026-12-16

### Added

- Show the Land Manager loading overlay while regions, balances and mythic deeds load.

---

## [v2.1.0] - 2026-12-16

### Removed

- Totem fragment chance from the deed overview, the planner and the Land Manager mythic deeds table; keeps and castles no longer roll totem fragments.

### Fixed

- Show Trifoil Shards once on keep and castle deed cards and in the Land Manager: Trifoil already settled into the tax vault (for example by a stake change on the keep) is now added to the projected mint instead of shown as a second row.
- Allow more time for large deed collections and share simultaneous requests.
- Show loading errors separately from game alerts without duplicate messages.

---

## [v2.0.4] - 2026-12-16

### Fixed

- Allow more time to load large card collections in the browser and worker.

---

## [v2.0.3] - 2026-12-16

### Added

- Show owned deed counts and in-use and harvest-PP activity percentages on the player dashboard.

### Fixed

- Clamp negative Splinterlands resource supply values to zero so daily worker runs can continue.
- Restore player deed loading using the collection endpoint.

---

## [v2.0.2] - 2026-12-15

### Fixed

- Add status map to land deeds api call.

---

## [v2.0.1] - 2026-12-15

### Fixed

- **Login:** Restore Splinterlands authentication by sending the Keychain signature in a POST request.

---

## [v2.0.0] - 2026-12-14


## Major Release – Land 1.99 Support

This release introduces support for Land 1.99, including buildings, work orders and all new resources across the platform.

### Added

- **Buildings management** – Manage and configure buildings, monitor construction progress and track work orders directly from Land Manager.
- **Work orders** – Place work orders, check resource requirements and automatically plan transfers for missing resources.
- **New building alerts** – Get notified when buildings are ready for activation or completed work orders are ready to claim.
- **New resources** – Full support across dashboards, production rankings, resource tracking and harvest planning.

### Changed

- Updated region overviews, production statistics and resource calculations for Land 1.99.
- Improved regional DEC staking, unstaking and alert handling.
- Updated building and resource imagery.

### Fixed

- Corrected ore production, regional tax calculations and TRIFOIL production tracking.
- Improved production charts, rankings and resource supply accuracy.
- Fixed regional DEC shortfalls being offset by excess stake in other regions.

### Removed

- The legacy Planner Playground.
- Obsolete resource supply integrations.

---

## [v1.53.1] - 2026-11-30

### Changed

- **Building production and construction:** Update Runology Tower metal bar
  construction costs and the Elemental Food, Elemental Stone, and Aura recipes.

---

## [v1.53.0] - 2026-11-30

### Added

- **Production flow:** Explore resource dependencies and blueprint recipes with
  adjustable building levels and affinities, worksite details, and combined
  base-resource requirements.

---

## [v1.52.0] - 2026-11-29

### Changed

- **Building calculators:** Replace building dropdowns with uniform,
  single-select image buttons.
- **Home:** Move Buildings after Region Overview.

---

## [v1.51.3] - 2026-11-28

### Added

- **Tract analysis:** Filter deed cards by players in the selected tract
  without changing the tract statistics.

---

## [v1.51.2] - 2026-11-28

### Added

- **Region and tract analysis:** Add player dashboard links to the top player
  and tax owner lists.

---

## [v1.51.1] - 2026-11-28

### Added

- **Building calculators:** Show worker slots and base PP caps for selected
  building levels, including the effect of foreman limits.

---

## [v1.51.0] - 2026-11-28

### Added

- **Buildings:** Added an image-led overview and calculators for construction,
  upgrades, production, and blueprints, plus a worksites reference page with PP
  time estimates.

### Changed

- **Building calculators:** Clarified base vs. boosted PP, organized production
  as parameters → work order → resources → output/time, showed level-up
  work-order discounts, and limited Mill simulations to one output.
- **Navigation and imagery:** Added Buildings to the home page and menu, centered
  the home tile artwork, and used the provided blueprint image.

---

## [v1.50.0] - 2026-11-28

### Added

- **Multiple Bloodline abilities alert (low):** The player dashboard and Land
  Manager flag plots with at least two workers with the Bloodline ability.
  This is preparation for Land 1.99, not a current issue.

---

## [v1.49.1] - 2026-11-24

### Changed

- Mapped edition 24 (Reckoning) to the Conclave set so it follows the same land
  PP modifier and Conclave edition/set filtering behavior.

---

## [v1.49.0] - 2026-11-21

### Changed

- Added resource filters to conversion, supply, and Trade Hub charts and calculators.
- Added pool selection and player position summaries to Trade Hub Positions.

---

## [v1.48.0] - 2026-11-20

### Fixed

- Fixed planning prerender errors and bloodline selector warnings while options load.

---

## [v1.47.1] - 2026-11-18

### Updated

Update Dependencies (security)

---

## [v1.47.0] - 2026-11-14

### Added

- **Harvest reward replay:** Replay today's confirmed special drops from the
  Harvest All and Harvest Mythics action cards.

---

## [v1.46.0] - 2026-11-06

### Added

- **Unassigned titles/totems alerts (high):** Land Manager Alerts and the player
  dashboard flag titles and totems that are owned but not staked on a plot
  (from the player inventory's stake dates; market listings ignored).

### Changed

- **Dashboard Est. DEC Income:** Net DEC no longer includes the transfer fee on
  resource deficits.
- **Player region overview:** "Include Transfer Fee" is now off by default.
- **Player inventory:** Read once per tab (60 s memo, cleared after a broadcast),
  shared by the alerts and the Playground.

---

## [v1.45.2] - 2026-11-03

### Updated

Udpate startlight to editions

---

## [v1.45.1] - 2026-10-31

### Fixed

- **Tract Analysis selector:** Limited tract dropdown options to 1-10 (was
  incorrectly showing up to 100).

---

## [v1.45.0] - 2026-10-30

### Added

- **Admin donation totals:** The admin dashboard now shows all-time totals by
  resource/currency for land-operation and direct support donations.

### Changed

- **Admin donation tables:** Donation records now use fixed 10-row pagination.
- **Cache status:** Removed the obsolete cached-user list; cache counts describe
  the current server process.

---

## [v1.44.1] - 2026-10-30

### Fixed

- **Authority status refresh:** Clear the browser-cached authority list after
  Splinterlands confirms a grant or revoke, so Find Workers and Rental Overview
  show the updated status when navigating between pages.

---

## [v1.44.0] - 2026-10-29

### Changed

- **Faster and more reliable bulk actions:** Each batch is now sent as soon as the previous transaction is included in a Hive block, instead of relying on fixed delays or waiting for Splinterlands to catch up after every batch.
- **Improved bulk action handling:** Splinterlands results are checked at the end of the run. Failed batches no longer stop subsequent batches, and the final result clearly shows which operations succeeded, failed, or may still be pending.
- **Dynamic confirmation waits:** Actions performed on your behalf, such as rentals and purchases, now adjust their confirmation timeout based on how far Splinterlands is behind Hive.
- **Improved runtime estimates:** Bulk action confirmation dialogs now show Splinterlands' current delay and the estimated execution time (e.g., "Splinterlands is 57 seconds behind Hive. Current estimated runtime is 1 minute 20 seconds").

### Fixed

- **Hive custom JSON transaction errors:** Improved transaction sequencing prevents multiple batches from being submitted within the same Hive block, addressing the "already submitted custom json operation(s) this block" error.
- **Infinite waiting:** Fixed an issue where bulk actions could wait indefinitely if the initial blockchain status check failed and Splinterlands never recorded the transaction.
- **Rentals and purchases by several players at once:** on-behalf transactions now take turns on the shared service account, one batch per block, so concurrent requests no longer hit the per-block limit. A transaction whose broadcast reported an error is now checked directly on the Hive chain instead of waiting for Splinterlands.
- **Keychain error messages:** Blockchain errors are now displayed correctly without raw HTML or unresolved placeholders such as `${a}`.

### Added

- **Live batch progress:** Bulk actions now display execution progress, making it easier to follow longer operations.
- **Detailed execution results:** Custom Plan and other bulk actions report successful, failed, and potentially pending operations, improving visibility into partial executions.
- **Splinterlands catch-up monitoring:** Added `npm run spl:catchup` to measure how quickly Splinterlands processes Hive blocks and help calibrate runtime estimates.

---

## [v1.43.3] - 2026-10-23

### Updated

- Find Worker flow changed to net dec /day iso /hr

---

## [v1.43.2] - 2026-10-23

### Added

- Land feast edition

---

## [v1.43.1] - 2026-10-23

### Updated

- Update dependencies (CvE)

---

## [v1.43.0] - 2026-10-18

### Added

- **Land Manager - Find Workers:** Added rent and buy search flows with
  authorization status, saved default strategies, session-only search overrides,
  plot and worker cost summaries, and planner-based production estimates.
- **Storybook:** Added representative Find Workers states, including paginated
  plot results, loading and error states, authorization states, and batch-size
  controls.

### Improved

- **Land Manager - Production:** Reorganized bulk operations and Find Workers
  controls, and improved responsive plot and selected-worker result cards.
- **Land Manager - Find Workers:** Rent and buy batch settings now use matching
  sliders and enforce a maximum of 100 plots per run. Saved values above the
  maximum are capped at 100 when used.
- **Land Manager - Bulk actions:** Confirmation dialogs remain open while
  actions are being verified, show a busy state, and report completed outcomes
  using floating feedback. A new floating message replaces an older one rather
  than queueing it.

### Security release note

- **Next.js 16.4.2:** Updates from 16.3.8 to fix a Server Action denial-of-service vulnerability.
- **Cache refresh security:** Requires a configured token; returns 503 if missing and 401 if invalid.
- **Service account security:** Buy and rent operations verify player login with Splinterlands on every request.
- **Buy/rent limits:** Validates market IDs and prices, limits requests to 2,000 listings, and caps concurrency per player and globally.

---

## [v1.42.0] - 2026-10-16

### Improved

- **Reduced Server Load:** Player pages and the Land Manager now load per-player
  Splinterlands data (deeds, staked assets, balances, liquidity, collection,
  inventory, region production, stake items, market listings for planning)
  directly from your browser instead of through the server. The server no
  longer sends one batch of Splinterlands requests per visitor, which was causing rate limits
  (HTTP 429) as more people used the site.
- **Transaction Confirmation:** Polling for broadcast transactions now runs in
  the browser, and transactions already confirmed are not looked up again
  (Today panel, on-behalf rentals).
- **Login:** The Splinterlands login request now runs in the browser; the
  server only verifies the token once.
- **Caching & Reliability:** Removed the per-player server caches and their
  "force refresh" plumbing. Shared data (card details, settings, prices,
  market snapshots) stays cached on the server. All Splinterlands clients share
  one retry schedule (5s → 8m50s, `Retry-After` honoured).
- **Support Page:** Balances and validator votes load in the browser.
- **Security:** Added a Content-Security-Policy. Land Manager run logs can now
  only be written for the logged-in account (previously the server accepted any
  player name for them).

### Changed

- **Log in again once:** After this update every user must log in to the Land
  Manager once more. The session cookie is now readable by the page so the
  browser can send the token on its own Splinterlands reads.

---

## [v1.41.0] - 2026-10-14


### Added

- **New version snackbar:** Tabs left open across a deploy now show a "new version
  available — reload" prompt at the top. Builds get a per-deploy `deploymentId`
  (git SHA via the `DEPLOYMENT_ID` Docker build arg), which also enables Next.js
  version-skew protection: stale tabs hard-reload on navigation instead of hitting
  "Failed to find Server Action".

### Fixed

- **Land Manager - Harvest (Top Up Pools):** The elapsed time since the previous
  successful run now scales the pool deposit target. Shorter windows no longer
  plan a full week's resources; swap donor reserves are scaled to the same
  window's gross consumption and external-need top-up target.

### Changed

- update storybook dependencies

---

## [v1.40.0] - 2026-10-11

### Changed

- **Land Manager - Harvest reveal:** Rewards are now shown in rarity order: Labor's Luck cards first, then totem fragments from common to rare, epic and legendary.
- **Land Manager - Harvest Mythics:** Keeps and castles are now harvested in two separate steps. All keeps are collected and confirmed on-chain before any castle is collected, so a batch never mixes keeps and castles. This can mean one extra Keychain popup.

### Fixed

- **Land Manager - Harvest Mythics / Harvest All:** The reward reveal only showed drops from the first operation of each batched transaction (up to 4 operations are combined per transaction). Every operation is now looked up by its own Splinterlands transaction id (`<txId>-N`), so all totem fragments and Labor's Luck cards are revealed and recorded. Rewards on-chain were never affected; only the reveal and the stored harvest log were incomplete.
- **Land Manager - all batched actions:** Transaction verification (the green checkmarks) now checks every operation in a batch, not just the first one. A failed second, third or fourth operation is now reported instead of shown as confirmed. This covers harvest, donations, pool top-ups, process resources, custom plans, DEC stake, worksites, workers and rentals. It also fixes undercounted DEC totals for large worker purchases.
- **Land Manager - Today panel:** The day logs now store the Splinterlands id of every operation instead of only the Hive transaction id, so the Today panel checks and shows the rewards of every operation. Transaction links still point to the Hive transaction on hivehub. Runs logged before this version only show what the first operation of each transaction returned.

---

## [v1.39.2] - 2026-10-05

### Changed
- **Land Manager - Harvest (Custom Plan):** layout swap now balance before -> after then input and estimated result.

### Fixed

- **Land Manager - Harvest (Custom Plan):** Pool withdraw did not share balanced
P
---

## [v1.39.1] - 2026-10-05

### Changed

- **Land Manager - Harvest (Custom Plan):** Redesigned dialog: plan overview with saved-plan picker, inline rename, ready/skipped/signature counts, multiplier and Execute. Actions are compact rows (e.g. "Pool 100% of WOOD from Quegmoor", input → estimate) that expand into the existing editor, with search and expand/collapse all. Only the action list scrolls, so "Add action" stays in view. Calculations, plan format and transactions are unchanged.

### Fixed

- **Land Manager - Harvest (Process Resources):** The card now shows the tx status (with transaction links) after running a Custom Plan, like the other action cards.

---

## [v1.39.0] - 2026-10-04

### Added

- **Terms of Service:** Login dialog now shows "By continuing, you agree to our Terms of Service." linking to the canonical Terms of Service page hosted at `https://spl-stats.com/terms`. The Terms cover both SPL Stats and SPL Land Manager and address third-party nature, use-at-your-own-risk principles, authentication and credential handling, data storage, blockchain/marketplace risks, security, and limitation of liability.

---

## [v1.38.1] - 2026-10-01

### Fixed

- **Land Manager - Harvest (Custom Plan):** Multi-batch custom plans now use a 3.5s batch delay to better separate batches by block and avoid occasional same-block collisions that can trigger `Account ... already submitted ... custom json operation(s) this block` on larger plans.

---

## [v1.38.0] - 2026-09-28

### Added

- **Top bar:** New DEC chip showing the total DEC staked on land; hover for the breakdown (needed, in use, saved by discount, reduced by Runi, max possible and the surplus/shortfall).
- **Land Manager - Alerts tab:** Alerts moved from the main panel into their own tab. The tab title shows the number of alerts per severity (high / medium / low) and a spinner while loading.
- **Land Manager - Alerts:** The player dashboard alerts (no power, missing/no workers, negative DEC, terrain boosts, bloodline, base PP cap, Rationing Lite, finished/full, power cores) are now included alongside the Land Manager checks.
- **Land Manager - Harvest:** Harvest All and Harvest Mythics now read the confirmed SPL results and celebrate special drops — each Labor's Luck card or totem fragment grows from small to full size while spinning once into place (with replay). Storybook stories simulate both actions.
- **Land Manager - Alerts:** Every alert is categorised as high (error), medium (warning) or low (info), and offers its direct action (feed workers, fix grain deficit) or a link to where it can be resolved, plus an expandable details view.

### Updated

- **Side bar:** Tooltips on the menu items while collapsed; the menu button is smaller and the header now lines up with the top bar height.
- **Land Manager:** Page title moved to the top bar; the experimental notice is now a warning chip with the message on hover.
- **Land Manager - Harvest:** Regions can be enabled/disabled directly in the Regions summary — click a region chip or use Select all / Deselect all; Save and Reset fade in once there is an unsaved change. The settings icon there is removed.
- **Land Manager - Harvest:** "1. Make Harvestable" is shown as "1. Prepare Harvest" (display only).
- **Land Manager - Harvest:** Today's results and the detailed harvest overview (mythic + regions) moved under the action buttons in collapsible panes, closed by default.

---

## [v1.37.1] - 2026-09-22

## Added

- Image to the home page
- Add Settings icon to rental overview page (rental section)

---

## [v1.37.0] - 2026-09-22

## Updated

- **Land Manager - Harvest:** Harvest button now  the expected show result of the action where possible. (still includes the detail in seperate pane)

---

## [v1.36.1] - 2026-09-21

- Fix loading error (when clicking to fast or empty info on deed-history)

---

## [v1.36.0] - 2026-09-21

- **Planning:** `SlotInput` now supports optional `landBasePP` from land collection/staked-card sources, and planner raw base PP prefers this value when present.
- **Land Manager:** Remove drift calculation from top up pool as in acurate when manual harvest is done on one plot


## [v1.35.0] - 2026-09-20

### Updated

- **Planning:** `SlotInput` now supports optional `land_base_pp` from land collection/staked-card sources, and planner raw base PP prefers this value when present.
- **Planning:** Protects over-combined land cards from BCX-cap underestimation by using provided land base PP in calculations.

---

## [v1.34.0] - 2026-09-18

### Added

- **Land Manager - Production** Add totem and title to table
- **Land Manager - Production** Update loading screen after update
- **Land Manager - Production** Confirm message when save change

---

## [v1.33.0] - 2026-09-18

### Security

- **Removed GitHub OAuth / GitHub-display-name admin authorization.** GitHub login, the `GITHUB_ID`, `GITHUB_SECRET`, and `GITHUB_ALLOWED_USERS` environment variables, and all related configuration have been removed. Admin access was previously granted by matching a GitHub display name, which any GitHub user can change to match an allowed value. This mechanism was replaced entirely.

- **Fixed forged-cookie / JWT player-impersonation vulnerability.** The server previously decoded the `jwt_token` cookie with `jwt.decode()` and trusted the `sub` claim without verifying that Splinterlands actually issued the token. An attacker could construct a JWT-shaped cookie containing `sub=<victim>` and have the server treat that sub as the authenticated player — with no cryptographic proof that Splinterlands issued the token. The vulnerable path led directly to the service-account on-behalf transaction signing (rent workers, market purchases). The root cause was treating decode + local expiry check as authentication. Token signature verification is now delegated to Splinterlands: before trusting the `sub` claim, the server calls `GET /players/balance_history?limit=1` with the bearer token. Splinterlands returns HTTP 401 for forged or revoked tokens; the server then rejects the cookie and returns unauthenticated. A 5-minute server-side cache (keyed by the SHA-256 of the token) limits repeated API calls. Fails closed: tokens that have never been upstream-verified are denied even during transient SPL API failures.

- **Protected all on-behalf service-account transactions.** The rent-workers (`rentOnBehalfOf`) and market-purchase (`purchaseOnBehalfOf`) actions obtain player identity exclusively from the verified `getAuthStatus()`. No client-provided username, request body field, or decoded-but-unverified claim can reach the service-account broadcast path.

- **Replaced GitHub admin authorization with ADMIN_ACCOUNT environment variable.** Admin access now requires an active Splinterlands/Keychain login whose upstream-verified identity matches the `ADMIN_ACCOUNT` env var. A missing or empty variable fails closed — no admin access. GitHub display-name impersonation is no longer possible because the identity is established through Splinterlands token validation before the admin check.

- **Added regression tests** for the authentication security boundary: forged tokens, expired tokens, malformed tokens, missing cookies, impersonation attempts, admin authorization, and transient SPL API failure handling.

### Removed

- `next-auth` dependency and GitHub OAuth provider.
- `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GITHUB_ID`, `GITHUB_SECRET`, `GITHUB_ALLOWED_USERS` environment variables.

### Added

- `ADMIN_ACCOUNT` environment variable — Splinterlands username of the admin account.
- `verifySplJwt()` in `spl-base-api.ts` — upstream token verification via SPL `balance_history`.
- `isAdminUser()` in `auth-actions.ts` — compares verified player identity against `ADMIN_ACCOUNT`.

---

## [v1.32.0] - 2026-09-18

### Added

- **Land Manager - Config (Post-Harvest):** New `Transfer to a Region` strategy. Pick a destination region and every other enabled region ships its stored natural resources there after harvesting. Excluded resources stay put.
- **Land Manager - Harvest (Custom Plan):** A Custom Plan can be marked as the default (star icon). The default is stored in the database and is preselected when the Custom Plan dialog opens; any other plan can still be selected.
- **Land Manager - Harvest (Action cards):** Success, warning and error outcomes are now compact icons in the bottom-left of each action card instead of alert boxes underneath it. Hovering shows the details, and a success links each transaction to HiveHub. Multiple statuses are shown side by side.

### Updated

- **Land Manager - Config (Post-Harvest):** `Exclude Resources` is hidden for the `Custom Plan` strategy — a custom plan already names the resources it touches row by row.

### Fixed

- **Land Manager - Harvest:** Failures are reported with their real message instead of `Unknown error`. Non-`Error` rejections (Keychain responses, server actions, plain objects) are now unwrapped before they reach the UI.
- **Land Manager - Harvest (Make Harvestable, Process Resources):** A failed run-history write is surfaced as a warning instead of being swallowed, so a successful on-chain run that could not be logged is visible.

---

## [v1.31.1] - 2026-09-17

### Fixed

- **Land Manager - Harvest (Top Up Pools):** Top Up Pools now surfaces persistence failures instead of silently swallowing them when saving run history. If on-chain transactions succeed but `land_top_up_pool_run` cannot be written, the UI now reports that state explicitly so the user knows the chain action completed.

- **Land Manager - Harvest (Top Up Pools):** The 1-hour cooldown now updates immediately after a successful top-up in the action row, so the button is disabled right away and cannot be re-triggered while the cooldown window is active.

- **Land Manager - Harvest (Top Up Pools):** Planning-window lookup now falls back to recent post-harvest `add_to_pool` activity timestamps when run-history rows are missing, keeping cooldown and elapsed-window behavior aligned even when historical run logging is incomplete.

---

## [v1.30.0] - 2026-09-14

### Added

- **Land Manager - Production (Change worksite):** Added a `Change worksite` action to the plot row menu. The dialog shows the currently assigned building and available alternatives. Building availability follows the same eligibility rules as the Worksite page, with unavailable options hidden or disabled with a reason.

- **Land Manager - Alerts (Worksite actions):** Added blocked worksite states to the Alerts panel. Alerts now cover finished construction waiting for workers, regions with grain deficits, and plots without a building. Where applicable, alerts provide `Feed workers`, `Fix grain deficit`, or a link to the Worksite page.

- **Land Manager - Harvest (Top Up Pools):** Added a `land_top_up_pool_run` log table to record successful Top Up Pools runs, including timestamps and transaction IDs. Run history is now used to determine the planning window.

### Updated

- **Land Manager - Harvest (Top Up Pools):** Planning windows are now determined per player from successful run history. The window defaults to 7 days when no history exists, uses the elapsed time since the last run when between 1 hour and 7 days, and is capped at 7 days.

- **Land Manager - Harvest (Top Up Pools):** Added a 1-hour cooldown after a successful top-up. During the cooldown, the action is disabled and the UI explains why it is unavailable. Fallback 7-day planning is also indicated when applicable.

- **Land Manager - Harvest (Top Up Pools):** Plan logs now include the exact planning window, its source (DB or fallback), and the reason used to determine it.

- **Land Manager - Production (Construction status):** The worksite column now shows construction status directly. Active construction displays the remaining time, while completed construction waiting for workers displays `Feed`.

- **Filters (Land & Cards):** Redesigned filter drawers into a responsive filter panel. On larger screens it docks beside the content; on smaller screens it opens as an overlay. The new filter icon shows the number of active filters, and loading progress is displayed inside the panel.

- **Production Table:** Moved the action column to the first column.

- **Land Manager - Harvest (Regions summary):** Moved the region resource summary to the Harvest page and redesigned it. All regions are now shown with their enabled/disabled state, while resource cards summarize production across enabled regions. Hovering a resource shows its per-region breakdown. SPS is excluded, and DEC now shows the wallet total without a regional breakdown.

- **Land Manager - Harvest (Region table performance):** Reworked region data loading to use bulk requests instead of per-region requests, reducing round trips and avoiding duplicate upstream calls between the region summary and table. Region-specific failures are now shown as errors instead of appearing as `nothing to harvest`.

- **Land Manager - Harvest (Region table loading):** Replaced per-cell loading spinners with a single table overlay and resource spinner. Existing rows remain in place while loading to prevent layout shifts.

- **Land Manager - Harvest (Bulk actions):** Redesigned bulk actions as responsive action cards. Each card includes its action number, name, strategy where applicable, background image, and settings shortcut. Keyboard navigation, focus states, disabled states, and accessibility labels are preserved.

- **Land Manager:** Enabled-region settings now apply only to the Harvest flow and pool-related alerts. Other Land Manager functionality operates across all regions.

### Fixed

- **Filters (Land & Cards):** Fixed the filter button becoming unclickable after resizing from desktop to mobile, as well as content becoming inaccessible behind the docked filter panel.

- **Charts:** Plotly charts now resize when their container dimensions change instead of retaining their previous dimensions.
---

## [v1.29.0] - 2026-09-11

### Added

- **Land Manager - Harvest (Custom Plan):** Add `Stake DEC` row action to custom plans. The row validates and executes with the same staking operation path used by existing DEC power actions, supports absolute and percentage input, and resolves `%` against the player's total wallet DEC balance.

### Updated

- **Land Manager - Harvest (Custom Plan):** Extend custom plan validation/execution and Today post-harvest aggregation to include `stake_dec` rows with consistent DEC balance/error handling.

---

## [v1.28.0] - 2026-09-11

### Updated

- **Land Manager - Production (Buy/Rent):** Add terrain boosted cards only to the strategy


---

## [v1.27.3] - 2026-09-10

### Updated

- **Land Manager - Harvest (Top up pools):** Fix caluculation to pool

---

## [v1.27.2] - 2026-09-10

### Updated

- **Land Manager - Harvest (Top up pools):** add skip row for resolved value less then 10 (so plans can still be executed)

---

## [v1.27.1] - 2026-09-10

### Updated

- **Land Manager - Harvest:** reoder button for correct flow.

---

## [v1.27.0] - 2026-09-05

### Fixed

- **Land Manager - Custom Plan validation:** Sequential executability checks now apply both debits and credits across rows, including pool-withdraw outputs. This fixes false negatives where a valid preceding row (for example pool withdrawal or sell) should fund later DEC-consuming rows.
- **Land Manager - Custom Plan validation:** Withdraw from pool will add to after balance iso deduct.
- **Land Manager - Custom Plan DEC safety:** Plan validity now consistently enforces wallet DEC availability for both `pool` (add liquidity) and `buy` rows in single-row runs and aggregated multi-row plans.
- **Land Manager - Make Harvestable** Add extra resources to cover shortfall growth for ${DRIFT_COVER_MINUTES} minutes before harvesting.

### Changed

- **Land Manager - Config dialog UX:** Mobile keeps the existing unified accordion flow, while larger screens now render config sections as separate responsive cards.
- **Land Manager - Focused config editing:** Added section-specific Edit Config entry points from harvest, production worker actions, worksite, and enabled-region/donation surfaces. Buttons open the config dialog focused on the relevant section for faster edits.

## [v1.26.0] - 2026-09-03

### Added

- **Land Manager — Custom Plan:** New "Custom Plan" process-resource strategy that lets players create, save, edit, reorder, and execute sequences of Transfer, Pool, Buy, Sell, and Swap actions. Up to 5 named plans per player. Plans validate sequentially (each row consumes from a temporary ledger), support percentage or absolute amounts, and execute via the existing Keychain broadcast pipeline with Today-panel reporting.
- **Land Manager:** Added `transfer` action type to Today-panel post-harvest log.

- **Land Planner:** Add manager plot when plot is imported.
- **Player overview:** Add planning link to land deed card.
- **Land Manager:** In Config add select all and deselect all.
- **Support/Donations** Add validator voting and donations.
- Sorting: Added "Construction End" sort option for deed/worksite lists. It orders by `projected_end` only for plots currently under construction and keeps null/non-construction entries at the end.

### Changed

- Updated primsa dependencies

---

## [v1.25.3] - 2026-08-30

### Added

- **Land Manager:**  Configure panel add base PP + rationing lite warning + 100K limit warning.
- **Land Manager:**  Configure panel add capture rate for castle / keep (remove consume and net DEC for castle and keeps)

---

## [v1.25.2] - 2026-08-30

### Fix

- **Land Manager:**  Configure panel fix consume/hr.

---

## [v1.25.1] - 2026-08-30

### Updated

- **Land Manager:**  Configure panel show current consume and update layout.
- **Land Manager:**  Fetch SPS ratio and prices of the resource once at page load not for every configure panel (even if its cached)

---

## [v1.25.0] - 2026-08-26

### Added

- Today panel: totem fragment drops from a mythic harvest now show the fragment
  artwork and its rarity name (e.g. "Common Totem Fragment") on the deed that
  found it
- Today panel: Labor's Luck cards awarded during a harvest (or the auto-harvest
  triggered by staking/unstaking DEC) now show the card artwork at the right
  foil and level, with a large preview on hover
- Storybook coverage for the Today panel (`TodayPanelView`), covering loading,
  no activity, a full day, pending confirmation, fragment and Labor's Luck
  rewards, and failed transactions

### Fixed

- Top Up Pools: a deposit could be rejected on-chain with "not enough resource to
  pool" right after a funding swap. Phase 2 re-priced against fresh pool ratios
  and the DEC balance but never re-read RESOURCE balances, while the funding swap
  is broadcast with a 50% slippage tolerance — so a swap that settled below its
  quote left the deposit asking for resource that was never delivered. Phase 2 now
  also re-reads per-region resource balances and drops the affected resource with a
  warning instead of broadcasting. The refresh is forced only when the funding
  phase actually broadcast, so reviewing a plan or a funding-free run costs no
  extra API call
- Top Up Pools: the funding swap was sized to deliver the deposit target exactly
  (one engine tick of slack), quoted against pool reserves read at plan time. Any
  trade landing in the block between planning and broadcast moved the rate and
  left the deposit a hair short, skipping the whole resource. The swap now aims
  `SWAP_OUTPUT_HEADROOM` (0.5%) past the target, and a shortfall inside that margin
  deposits what actually settled instead of skipping — a larger gap still skips
  the resource whole
- Top Up Pools / Process Resources: two swaps out of the same resource in one
  region (WOOD to GRAIN and WOOD to IRON) merged into a single meaningless log row,
  because the day-log merge key omitted the destination symbol
- Today panel: fragment results are now read from the confirmed transaction
  instead of the day log, which is written before the outcome is known and so
  always reported "not found"
- Numbers no longer format against the visitor's own locale. ~57 call sites used
  a locale-less `toLocaleString()`, which resolves to the server locale during
  SSR and the browser locale on the client — a hydration mismatch, and on a
  non-en-US browser it rendered `1.234,5` next to `1,234.5` on the same screen.
  All number formatting is now pinned to en-US; dates are untouched

### Changed

- `PostHarvestActionSummary.resource_in` is now `resource_amount` and
  `resource_out` is now `to_resource_amount`, pairing with `symbol`/`to_symbol`.
  The old name read as "resource in" while holding the resource RECEIVED for
  `buy_resource` and DEPOSITED for `add_to_pool`. Direction is implied by `type`
  and documented on the field. Rows written before this change keep the old keys,
  so clear `land_post_harvest_log` when deploying
- The Top Up Pools op builders moved from `useTopUpPoolsAction` into
  `topUpPoolOps.ts` next to the planner — they are pure, and the hook no longer
  had to be imported to test them (399 to 263 lines)
- Number formatting is centralized in `@/lib/formatters`. The deprecated
  `formatNumberWithSuffix` is gone, and ~25 per-file `fmt`/`fmtDec`/`fmtInt`
  helpers that each rebuilt the same `Intl.NumberFormat` now call the shared
  `formatNumber` / `formatInt` / `formatFixed` / `formatCompactNumber`
- Today panel split into a data container (`TodayPanel`), a presentational view
  (`TodayPanelView`), and one component per data section under
  `land-manager/shared/today`. `TodayPanelView` now only picks which sections
  the day's logs call for; the repeated header/status/transaction-list frame
  lives in a single `TodaySection` shell, and Stake DEC and Unstake DEC — which
  rendered identically apart from one word — share one component
- Fragment and card artwork moved into shared `TotemFragmentImage` /
  `CardUidImage` components, now used by both the Today panel and the deed
  history fragment rolls section

---

## [v1.24.0] - 2026-08-24

### Fixed

- Production tab: net DEC for castle/keep plots is now a real per-hour value,
  using the same formula as the planner (captured tax per hour = production per
  hour in the region/tract x tax rate x capture rate, grain upkeep as a flat fee).
  It previously showed the current tax-vault balance minus one hour of grain,
  which is a collected total, not a rate
- Production tab: a warning icon behind the net DEC value marks it as an estimate
  that depends on the plots in that region/tract being harvested by their owners

### Added

- Card filter settings are now remembered (localStorage), scoped per usage of the
  card filter drawer, with a Reset button to restore the usage's defaults
- Add a sortable "Last Played" column to the worker select table (Production tab)
- Added Terrain Boost to Production Table

### Changed

- Shorten the worker select table columns: Rarity -> R, Set -> S, Edition -> E,
  Foil -> F, BCX -> CC (full name in a tooltip); the Foil column now uses the same
  foil icons as the filter section
- The per-hour captured-tax calculation lives in one shared place, used by both
  the planner and the Production tab
- Refactor Resource Chips in Harvest Tab and Production Tab

---

## [v1.23.3] - 2026-08-22

### Added

- Add Buidling In the Box and the Unstable Totems

---

## [v1.23.2] - 2026-08-22

### Fixed

- Fix land manager link for all usages

---

## [v1.23.1] - 2026-08-22

### Fixed

- Update layout of alerts fix bigger fonts

---

## [v1.23.0] - 2026-08-20

### Changed

- **Top Up Pools sizes deposits on the NET external need.** Targets were based on a
  region's gross consumption, which ignored the resources the region produces itself and
  heavily over-deposited. Each region's need is now
  `max(0, consumed/hr - produced/hr) × hours`, netted **per region** (a surplus in one
  region never cancels a deficit in another) and only then summed. Region 81 as an example:
  481.875 GRAIN/hr consumed, 359.370/hr produced, so 122.505/hr external — a weekly target
  of ~20.6k instead of ~81k. The +10% safety margin now applies to that net figure; the
  30-day vesting lock and the withdrawal math are unchanged and stay separate.

- **The plan explains the numbers.** Each resource shows Consumed/hr, Produced/hr, External
  need/hr, gross weekly consumption and the weekly target. A resource the regions fully
  produce themselves is skipped with that reason. The low-pool-buffer alert now measures
  reserves against the weekly external need too.

---

## [v1.22.0] - 2026-08-17

### Added

- **Land Manager → Worksites: bulk actions.** A new bulk action bar sits above the plot
  list and acts on the current selection (the plots left after the active filters). Every
  button shows how many of the selected plots it can actually act on — e.g.
  `Feed Workers (8)` — and the counts update immediately as filters or data change.
  - **Feed Workers (n)** — activates every finished worksite in the selection that its
    region can pay for. Grain is allocated per region (cheapest worksite first), because
    several ready plots in one region draw from the same pot. Plots that cannot be fed are
    simply left out; they never block the rest.
  - **Fix Grain Deficit (n)** — covers the grain shortfall for the ready worksites that
    their region cannot pay for. All affected regions are planned in **one** pass, so
    donors, the DEC balance and the liquidity position are never handed out twice.
  - **Cancel Construction (n)** — stops every running construction in the selection. Only
    _actively_ building projects count; a project past its completion time is finished and
    needs feeding, not cancelling, so it is never included.
  - **Change Worksite** — a button per target worksite showing how many selected plots are
    compatible, e.g. `Logging Camp (12)`. Only compatible plots are ever included in the
    operation.

  All bulk operations are packed into the fewest possible transactions (the ops of a run
  are broadcast together and batched per transaction), matching the existing bulk-action
  pattern.

- **Fix Grain Deficit — plan before execution, also in bulk.** The bulk action computes the
  complete plan first and shows it for review (per-region breakdown plus the full operation
  log). Nothing is broadcast until the plan is confirmed. Single-plot and bulk flows share
  one planner and one dialog, so the plan always matches what is executed.

### Changed

- **Worksite actions stay visible when unavailable.** Feed workers, Fix grain deficit and
  Cancel no longer appear and disappear as construction progresses — they remain on the
  plot row, disabled, with a tooltip explaining exactly why (construction still running,
  no workers waiting, not enough grain in the region, …). The same applies to the worksite
  picker buttons. Options that are _statically_ impossible for the plot type (wrong
  terrain, mythic kingdom plots) stay hidden as before.

- **Worksite eligibility rules are now shared.** Button counts, enabled/disabled states,
  planning and the broadcast operations all read the same helpers, so they cannot disagree.

- **In-button progress for every worksite action, single and bulk.** The pressed button
  shows a spinner and reports what it is doing — `Signing…` while Keychain is open, then
  `Validating…` while the transaction is confirmed on chain. Only the button you pressed
  spins; the others are simply disabled for the duration. Bulk runs span several
  transactions, so their buttons count them off (`Validating 2/4…`) instead of sitting on
  a spinner that looks stuck. The worksite picker icons get the same treatment via an
  overlay, and the Fix Grain Deficit dialog reports `Planning…` → `Signing…` →
  `Validating…`.

- **Filter drawer no longer covers the Worksites content on large screens.** From 1024px up
  the content reflows into the remaining width while the drawer is open — the same
  responsive behaviour the Production tab already uses — so buttons at the end of a plot
  row stay reachable. Mobile/small-screen overlay behaviour is unchanged.

---

## [v1.21.2] - 2026-08-14

### Changed

- Update layout Player (Region Overview)

---

## [v1.21.1] - 2026-08-14

### Added

- Player overview (Region) Add Include Taxed and Include Transfer Fee

---

## [v1.21.0] - 2026-08-14

### Added

- **Make Harvestable — new `pool` strategy.** Resolves a resource shortage by withdrawing
  from the player's liquidity position instead of transferring, swapping or buying. Only the
  portion that has matured past the 30-day vesting lock is used, so the withdrawal pays no
  10% trade-hub fee and no early-exit penalty — making it the cheapest source and the new
  **first** default strategy (`["pool", "transfer", "swap", "buy_dec"]`). Existing
  configurations gain `pool` at the front of their list while keeping their own order. The
  DEC that comes out alongside the resource is credited to the plan, so a later `buy_dec`
  step can spend it. Available in both planning and live execution, and in the worksite
  "cover grain deficit" flow.

- **Top Up Pools — new one-click post-processing action** on the Harvest tab, after Harvest.
  Adds roughly one week of consumption (+10% safety margin) back into the liquidity pools so
  it matures into tax-free withdrawal fuel for Make Harvestable — the opposite side of a
  rolling 30-day buffer. Weekly consumption is read from live **rates** — each worksite's
  `grain_req_per_hour` for food, and the region's `resource_recipes` × its production rate for
  WOOD/STONE/IRON inputs — so it stays correct immediately after a harvest and assumes nothing
  about harvest cadence. Where a region has accrued long enough to be a meaningful sample, the
  accrued cost is used as an independent cross-check and a material disagreement is surfaced
  in the plan. It is an incremental top-up: an existing multi-week pool balance does not
  reduce this week's target.

- **Top Up Pools strategies** use an ordered preferred/fallback model — `use_owned_dec`,
  `sell_resource`, `swap_resource` and `buy_resources` can each be enabled, disabled and
  reordered. Each strategy covers as much of the resource's _outstanding_ target as it can,
  with the next enabled strategy picking up the remainder. For example,
  `["use_owned_dec", "buy_resources"]` deposits what you hold and then buys the shortfall,
  while `["buy_resources"]` alone buys the whole target and leaves region balances untouched.
  A strategy absent from the list is never used, not even implicitly, and a resource the
  enabled strategies cannot fund in full is skipped rather than partially deposited. The
  plan shows how much each strategy covers.

  The new `swap_resource` strategy funds a resource's weekly top-up from the _surplus of a
  different_ resource — useful for a lopsided account that is short on grain while sitting on
  wood it will never burn. The resource side uses one `swap_tokens` op (two AMM hops at 5%
  each, ~9.75% total — materially cheaper than selling for DEC and buying back at 10% + 10%).
  The DEC side comes from the wallet, falling back to selling a little more of the same donor
  when the wallet is short, so the strategy still works on an empty wallet. Donors are
  protected: every resource keeps its own weekly target plus one week of its own consumption
  reserved, and only the surplus above that can be swapped away — fixing grain can never turn
  wood into the skipped resource. `swap_resource` is disabled by default; enable and order it
  in **Config → Top Up Pools — Strategy Order**. The plan names the donor resource and the
  amount spent.

- **Pool buffer warning** in the Land Manager alert panel when a resource's pool reserves fall
  below the recommended 5-week consumption buffer, listing total, unlocked and weekly figures.
  Shown only when the `pool` Make Harvestable strategy is enabled — the buffer exists to feed
  that strategy, so a player who only deposits has nothing to act on.

### Changed

- The Today panel's Process Resources section now also covers Top Up Pools activity and
  reports resource purchases separately from pool additions.

- **Every Land Manager bulk action is now plan-then-confirm.** The separate **Dry Run** buttons
  are gone: one button per action builds the plan, shows it in a dialog, and broadcasts nothing
  until **Confirm & Execute** is pressed. Applies to Harvest All, Make All Harvestable, Harvest
  Mythics, Process Resources, Top Up Pools, and Stake / Unstake DEC. Action buttons now end in
  `…` to signal that they open a plan rather than acting immediately, their tooltips say so,
  and the Land Manager guidance note has been updated accordingly.

### Fixed

- Land Manager panels (region resource table, pool-buffer alert) could show pre-action
  balances after a bulk action completed. Building a plan primed the 30-second server-side
  region cache, and the post-action refresh then won a cache hit on that snapshot. Every
  action that moves resources, DEC or liquidity now invalidates the player's cached region
  and liquidity data before triggering the refresh.

- Top Up Pools no longer treats fractional region balances as a usable source. Sub-10 amounts
  are ignored, so a region holding e.g. 0.047 GRAIN no longer produces an `add_liquidity` op
  that deposits nothing (its DEC side rounds to 0) and burns a block slot.

---

## [v1.20.3] - 2026-08-13

### Added

- Added power and worker filters to deed overview

---

## [v1.20.2] - 2026-08-12

### Added

- Land Manager Production Configure panel now shows a small per-slot **Reset** action under each configurable spot (Power Core, Runi, Worker slots, Totem, Title) when that specific spot has staged changes, allowing single-spot restore without discarding all other edits.

### Changed

- The existing global **Reset** action in the Production Configure panel remains and still restores all staged changes at once.

---

## [v1.20.1] - 2026-08-05

### Fixed

- The fetch hooks using cancellation guard now (when selecting multiple filter quickly).

---

## [v1.20.0] - 2026-08-07

### Fixed

- Land Manager DEC alerts now evaluate DEC stake totals across all owned regions instead of only configured enabled regions.
- Land Manager DEC alerts now show a regional imbalance warning when some regions are short while others are over-staked, even when the global DEC total nets to zero shortfall/excess.
- Land Manager DEC power up/down now plans and executes across all owned regions, and DEC controls are available even when no regions are enabled in config.
- Verico set added to filters
- Production Configure panel now recalculates bloodline boost from the live staged worker lineup (planner-style), so removing/replacing cards updates bloodline boost immediately instead of keeping stale values.

### Changed

- Production Configure panel summary now keeps the current baseline row visible and reveals an animated staged row (2s transition) with new values and color-coded deltas.
- Storybook framework migrated from `@storybook/nextjs-vite` to `@storybook/nextjs` to reduce maintenance and audit risk in the Storybook setup.

---

## [v1.19.0] - 2026-08-07

### Added

- Deed filters now include a **Totem** icon filter (`Common`, `Rare`, `Epic`, `Legendary`) based on `total_totem_boost` thresholds.
- Deed filters now include a **Title** icon filter (`Rare`, `Epic`, `Legendary`) based on `total_title_boost` thresholds.
- Card Filter Drawer now includes a **Search card name** input using case-insensitive `contains` matching and filtering as the user types.

### Changed

- Refactored icon-based deed filters into a shared reusable icon-group building block to reduce duplicated filter UI/toggle logic and keep behavior consistent.
- Replaced separate per-filter Storybook stories in `components/filter` with one consolidated **Filter Drawer Overview** story that shows filters together in a drawer-like layout.

### Removed

- Removed redundant one-off deed icon wrapper components that were replaced by shared filter-group composition.

## [v1.18.0] - 2026-08-06

### Added

- Land Manager Production filters now include a tri-state **Has Runi** option (`Any`, `Yes`, `No`) using `runi_boost > 0` as the has-Runi rule.
- Worker selection now supports **Jump to Boosted PP**: Enter a Boosted PP target to navigate to the first exact match, or deterministically to the closest value (tie-break prefers the lower value).
- Land Manager Production route now reads optional `region`, `tract`, and `plot` query params to prefill location filters.
- Added cooldown also as reason why a card cannot be placed on land

### Changed

- Reworked the reusable tri-state boolean filter UI to a more compact layout with reduced vertical spacing and tighter option buttons.
- Deed Overview **Manage Plot** action now opens a menu with two destinations: **Open in Splinterlands** and **Open in Land Manager**.

### Improved

- When `region`, `tract`, and `plot` are all provided and resolve to a single matching Production plot, the page auto-opens that plot's Configure panel after data/filtering is ready.
- Partial or invalid Production location query params are handled gracefully: valid params still prefill filters, invalid ones are ignored, and no auto-open is triggered.

### Fixed

- When card is listed it also needs to be owned, only then its not selectable to place on land
- Fix when not logged in land manager was not working
- Fix / Re added maintenance gaurd again

---

## [v1.17.0] - 2026-08-05

### Updated

- Update no_pp flag SPL issue 82466 issue is solved.
- **Land Manager: replaced tab navigation with page-based routing** — Harvest, Production, Worksite, and Rental Overview are now separate URL routes under `/land-manager/`.
- **Land Manager Production page** now combines the production table, Rental Actions, Purchase Actions, and a Bulk Actions accordion in a single unified workflow.
- **Rental and Purchase actions now operate on the currently filtered Production plots** — applying any active filter restricts which plots are considered for worker planning.
- **DEC actions and Renew Rentals** moved into the Production page's Bulk Actions accordion; the standalone DEC Actions tab is removed.
- **Rental Overview page** now includes Rental Authority, Renew Rentals, and the current rental table.
- Rental Overview now focuses strictly on rented-card data and actions (summary, table, Renew Rentals, Rental Authority) and no longer shows production eligibility/plot sections.
- **Powered and Unpowered filters** moved into the standard Land filter section (Filter Drawer) — available on the Production page via new `filter_powered` and `filter_workers` filter fields.
- On large screens, opening the Production filter drawer now shifts page content left so table rows and right-side action buttons remain accessible.
- Shared Land Manager state (auth, config, regions, refresh key) provided through a layout-level context, avoiding duplicate data fetching across pages.

### Added

- Land Manager worker picker now supports bloodline, max PP, and max-level-only filtering.
- Deed-history roll tables now show the numeric roll value for fragment and labor's luck outcomes.
- Production deed filters can now target plots with positive terrain boosts for selected elements.
- Link to spl-stats page

### Fixed

- DEC power-up/down summaries now correctly count successful batches when a single broadcast contains multiple region operations.
- Excpetion when no deeds owned (Land Manager)
- Fixed stale worker selection after remove-then-add in Production Configure: Worker picker now force-refreshes card data on open and resets local picker state.
- Fix fonts on deed overview (all a bit bigger)

---

## [v1.16.0] - 2026-07-04

### Added

- Add count for alteration/glin recovery/fortune seekers on a weekly basis

### Fixed

- Selection of element when verico is select in the planner

---

## [v1.15.3] - 2026-06-30

### Added

- Add Alert when rantioing lite is active and you have more then 20K BasePP
- Update Verico with auto fill land boost based on the card details.

---

## [v1.15.2] - 2026-06-30

### Fix

- Add Verico land bonus (2x)

---

## [v1.15.1] - 2026-06-30

### Fix

- Add Verico land bonus (2x) like land set

---

## [v1.15.0] - 2026-06-30

### Added

- Add Verico as set
- Fix planner with Rationing Lite

---

## [v1.14.0] - 2026-06-27

### Added

- Tests for determine trx. Because of the dhive code implementation is replicated we need notification when that changes / fails
  Added to CI and release pipeline
- Add possibility to run against mavs-sl apis and transactions (future preparations for testing buildings)
  Set to "true" to point all SPL calls at the mavs-sl test stack (api/vapi/ broadcast), prefix every custom_json op id with "sl-mavs", and show a
  "Test Mode Mavs-SL Active" badge. Leave unset/false for production.
  Environment valriable NEXT_PUBLIC_SPL_DEV_API=

### Fixed

- **Land Manager: Cancel Rental** - Cancel rental not parse therefor 30 seconds timeout
- Refactor types structure for lookuptrx

### Removed

- remove undead code tpye definition of SwapTokensOpInput

---

## [v1.13.2] - 2026-06-21

### Fixed

- **Land Manager: Buy worker** - Protect buy and stake (buy was successful but stake was not)

---

## [v1.13.1] - 2026-06-21

### Added

- **Land Manager: UnStaked DEC** - added possibility to unstake DEC when you have more staked DEC then required

### Fixed

- **Land Manager: Staked DEC** - now only for eneabled regions not total

---

## [v1.13.0] - 2026-06-21

### Added

- **Land Manager - Buy Workers** adds a purchase counterpart to Rent Empty
  Workers. Powered plots with empty worker slots can now be planned from live
  for-sale card listings, confirmed with DEC balance checks, bought through the
  land-service account using purchase authority, and then staked as workers via
  Hive Keychain.
- **Land Manager - Purchase authority** adds a reusable authority control for
  rental and purchase permissions, plus combined worker logging in the Today
  panel for rented, bought, and staked workers.

### Changed

- **Worker planning** now shares the candidate selection, listing scoring,
  budget caps, batching, and greedy assignment code between rentals and
  purchases. Rental-specific season-day pricing remains isolated in the rental
  strategy; purchase pricing is one-time DEC per listing.

### Fixed

- **Rent on behalf** now reports missing rental authority as rental authority,
  not purchase authority.
- **Player Dashboard** take into account runi(s) with the tooMuchBasePP alert (they can go over 100K)

---

## [v1.12.0] - 2026-06-15

### Added

- ** Player Dashboard** Add alert for base PP larger than 100K
- **Land Manager - Maintenance Gaurd ** When splinterlands is in maintenance mode disable land manager
- **Land Manager — Production tab** A new tab listing every plot with its
  rewards/hour, **Net DEC** (production value − consumption cost, reusing the
  deed-overview calc), and total **Harvest / Boosted / Total PP**. Uses the
  standard deed FilterDrawer plus powered and worker/empty status toggles; every
  column is locally sortable; switch between a flat list and a collapsible,
  paginated grouped-by-region view.
  - Per-plot and bulk (over the filtered list) actions: **Power on** (stake a
    Power Core), **Unpower** (remove the Power Core), **Remove workers**, and
    **Empty plot** (unstake workers, Power Core, title and totem). Destructive
    actions confirm first and warn about the auto-harvest they trigger.
  - Per-plot **Configure** panel: unfold a plot to see its 8 spots (Power Core,
    Runi, 5 Workers, Totem, Title) with their images, assign to empty spots or
    replace filled ones, then **Save** to broadcast one combined stake/unstake
    op. Power cores / totems / titles are chosen from your available items, Runi
    from your unstaked card_detail_id 505 cards, and workers from a full-screen
    picker. The picker hides cards already staked on land and shows only
    land-valid sets/editions; its filter sidebar has the edition/set Modern-Wild
    filter (per-set native + Promo/Reward/Extra variants, Escalation under
    Conclave) plus owned / delegated / land-cooldown / survival-cooldown /
    last-used filters, with the table sortable by every column. Staking a Power
    Core on an unpowered plot opens all 5 worker slots locally. Listed
    (on-market) plots can't be reconfigured, and multiple Configure panels can be
    open at once. While editing, a line shows the projected change vs the current
    state (Δ PP, Δ rewards/hour, Δ consume cost, Δ net DEC).
  - Large staked-asset lookups are throttled (> 50 plots) to avoid SPL
    rate-limit/timeout errors.

---

## [v1.11.0] - 2026-06-08

### Added

- **Land Manager — Cancel rental** option to cancel active rental listings.
- **Land Manager — Unstake workers** operation to remove worker cards from a deed.
- **Land Manager — "Land renters only"** rental config option. When enabled, the
  Renew Rentals flow skips rented cards that are not currently staked on a land
  plot (`stake_plot = 0`).
- Add Dev testing page
- Update theme to tri state (to include high-contrast)

### Changed

- Restructure files in land manager
- **Land Manager — Renew Rentals** now broadcasts as an on-behalf operation
  signed by the configured land-service account's active key (same authority
  path as Rent on behalf), eliminating per-batch active-key Keychain popups on
  the client.

### Fixed

- **Planner — Detailed Price Information** no longer prices cards that produce
  zero land base PP. The lowest-card-price market list now excludes 0 land base PP

### Improved

#### Land Manager — Rental worker matching completely redesigned

The algorithm that selects which cards to rent for empty worker slots has been rewritten from scratch. The previous approach processed card types one by one and picked plots inside each loop, which could assign a zero-boost card early and block a higher-value boosted card from the same plot later. The new design avoids this by separating scoring from assignment:

1. **Global candidate selection (Phase 1)** — every entry in the grouped rental market is scored against every eligible plot simultaneously. The top 100 unique `(card, foil, edition)` combinations are selected by their best achievable `effective_pp / DEC/day` across all plots. No per-element cap; fire and water cards compete on the same global leaderboard so the best value always wins regardless of element colour.
2. **Live listing fetch and pair scoring (Phase 2)** — actual rental listings are fetched for each candidate. Every `(listing × plot)` combination is evaluated with the plot's real biome modifier for that card's element. The result is a single flat list of pairs sorted globally by `effective_pp / total_dec` (accounts for rental duration differences).
3. **Greedy assignment (Phase 3)** — the sorted list is scanned once from best to worst. A pair is assigned if the listing hasn't been claimed yet and the target plot still has an empty slot. Because the list is globally sorted, the highest-value pick always lands first — no re-evaluation or inner loops needed.

Biome modifiers are applied correctly throughout: a card placed on a plot with a 10% fire boost yields `land_base_pp × 1.10` effective PP, and that full effective PP drives the ranking. Cards whose element is penalised (`biome_modifier < 0`) on a plot are never paired with it.

The effective PP for each rented card is now displayed directly under its card image in the confirm and dry-run dialogs (previously tooltip-only). The first above-the-fold card image loads eagerly to avoid the LCP warning.

---

## [v1.10.0] - 2026-06-03

### Fixed

#### Land Manager — Feed workers button now appears once a build is finished

A worksite that had finished construction but not yet been fed showed no actions at all — the Feed workers button never appeared.

- Splinterlands keeps `is_construction === true` even after a build completes; it only flips to `false` once the workers are fed. The tab treated that flag alone as "still building", so a finished plot stayed greyed out forever.
- Construction is now considered finished once its `projected_end` has passed. A finished-but-unfed plot still shows its progress bar (at 100% / `0m` left) with the worksite-change icons disabled, and now also surfaces the **Feed workers** button (and **Fix grain deficit** when the region is short on grain).

### Added

#### Land Manager — Fix grain deficit (cover worker food from other regions)

When a ready worksite's region doesn't hold enough grain to feed its workers, a per-plot **Fix grain deficit** button now proposes a plan to bring grain in from your other regions.

- Uses your configured Make-Harvestable strategy order — **transfer** surplus grain from another region, else **swap** a surplus resource into grain, else **buy** grain with DEC — to cover exactly the worker food requirement, while reserving each donor region's own harvest needs.
- Opens a confirm dialog showing the proposed operations and whether they fully cover the shortfall (confirm is disabled if they can't). It only moves grain — once it lands, use the **Feed workers** button to activate the worksite.
- The grain moves are broadcast and recorded in the make-harvestable log — they show in the **Today** panel under **Make Harvestable** (the panel now refreshes after worksite actions), mirroring the **Make All Harvestable** flow.

---

## [v1.9.0] - 2026-06-02

### Fixed

#### Land Manager — DEC stake shortfall judged from the global pool

The DEC stake alert no longer reports a false shortfall while a building is in progress.

- A region's `dark_energy_staked` can temporarily read `0` during construction even though that DEC is still staked in the account-wide `dark_energy` pool. The alert previously summed per-region gaps and flagged a shortfall that did not exist.
- Sufficiency is now decided from the global pool: `total_dec_staked` vs the sum of `dark_energy_required` across **all** regions.
- The **Stake DEC** action only stakes the genuine global shortfall (`max(0, totalRequired − totalStaked)`), so it no longer offers to over-stake during construction.

#### Terrain boost — dual-element cards use their best element

Cards with a secondary color now receive the terrain boost from whichever of their two elements the terrain favours most (or penalises least), matching how Splinterlands applies it.

- A new shared `bestTerrainBonusPct(terrain, element, secondaryElement)` helper picks the best of the primary and secondary element modifiers; the previous per-element `terrainBonusPct` is now centralized (removing duplicate copies in the planner calcs and the element selector).
- Applied wherever the boost was computed ourselves: the **Terrain boost alerts** (negative / zero), the **planner**, and the **playground** worker slots.
- Fixed a latent bug where a card's `subElement` defaulted to `red`/fire when it had no secondary color — single-color cards would otherwise have picked up a phantom fire terrain boost.
- Card tiles continue to show the boost reported directly by the Splinterlands API.

### Added

#### Land Manager — Feed workers (activate a ready worksite)

When a worksite finishes construction it shows as _"Worksite Ready …"_ and must be activated by feeding its workers grain. The Worksites tab now has a per-plot **Feed workers** button for this.

- Shown only on ready worksites. A confirm dialog states the grain cost (the plot's `grain_required`) and the grain currently held in the region.
- Disabled when the region doesn't hold enough grain to cover the cost (tooltip shows have / need); `auto_buy_grain` stays off so it never buys grain.
- Broadcasts the `update_worksite` Hive op via Keychain (posting key) and verifies the transaction, then refreshes the tab — mirroring the existing build / cancel-construction flow.

#### Land Manager — Over-staked DEC alert

When more DEC is staked than required across your regions, the Alerts panel now shows an informational note with the excess amount and how much you could safely unstake. Both the over-staked and shortfall alerts list the specific regions involved (in use / needed / over-by or shortfall per region).

#### Land Manager — Rental batch size + UX improvements

Rental workers can now be rented in configurable batches so the market is re-evaluated between runs, giving better matches when many plots need workers at once.

- **Batch size picker** (10 / 20 / 50 / 100 / All) added to the Rental section of the Config dialog. Default is **10**. _All_ means no limit. Smaller batches lower the chance of stale market data affecting later matches.
- An info note in the config explains that larger batches carry a higher risk of suboptimal matches because market conditions are not re-checked mid-batch.
- The rent action button is now a single **Find Rental Workers / for empty slots on plot** button (dry-run button removed). A confirm dialog is shown before any rentals are broadcast, so a separate dry-run step is not needed.
- Active rental config (batch size, DEC caps, PP floor, foil minimum) is shown as chips next to the action button so the current settings are always visible without opening the dialog.
- **DEC Actions** is now a dedicated tab in the Land Manager (previously the Stake DEC row lived inside the Rental tab). The tab order is: Harvest → Rental → DEC Actions → Worksites.
- `rental_batch_size` column added to `land_manager_config` (nullable `INT`, default `10`); existing rows get the default on migration.

#### Splinterlands API — 503 no longer retried

All three SPL API clients (`spl-base-api`, `spl-land-api`, `spl-prices-api`) previously retried any 5xx response up to 10 times with exponential back-off. A **503 Service Unavailable** response is now treated as a hard failure: it propagates immediately as an error instead of burning retries and flooding logs. All other 5xx codes and 429 (rate-limit) continue to be retried.

---

## [v1.8.0] - 2026-05-31

### Added

#### Land Manager — Worksites tab

A new **Worksites** tab in the Land Manager lets you browse and switch worksites across all your plots.

- **List view / Grouped-by-region view** — toggle between a flat list and accordion-style region groups.
- **Live data** — always fetches fresh data from the Splinterlands API (no cache).
- **Land filter** — the same filter drawer used in Region Overview (regions, tracts, plots, rarity, deed type, plot status, resource, worksite, PP ranges) is available on the right side. The player filter is omitted since the tab always shows the signed-in player's plots.
- **Per-plot worksite card** — each card shows:
  - Plot reference (region/tract/plot), rarity, terrain type, plot status, and magic type.
  - Current worksite icon + name, and a _Developed_ badge when fully operational.
  - **Under construction** section: progress bar with time remaining and what is being built. A **Cancel construction** button triggers the `cancel_construction` Hive op via Keychain.
  - **Switch worksite** buttons — only terrains that are valid for the plot's deed type are shown (`allowedTerrainsByWorksite`). Worksites that receive a production bonus for the plot's status (`deedResourceBoostRules`) are highlighted with a ⭐ badge.
- **Broadcast via Keychain** — both construction and cancel ops use the player's posting key through Hive Keychain, consistent with the harvest flow.
- New constants added to `primitives.ts`: `worksiteConstructionOpName` (op → Hive custom_json id) and `worksiteSelectIconMap` (picker button images).
- New select-icon URLs added to `statics_icon_urls.ts` (`land_worksite_select_*`).
- New op builders in `opBuilders.ts`: `buildWorksiteConstructionOp`, `buildCancelConstructionOp`.

## [v1.7.1] - 2026-05-30

### Added

#### Land Manager — Swap profitability analysis in Region Overview

A new **Swap Analysis** column in the Region Overview table highlights when it would be more profitable to swap GRAIN via the AMM than to harvest a natural resource (WOOD, STONE, IRON) directly.

- For each harvestable non-GRAIN resource, computes the two-hop AMM swap (GRAIN → DEC → resource) using live pool data and compares the output to the harvestable amount.
- When swapping yields more, a warning icon labelled with the resource symbol is shown. Hovering reveals a tooltip, e.g. _"Harvest IRON: 600 (consumes 10 000 GRAIN) | Swap 10 000 GRAIN → 800 IRON (swap is better)"_.
- A ✓ indicator is shown when all resources are profitable to harvest.
- A new **Open harvest page** icon button in the Action column links directly to the region's harvest page on Splinterlands (`/land/praetoria/{region}/production/claim`).

---

## [v1.7.0] - 2026-05-29

### Changed

#### Land Manager — Post-harvest strategy: configurable sell/pool split

The three previous strategies (`accumulate`, `sell_for_dec`, `add_to_pool`) are consolidated
into two: **Accumulate** and **Sell & Pool**.

**Sell & Pool** lets you set independent percentages for selling resources to DEC and adding
resources to the liquidity pool (DEC comes from your wallet). The remainder is accumulated.

- Two sliders in Config dialog (5 % step, 0–100 % each).
- Phase 1: sell ops; Phase 2: add-liquidity ops with re-fetched prices.
- **DEC balance protection**: pool amounts are scaled down proportionally when wallet DEC
  (plus sell proceeds) would be insufficient. Warning shown with a split-adjustment tip.
- Dry run reports estimated DEC needed, current balance, and expected sell proceeds.

#### Land Manager — Service fee replaced with per-player donation config

The hardcoded 2 % app-level service fee and server-side exemption list (`FEE_EXEMPT_USERS`,
`FEE_EXEMPT_REGIONS`) have been removed. Donation participation is now fully opt-out and
configurable per player.

- **Donation Config** section in the Config dialog: toggle on/off, set percentage (default 2 %),
  and set per-symbol daily caps (default: GRAIN 40 000 / WOOD 10 000 / STONE 4 000 / IRON 1 000).
- Donation recipient (`beaker007`) and region remain the defaults but the transfer op now
  accepts `toPlayer` dynamically, making future multi-recipient support straightforward.
- The `HarvestConfirmDialog` and `MythicConfirmDialog` (one-time fee-acceptance flows) are removed.
- Admin page: `FeesPaidSection` replaced by `DonationsMadeSection` (shows received amounts after
  the 10 % Splinterlands transport fee).
- Harvest log DB columns renamed: `fees_json → donations_json`, `fee_transactions → donation_transactions`, etc.

### Added

- `donation_enabled`, `donation_pct`, `donation_daily_caps_json` columns on `land_manager_config`.
- `post_harvest_sell_pct`, `post_harvest_pool_pct` columns on `land_manager_config`.
- `saveDonationConfig` server action for persisting donation settings.
- `usePayDonations` hook encapsulating the full donation broadcast + logging flow.
- `DonationsMadeSection` admin component (daily totals table, shows net received amount).
- Warning alert in Process Resources row when pool amounts are scaled down due to low DEC.

### Removed

- `feeExemptionService` and `FEE_EXEMPT_USERS` / `FEE_EXEMPT_REGIONS` env vars.
- `acknowledgeHarvest` / `saveMythicFeeAccepted` server actions.
- `fee_accepted`, `mythic_fee_accepted` columns from `land_manager_config`.
- Unused and dead code (cleanup)

---

## [v1.6.0] - 2026-05-25

### Added

#### Land Manager — Harvest/Rental tabs + Power Core staking

Land Manager now uses two dedicated views:

- **Harvest** tab: bulk harvest operations, alerts, mythic overview, and per-region status.
- **Rental** tab: rental authority status, rental bulk actions, and rental plot overview.

Both tabs share a common top section (config access, Region Resource Summary, and Today panel).

Unpowered plots in Rental Overview now include a **Stake Power Core** action:

- Loads available Power Core inventory from unauthenticated VAPI stake-item endpoints.
- Fetches grouped count and paginated available IDs for `STK-LND-PCR`.
- Broadcasts `sm_stake_change` using Hive Keychain **posting key**.
- Waits for on-chain transaction confirmation before refreshing rental data.

#### Land Manager — Renew Rentals

New **Renew Rentals** button in the Bulk Action Panel (alongside Rent Workers).
Renews active worker card rentals that are approaching the end of the season using
Hive Keychain active key (`sm_market_renew_rental`).

- Button enabled when season has < 7 days remaining and the player has active rentals.
- Fetches a fresh card collection on every open to avoid stale renewal state.
- Per-card **extend days** calculated from `next_rental_payment → next_season_end`
  so only the added days are charged (not a full new rental period).
- Cards are skipped when: already renewed (next payment > season end + 2d buffer),
  no `market_id`, or a pending cancellation (`cancel_tx` set).
- Confirm dialog shows per-card breakdown (owner, DEC/day, extend days, total DEC,
  current end, plot) plus balance check before broadcasting.
- Broadcasts in batches of 4 per Hive block limit; waits for on-chain confirmation.

#### Land Manager — Daily harvest fee caps

Per-symbol daily maximum fee enforced account-wide (cumulative across regions, castles, keeps):

| Resource | Daily max fee |
| -------- | ------------- |
| Grain    | 40,000        |
| Wood     | 10,000        |
| Stone    | 4,000         |
| Iron     | 1,000         |

Ratios follow in-game resource values (1 Iron = 40 Grain, 1 Stone = 10 Grain, 1 Wood = 4 Grain).
Caps are applied before every run using today's already-paid fees from the DB. Dry runs reflect the cap.

### Changed

#### Maintenance Mode

- **Auth**: login dialog shows a dedicated maintenance warning banner instead of a generic error when the SPL API is under maintenance.

#### Land Manager — SPS fee removed

SPS is no longer subject to the 2% service fee. Only natural resources (Grain, Wood, Stone, Iron)
are charged. This also removes the active-key Keychain prompt that SPS payment previously required —
all fee ops now use the posting key only.

### Land Manager — Rent Workers dialogs

- Paginated table (20 rows/page) for Dry-Run and Confirm dialogs; extracted shared `RentalPlotTable` component with per-dialog column definitions.

### Fixed

- **Land Manager — Rent Workers**: `waitForTransactions` polling now uses `pLimit(5)` to avoid concurrent `lookupTransaction` floods on large transaction sets.
- **Land Manager – Rent Workers**: DEC balance check
- **Land Manager – Rent Overview**: Add pagination for PlotTable(s)

---

## [v1.5.0] - 2026-05-23

### Changed

#### Land Manager — visual improvements

- **Last Claimed / Last Harvest age chip** — dates in the Region Overview and
  Mythic Deeds table now display as a coloured age chip instead of a plain
  timestamp. Colouring follows the 7-day resource-loss cap:
  - < 5 d → green (safe)
  - 5–7 d → yellow (approaching cap)
  - > 7 d → red (past safe window)
    > Hours are included in the label (e.g. `3d 14h`) so you can tell exactly how
    > close you are to the cap. Extracted into a shared `LastHarvestAgeChip`
    > component reused in both tables.
- **Rental — real days remaining** — the _Days left_ column in the Rented Cards
  table now shows the time remaining from today instead of the fixed duration
  at the moment of rental. Format follows the same `Xd Yh` pattern; expired
  rentals show _Expired_.
- **Mythic Deeds — Deed UID column removed** — the partial UID column has been
  removed to reduce clutter.
- **Mythic Deeds — History link** — each row now has an external link icon that
  opens the deed's history page on
  [land.spl-stats.com](https://land.spl-stats.com).

---

## [v1.4.0] - 2026-05-21

### Added

#### Land Manager — Rental Authority (server-side renting, required)

**Renting is now server-side only.** The configured land-service account signs
`sm_market_rent` on behalf of every player who has granted it the **Rental**
authority via
[SPL Account Security](https://splinterlands.com/?p=account_security). The
old client-side Keychain rent path has been removed.

- **No more per-batch active-key Keychain popups** during renting. Worker
  staking still uses the player's posting key via Keychain.
- **`RentalAuthorityCard` on the Land Manager page** — shows current state
  (not configured / not authorized / authorized) and broadcasts grant /
  revoke directly via Keychain using `sm_set_authority`:
  - **Grant** → builds `{rental: [...existing, SPL_LAND_SERVICE_ACCOUNT]}`,
    smart-merging with the player's existing rental list so other grants
    (e.g. peakmonsters) are preserved.
  - **Revoke** → builds `{rental: [...existing without service account]}`.
  - After broadcast, the card polls the SPL authorities endpoint for up to
    30 s and shows the confirmed state automatically.
- **Rent / Dry Run buttons are disabled** until the service account is
  configured AND the player has granted the rental authority.
- **`/players/authorities` lookup is cached** for 5 minutes per player.
- **Env vars** (see `.env.example`, both now required for renting):
  - `SPL_LAND_SERVICE_ACCOUNT` — Hive account that signs delegated rent ops.
  - `SPL_LAND_SERVICE_ACTIVE_KEY` — active private key for the above. Server-
    side only — the account name is returned to the UI via a server action
    (`getRentalAuthorityStatus()`); neither value is exposed via
    `NEXT_PUBLIC_*`.
  - `HIVE_RPC_NODES` (optional) — comma-separated RPC endpoints. Defaults to
    `api.hive.blog`, `api.openhive.network`, `api.deathwing.me`.
- **New dependency**: `@hiveio/dhive` for server-side Hive transaction signing.

### Changed

#### docker-compose.yml — security hardening

- **PostgreSQL port restricted to localhost** — `db` port binding changed from
  `5432:5432` (all interfaces) to `127.0.0.1:5432:5432`. Prevents external
  access to the database on internet-facing hosts.
- **Removed weak default fallbacks** — `POSTGRES_USER`, `POSTGRES_PASSWORD`,
  and `POSTGRES_DB` no longer fall back to `postgres`/`postgres`/`spl`. A
  deploy without these set in `.env` now fails immediately rather than
  silently using insecure defaults.
- **`SPL_LAND_SERVICE_ACCOUNT` and `SPL_LAND_SERVICE_ACTIVE_KEY` added to the
  `app` service** — were previously absent from the compose file, meaning the
  rental authority feature was silently unconfigured in Docker deployments.

### Removed

- Client-side Keychain branch of the Rent Empty Workers flow.
- `buildMarketRentOp` in `src/lib/frontend/opBuilders.ts` (no callers remain).
- Earlier admin-page "Rental Authority" section — replaced by the user-facing
  `RentalAuthorityCard` on the Land Manager page.

---

## [v1.3.0] - 2026-05-18

### Added

#### Land Manager — Stake DEC logging

- **`land_stake_dec_log` table** — records per-player, per-day DEC staking activity:
  succeeded and failed amounts (keyed by `region_uid`), totals, error message, and
  transaction IDs. Used to audit automated DEC-stake runs in the land manager.

### Changed

#### Land Manager config

- **`rental_min_foil` field added to `land_manager_config`** — allows configuring a
  minimum foil level for worker rentals (default `0` = any foil). Stored as an integer
  where `0` = regular, `1` = gold, etc.

---

## [v1.2.0] - 2026-05-17

### Changed

#### Land Manager improvements

- **30-second server-side cache for bulk region data** — `getBulkRegionData` now caches
  results per user for 30 seconds. Dry-run calls serve from cache; execute calls always
  bypass it to guarantee fresh data before broadcasting. Eliminates redundant VAPI hits
  when a user clicks around without taking action.
- **Transaction verification persists across panel refreshes** — the Today Panel now
  remembers which transaction IDs have already been verified or failed. Re-fetching the
  activity log (after an action completes) no longer re-looks up already-settled
  transactions against the SPL API.
- **Dry Run dialog simplified** — the raw Operations JSON block and copy button have
  been removed. The dialog now shows only the human-readable plan log, with a larger
  display area.
- **Rent Empty Workers disabled when no eligible plots** — both the Rent and Dry Run
  buttons are automatically disabled when there are no powered plots with empty worker
  slots. The tooltip explains why when disabled. Eligibility re-checks after each
  successful rent run.

---

## [v1.1.0] - 2026-05-16

### Added

#### Land Cards page (Player Overview)

- **New "Land Cards" tab** added to Player Overview (`/player-overview/land-card`).
  The Land Card Resources table — previously embedded at the bottom of the Player
  Dashboard tab — now lives on its own dedicated page for cleaner navigation.

#### Land Manager (new page)

A full land management automation page, accessible to players logged in via Hive Keychain.
Authenticated via HTTP-only JWT cookie — no GitHub OAuth required for this flow.

**Actions**

- **Action 1 — Harvest All** — harvests all harvestable plots across all configured regions
  in one click. Displays per-region harvest results inline.
- **Action 2 — Make Harvestable & Harvest** — for plots that are not yet harvestable,
  automatically resolves the missing resource (transfer from another region, trade, or
  buy with DEC — configurable priority order) and then harvests. Results shown inline.
- **Action 2b — Harvest Castles & Keeps** — separately harvests TAX resource from
  Castle (region-level) and Keep (tract-level) deeds across all enabled regions.
- **Action 3 — Pay Service Fee** — calculates and transfers a configurable percentage of
  harvested resources to a designated fee recipient. Region + tract exemptions are
  supported (default: region 65 / tract 3, own keep exempt). Fee payment is skipped if
  the player is the fee recipient themselves.
- **Action 4 — Distribute Resources** — applies a per-resource strategy to harvested
  amounts (minus service fee): sell for DEC, save, add 100 % to trade hub, or split
  between selling and the hub at a configurable percentage.
- **Action 5 — Rent Workers for Power Core Plots** — finds empty worker slots on
  Power Core plots across enabled regions, selects the best-fit rentals within
  configurable DEC-per-worker and total-budget limits, and submits rental transactions.

**Config dialog**

- Per-account config stored in DB (`land_manager_config` table).
- Configurable fields: enabled regions, Action 2 strategy order, service fee % and
  recipient, fee exemptions (region + tract pairs), Action 4 per-resource strategy,
  hub split %, Action 5 max DEC per worker / min plot PP / total budget cap.

**Region overview panel**

- Displays current resource balances, harvestable status and cost/status per enabled region.

**DB logging**

- Harvest runs, fee payments, make-harvestable steps, mythic harvests and worker rentals
  are all recorded to dedicated log tables for auditability and admin visibility.
- `land_manager_run` table stores a per-run summary (status, actions run, harvested
  totals, fees paid, DEC earned/spent, workers rented).

**Admin page — Fees Received section**

- New `FeesPaidSection` on the admin dashboard shows daily fee totals aggregated across
  all players, with distinct contributor names.
- Amounts displayed are the **received** amount (gross × 0.9) accounting for the 10 %
  Splinterlands resource-transfer fee.

#### Resource page updates

- **Lustrous Potion as AURA price source** — Lustrous Potion (`LUSTROUS`) added as a
  new AURA price source alongside Capacity Flux. Appears in the AURA Price Sources box,
  the resource preset buttons, and the per-AURA unit price calculation.

### Changed

- **Wagon Repair Kit crafting costs updated** — costs revised to:
  AURA 1,250 · Wood 17,500 · Stone 7,000 · Iron 1,750.
  Updated in the resource conversion calculator preset, the player crafting overview, and
  the AURA-per-unit price derivation.

### Fixes

- **GFA multiplier** — For the planner the GFA is reduced from 5 to 1.

---

## [v1.0.1] - 2026-05-09

### Fixes

- **Worker container missing env vars** — the `worker` service in `docker-compose.yml`
  was not passed `CACHE_INVALIDATE_TOKEN` or `NEXT_PUBLIC_BASE_URL`. As a result the
  post-job cache-refresh HTTP call was silently skipped after every nightly run,
  leaving the in-memory cache in the `app` container stale until the next page cold-load.
  Both variables are now forwarded to the worker:
  - `NEXT_PUBLIC_BASE_URL: http://app:3000` — uses the Docker Compose service name so
    the worker can reach the app within the internal Docker network.
  - `CACHE_INVALIDATE_TOKEN: ${CACHE_INVALIDATE_TOKEN:-}` — passes the token through
    from the `.env` file (already required by the `app` service).

---

## [v1.0.0] - 2026-05-08

### Summary

First versioned release. Establishes the production infrastructure: multi-stage
Docker image with standalone Next.js output, a dedicated long-running worker
process, DB-based structured logging, and an admin dashboard with live job status
and manual trigger support.

### Added

#### Docker Infrastructure

- **Multi-stage Dockerfile** (`base → builder → runner`) replacing the previous
  single-stage build. The runner image contains only production artefacts —
  standalone Next.js output, worker source, and globally pinned CLI tools
  (`prisma`, `tsx`, `dotenv`). Significantly smaller final image.
- **Non-root user** (`nextjs:nodejs`) in the runner stage for improved container
  security.
- **Reproducible builds** — switched from `npm install` to `npm ci`.
- **Dummy `DATABASE_URL` build arg** — `prisma generate` no longer requires a
  real database at build time; the ARG is scoped to the builder stage only.
- **`APP_VERSION` build arg** — version string is baked into the image at CI
  build time and exposed as `process.env.APP_VERSION` at runtime.
- **Separate service containers** in `docker-compose.yml`:
  - `migrate` — one-shot init container that runs `prisma migrate deploy` before
    `app` and `worker` start. Exits with code 0 on success; restarts are disabled.
  - `worker` — long-running process running the background data pipeline.
  - `app` — the Next.js web application.
- **`docker-entrypoint.sh`** — updated to `exec node server.js` (standalone output).
- **`docker-entrypoint-worker.sh`** — updated with explicit `--tsconfig` flag.

#### Worker Process (`src/scripts/worker.ts`)

- Long-running Node.js process with two independent schedule loops:
  - **Daily loop** — triggers at 01:00 AM local time.
  - **Weekly loop** — triggers on Sunday at 02:00 AM local time.
- **Graceful shutdown** (`src/scripts/lib/graceful-shutdown.ts`) — handles
  `SIGTERM`/`SIGINT` with `interruptibleSleep` so containers stop cleanly.
- **Stale run recovery** — on startup, any `WorkerRun` records stuck in
  `running` status are marked `failed` (handles unclean restarts).

#### DB-Based Logging

- **Removed Winston** — no more file-system log files or the `winston` dependency.
- **`Log` Prisma model** — structured logs are written to the `logs` DB table with
  `level`, `message`, `meta` (JSON), and `created_at`.
- **`logger.server.ts`** rewritten — console output in development + fire-and-forget
  DB write. Exports `logger.info/warn/error(message, meta?)` and `logError(ctx, err)`.
- **Log pruning** — daily job prunes log entries older than 5 days.

#### Job Tracking

- **`WorkerRun` Prisma model** — records `job_type`, `status`
  (`running`/`completed`/`failed`), `started_at`, `finished_at`, `duration_ms`,
  and optional `error` per run.
- **Worker run pruning** — daily job prunes `WorkerRun` records older than 30 days.
- **`dataJobs.ts`** shared service — `runDailyJob()`, `runWeeklyJob()`, and
  `runJobWithTracking()` are shared between the worker process and the admin
  manual-trigger action; no duplicate pipeline logic.

#### Admin Dashboard

- **Worker Status section** — shows last run details (status chip, started,
  finished, duration, error) for the daily and weekly jobs.
- **"Run now" buttons** — manually trigger a daily or weekly job from the admin
  UI. Guards against duplicate runs (blocked if a run is already `running`).
  Uses `setImmediate` for fire-and-forget execution so the HTTP response is
  immediate.
- **Auto-polling** — the Worker Status section polls `getWorkerRunStatus()` every
  5 seconds while any job is in `running` state.
- **DB-backed log viewer** rewritten — paginated log table with level filter and
  text search. Replaces the previous file-system log reader.
- **Version display** — admin page shows the `APP_VERSION` baked in at build time.

#### CI/CD

- **`ci.yml`** — builds and pushes `gamerbeaker/splinter-lands-next:latest` on
  every push to `main`; build-only check on pull requests.
- **`release.yml`** — triggered by `v*` tags. Builds and pushes a versioned Docker
  image, extracts the changelog entry for that version, and creates a GitHub
  Release with full setup instructions.
- **`.env.example`** — documents all required environment variables.
