# SplitCart + FirstBite — Swiggy-inspired ordering prototype

**One Restaurant. One Shared Cart. FirstBite Tastings. Individual Bills. Separate Payments. One Delivery.**

Frontend-only React prototype (hackathon concept, not an official Swiggy product). One app, two features that share
the same restaurants, menus, cart, billing, checkout, tracking and visual system:

- **SplitCart**: a group orders from one restaurant via a shared room, each person pays their own bill, and the creator places one consolidated order.
- **FirstBite**: after choosing a regular meal, a customer can optionally add a small, restaurant-defined tasting portion; after delivery they can rate it and save the full-size dish for a future order.

## Run

```bash
npm install
npm run dev            # Vite dev server (this computer only)
npm run dev:lan        # dev server reachable from phones on the same Wi-Fi (use for real QR scanning)
npm run build          # production build -> dist/
npm run build:single   # single self-contained HTML -> dist-single/index.html (open directly)
npm test               # billing + FirstBite rule tests (node:test)
```

## Live rooms: scan the QR with a real phone

```bash
npm install
npm run demo        # builds the app and starts the live demo server
```

1. On the laptop, open the **Network** address it prints (e.g. `http://192.168.1.20:4173/`). The QR is built from it automatically, so `localhost` works too.
2. Start a group order. The Waiting Room shows a green **Live** badge and a QR code.
3. Friends on the same Wi-Fi scan it with their phone camera. The app opens on their phone with the room code filled in and shows whose room it is. They enter a name and join.
4. Everyone's food, payments, the locked cart, the one group order and the tracking update live on every phone (server-sent events).

Development: `npm run dev:lan` runs the same live room API inside the Vite dev server.
Hosting: `npm start` serves `dist/` plus the API on `PORT` (default 4173). It runs on any Node host (Render, Railway, a VM). Rooms are kept in memory and cleared when the server restarts.

**Demo friends:** in the Waiting Room the creator can add demo friends. Each one joins, picks a dish (some also add a FirstBite tasting) and pays on their own a moment after the cart is locked, so you can show the whole flow alone.

**Standalone file:** `dist-single/index.html` (`npm run build:single`) works with no server. Solo orders and group orders with demo friends work, but other phones can't join. The Waiting Room says so.

## Demo script

**Solo (≈1 min):** Home → *Order for yourself* → pick Punjab Tandoor House → add Dal Makhani → FirstBite options appear
(Sweet Lassi is sold out) → add a tasting → remove the meal to see the tasting auto-removed with an explanation →
re-add → Review cart → Checkout (tick "make this attempt fail" to demo Failed → Retry) → confirmation → Tracking
(Skip ahead) → rate the tasting → *Add full-size … to my next order* → it appears on Home under "Saved for your next order".

**Group (≈2 min):** run `npm run demo` → *Start a group order* → share the QR → a friend scans it and joins on their phone
(or add demo friends) → each person adds their own food, and the FirstBite pop-up offers a tasting after their first meal →
Group cart (items grouped by person, tastings tagged) → Bills (reconciliation check) → creator locks the cart and every phone
moves to payment → each person pays on their own phone → creator places one order → shared tracking → each owner rates their tastings.

## Code map

| Path | Purpose (replace with backend later) |
|---|---|
| `src/config/fees.js` | Illustrative tax/fees + FirstBite limits |
| `src/data/restaurants.js` | Mock restaurants, menus and per-restaurant FirstBite options (portion, price, stock) |
| `src/lib/billing.js` | Pure bill calculator in integer paise (meals + tastings, fee splitting) |
| `src/lib/firstbite.js` | Pure FirstBite rules: eligibility, per-person limit, shared stock, orphan pruning |
| `src/lib/order.js` | Immutable order snapshot (one order for solo or group) |
| `src/lib/room.js` | Room code + participant-name validation |
| `src/lib/joinLink.js` | Build/parse QR join links; checks whether a link is phone-reachable |
| `src/state/reducer.js` | Pure order/room rules, shared by the browser and the server (ownership, FirstBite, payments, demo friends) |
| `src/state/store.jsx` | Device state + live sync: room actions go to the server, updates stream back |
| `server/` | Live room server: in-memory rooms, JSON API, server-sent events, static hosting (`npm run demo`) |
| `src/components/` | Shell (header, back button + steps, switcher, footer), FirstBite panel, shared UI (food photo, QR, scanner) |
| `src/views/` | Entry (home, restaurants, create/join), Room (waiting, menu, cart), Checkout (bills, payments, solo checkout, confirmation, tracking, feedback) |

## Rules implemented

**FirstBite**: options come from the restaurant's own mock data; shown only after that person has a regular meal from
that restaurant and before payment; never auto-added and never orderable alone; clearly tagged "tasting portion" with
portion size, price and stock; sold-out and group-exhausted options are not purchasable; removing a person's last meal
or switching restaurant removes their tastings with an explanation; each tasting is attributed to the person who added
it; feedback and full-size reorder unlock only once the order is delivered, and only the owner can rate.

**Billing**: each person pays own meals + own tastings + tax; delivery and platform fees are charged once per order and
split equally; leftover paise go one each to the earliest joiners, so individual bills sum exactly to the group total.

**Payments**: separate Pay Now per person (UPI / card / netbanking, simulated); Pending, Processing, Paid, Failed;
failed payments can be retried; only the creator can place the group order and only when everyone is Paid.

## Assumptions (easy to change)

- Max 1 of each tasting per person (`FIRSTBITE_CONFIG.maxPerPersonPerTasting`); tasting stock is shared by the whole group.
- Everyone in a room needs at least one regular meal before payments start; the creator can remove someone not ordering.
- The cart locks at checkout so amounts can't change mid-payment; reopening resets all payments (simulated refunds).
- Solo checkout places the order automatically once the simulated payment succeeds.
- Solo orders also get the simulated tracking screen; "delivered" is what unlocks taste feedback in both flows.
- A saved full-size dish starts a new solo order at that restaurant with the dish in the cart.

## Limitations (all simulated)

- Live rooms need the demo server (`npm run demo`) and phones on the same network, or a hosted server. Rooms live in memory, and there are no accounts or authentication.
- The in-app camera scanner needs https or localhost; over plain Wi-Fi http, use the phone's own camera app (recommended) or upload a photo of the QR.
- No real payment details are requested or processed; success/failure is simulated.
- Order IDs, rider, tracking, feedback and "next order" are mock data stored in localStorage.
- Tasting portions, prices and stock are illustrative; no ingredient, allergen or food-safety claims are made.
- Food photos are real Unsplash photographs (free under the Unsplash License), loaded by the browser at runtime: first the direct image, then Unsplash's download link for the same photo page, then a neutral placeholder. Sandboxed previews (such as a chat file preview) block outside images, so open the app in a normal browser.

## Navigation

Every screen except Home has a back button in the header. App screens are also recorded in browser history,
so the browser or phone Back and Forward buttons work too.
