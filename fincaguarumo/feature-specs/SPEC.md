# SPEC: Bulk daily price editor

Companion to `GOAL.md`. Where this spec conflicts with what the repo actually does, **report the conflict and propose an adjustment** rather than silently picking one.

## 1. Scope summary

| Area | Change |
|---|---|
| Supabase | New `daily_prices`, `pricing_settings`, `price_change_log` tables (migrations) |
| Admin backend | New "Pricing calendar" page: range selection, bulk set, preview, undo |
| Shared lib | One pure `computeQuote()` used by public calendar, quote API and checkout |
| Public site | Calendar reads `daily_prices`, falling back to season rules |
| Stripe | Checkout amount from server-side quote; verify Adaptive Pricing behavior |
| Sanity | `pricingRules` stays as the fallback and for discounts, fees, taxes. No schema change required in phase 1 |

## 2. Pricing model

### 2.1 Precedence (for each night)

1. `daily_prices` row for that date (explicit admin price)
2. Season rule from Sanity `pricingRules` (`ruleType = seasonal`, matched by `startDate`/`endDate` or `season`)
3. `base_rate` rule from Sanity

If none yields a price, the date is **unbookable** and flagged in the admin UI as "no price".

### 2.2 Quote composition

```
nightly_subtotal = sum(price for each night in [checkIn, checkOut))
long_stay_discount = best matching Sanity `discount` rule (minimumNights <= nights), applied to nightly_subtotal
fees = Sanity `fee` rules (fixed amounts)
taxes = Sanity `tax` rules (percentage, applied per existing logic)
total = nightly_subtotal - long_stay_discount + fees + taxes
```

Keep the **existing** order of operations for discounts, fees and taxes. Replicate whatever the current code does, and add tests that lock in current outputs for a set of sample stays *before* refactoring.

### 2.3 Unit of price (verify in code)

The Sanity schema describes `basePrice` as "per person per night". Determine whether the live calculation is per person or per property, and **preserve it**. `daily_prices.price_minor` uses the same unit as the existing price it replaces. Record the finding in the phase 0 summary.

### 2.4 Website price derivation from Airbnb price

```
website_price = round_rule( max(floor, airbnb_price * (1 - discount_pct / 100)) )
```

- `discount_pct` default `15.5` (host-only fee model), editable in `pricing_settings`.
- `round_rule` is one of: `none`, `nearest_1`, `nearest_5` (default `nearest_1`). Applied only here.
- `floor` is an optional minimum price from settings. Warn, don't block, if the computed price falls below it, and apply the floor.
- Admin may instead set the website price directly (`source = 'manual'`). Both routes store the final `price_minor`.

## 3. Data model (Supabase)

Use migrations. Adapt names to existing conventions and existing tables. If a price table already exists, **extend it rather than duplicating it**.

```sql
-- One explicit price per night.
create table daily_prices (
  date            date primary key,
  price_minor     integer not null check (price_minor > 0),
  currency        char(3) not null,                   -- must equal pricing_settings.currency in v1
  airbnb_price_minor integer,                         -- optional reference, in airbnb_currency
  airbnb_currency char(3),
  source          text not null default 'manual'
                  check (source in ('manual','bulk','airbnb_derived','import')),
  updated_by      uuid,
  updated_at      timestamptz not null default now()
);

-- Singleton settings row.
create table pricing_settings (
  id                 boolean primary key default true check (id),  -- enforces one row
  currency           char(3) not null default 'USD',  -- canonical currency; must be a Stripe settlement currency
  discount_pct       numeric(5,2) not null default 15.5,
  rounding           text not null default 'nearest_1',
  floor_minor        integer,
  crc_per_unit       numeric(12,4),                   -- helper rate, manually maintained (phase 3)
  updated_at         timestamptz not null default now()
);

-- Audit log: one row per bulk action, storing enough to undo it.
create table price_change_log (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  created_by    uuid,
  action        text not null,                        -- 'bulk_set' | 'bulk_adjust' | 'bulk_reset' | 'undo'
  params        jsonb not null,                       -- ranges, weekday filter, input values
  before        jsonb not null,                       -- [{date, price_minor|null, ...}]
  after         jsonb not null,
  undone_by     uuid references price_change_log(id)
);
```

**RLS:**
- `daily_prices`: public `select` (or serve via a server route if the repo avoids public reads). No public writes.
- `pricing_settings`, `price_change_log`: no public access.
- All writes via server code using an authenticated admin check.

Bookings stay in their existing table. The pricing calendar reads it to show booked nights read-only.

## 4. Shared pricing library

Create `lib/pricing/` (adapt to repo layout):

- `computeQuote(input): Quote`: **pure, no I/O**. Input includes `checkIn`, `checkOut`, `guests`, a `dailyPrices` map, `seasonRules`, `discountRules`, `feeRules`, `taxRules`, `currency`. Returns per-night lines, subtotal, discount, fees, taxes, total, and `missingDates[]`.
- `deriveWebsitePrice({ airbnbPriceMinor, settings })`: implements section 2.4.
- `loadPricingContext(dateRange)`: server-side data fetching (Supabase plus Sanity). Kept separate from the pure functions.

All money is integer minor units. Use `Intl.NumberFormat` for display only.

**Tests (required):**
- Golden tests for sample stays, written against the *current* behavior before changes, then kept green after
- Explicit price beats season; season fallback; missing date reported
- Long-stay discount thresholds, boundaries and ordering
- Date handling: no timezone drift (treat dates as plain `YYYY-MM-DD`, never `Date` with a local timezone), check-out night excluded, DST edges
- `deriveWebsitePrice`: rounding, floor, 0 and large inputs

## 5. Admin UI: "Pricing calendar"

Route in the existing admin area (follow existing auth and layout).

### 5.1 Calendar view
- Month grid with prev/next. Several months visible on desktop (e.g. 2 to 3).
- Each day shows: effective price, and a marker for its source (explicit / season fallback / none).
- Booked nights are shown in a distinct style and are read-only for pricing display.
- Range selection: click start, click end (also shift-click, and click-drag on desktop). Multiple ranges via ctrl/cmd-click. Mobile must work with tap-tap.
- Past dates are disabled.

### 5.2 Edit panel (side panel or bottom sheet on mobile)
Shows the selected range(s) and the number of nights, and offers:

1. **Set Airbnb price**: input a number. Shows the computed website price live, using the settings.
2. **Set website price directly**: input a number, which bypasses the discount.
3. **Adjust by %** (e.g. +10% or -5%) relative to the current effective price.
4. **Reset to season default**: deletes the explicit rows.
5. **Weekday filter** (optional, phase 3): apply only to chosen weekdays.

Rules:
- A **preview step** is required before saving: a table of date, old price, new price, plus the count and a summary (e.g. "Applying to 14 nights, average change +12%").
- Require explicit confirmation if any single change exceeds ±50% or the new price is below the floor.
- Max 366 dates per action.
- After save, show a toast with **Undo**.

### 5.3 History
List of recent `price_change_log` entries with date, user, summary, and an **Undo** button for the most recent non-undone entries. Undo restores the `before` snapshot and warns if affected dates were changed since.

### 5.4 Settings
A small form for `pricing_settings` (currency is read-only after first save, with a note on why).

## 6. Public site changes
- Calendar and price display read `daily_prices` (plus season fallback) via the shared library.
- Dates with no price are shown as unavailable for booking.
- Revalidation: after any admin save, call `revalidatePath`/`revalidateTag` for the affected pages, or otherwise bust the cache the calendar uses. Verify what the site does today.
- Quote endpoint: `POST /api/quote` runs `computeQuote` on the server from `checkIn`, `checkOut`, `guests` only.

## 7. Currency and Stripe

### 7.1 Facts to respect (verified against Stripe docs, re-check during implementation)
- Adaptive Pricing works with **Checkout Sessions** (including Elements with Checkout Sessions). It is **not** supported with the Payment Intents API.
- It requires your price currency to be one of your **settlement currencies**.
- Stripe applies a **2 to 4% conversion fee** to the exchange rate shown to the customer, so foreign guests see a price slightly higher than a plain conversion. The merchant receives the same amount in the default currency.
- It converts at **checkout**. A calendar on your own site won't show guest-currency prices unless you build that yourself.

### 7.2 Decisions (defaults, owner may change)
- **Canonical currency = the Stripe charge/settlement currency** (USD per the current Sanity schema). All of `daily_prices` is stored in it.
- The Airbnb listing is in **CRC**. In phase 1 the admin enters the Airbnb price **in the canonical currency**. In phase 3, optionally allow typing the Airbnb price in CRC, converting with `pricing_settings.crc_per_unit` (manually maintained), and storing the original CRC value in `airbnb_price_minor`/`airbnb_currency` for reference.
- The public calendar shows prices in the canonical currency. Optional: an "approx. in your currency" hint via a cached exchange rate, clearly labeled as an estimate.

### 7.3 Checks
- Confirm the current integration uses Checkout Sessions. If it uses Payment Intents, report it and propose a migration as a separate task. Do not migrate silently.
- Confirm Adaptive Pricing is enabled in the Stripe Dashboard (test mode first) and test with a non-USD location.
- The Checkout Session amount comes **only** from the server-side `computeQuote`. Store the quote snapshot (line items, total, currency, version) with the booking.
- Note for the owner: the 2 to 4% guest-side conversion fee affects price competitiveness against Airbnb for foreign guests.

## 8. Security, validation and edge cases
- Admin-only server actions or routes. Check the session on every write.
- Validate all inputs server-side (dates, ranges, positive integers, currency match).
- Idempotent bulk writes (single transaction or RPC with upsert), logging inside the same transaction.
- Concurrent edits: last write wins, but the undo warns on mismatch.
- Never change the price of nights on **confirmed bookings** retroactively. Bookings keep their stored quote snapshot.
- No timezone-dependent date logic. Dates are strings or `Temporal.PlainDate`-style values.
- Rate-limit `/api/quote`.

## 9. Phases

Each phase is its own branch/PR. Stop and report after each.

**Phase 0: Discovery (no code changes)**
- Map the current pricing flow, files, tables and queries.
- Answer section 10 questions where the code allows.
- Add golden tests for the current quote behavior.
- Deliverable: a short written summary plus the proposed adjustments to this spec.

**Phase 1: Data and shared library**
- Migrations for the three tables, RLS, seed `pricing_settings`.
- `lib/pricing` with `computeQuote`/`deriveWebsitePrice`, wired into the existing calendar and quote paths behind unchanged UI.
- Acceptance: with no rows in `daily_prices`, outputs are identical to before (golden tests green). Inserting a row changes the price for that date only.

**Phase 2: Admin pricing calendar (MVP)**
- Calendar view, range selection, set Airbnb price or website price, preview and confirm, audit log, undo, cache revalidation.
- Acceptance: criteria 1 to 5 in `GOAL.md`. Works on mobile.

**Phase 3: Convenience**
- Adjust by %, weekday filter, CRC input with a manual rate, copy a range to another range (e.g. "same as last July"), CSV export or import of `daily_prices`.

**Phase 4: Checkout and currency hardening**
- Section 7 checks, Stripe test-mode runs including a non-USD location, quote snapshot on bookings.

**Phase 5 (optional, future)**
- Add a price *feed* as another `source` (e.g. a PMS API) that writes **proposals** for approval rather than live prices. Not part of this work.

## 10. Open questions (resolve from the code first; ask the owner only what's left)

1. Is `basePrice` per person or per property per night in the live calculation? (section 2.3)
2. What tables and columns already hold calendar prices in Supabase? Extend or replace?
3. Does the current Stripe integration use Checkout Sessions or Payment Intents? Is Adaptive Pricing already enabled?
4. How are seasons currently matched: by `startDate`/`endDate` ranges or by the `season` enum? Are the 5 seasons stored in Sanity `pricingRules` documents, one per season?
5. What is the exact current order of discount, fees and taxes?
6. Does the owner want a minimum-nights rule per date range? (Not in this spec. Flag only.)
7. Preferred rounding (whole units vs. nearest 5) and the floor price.
8. Is the admin backend inside the Next.js app (route group) or Sanity Studio only? The spec assumes the Next.js app with its own auth.
