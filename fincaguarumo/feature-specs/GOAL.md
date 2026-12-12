# GOAL: Bulk daily price editor for the vacation rental website

> Read this file first, then read `SPEC.md`. This file says *what and why*. `SPEC.md` says *how*.

## Objective

Let the site admin set nightly prices for the rental **by selecting date ranges on a calendar** in the admin backend, so the website's prices can track what the owner charges on Airbnb with a few clicks instead of editing season rules.

Website price = Airbnb price minus a configurable discount (default 15.5%, the Airbnb host-only fee that the website doesn't pay), with rounding and floor rules.

## Why

- The owner changes Airbnb prices ad hoc based on occupancy. The website currently only supports 5 seasons plus a long-stay discount, so it drifts out of sync.
- Airbnb's own pricing logic (last-minute and early-bird promos, etc.) is **out of scope** and must not be replicated. The website follows the owner's **base nightly price** only.
- No paid channel manager, scraper, or Airbnb integration is part of this work. The owner types prices in by hand. Keep the design open so an automated price feed can be added later as another `source`.

## Current stack (inspect the repo to confirm; do not assume)

- Next.js (website and admin backend)
- Sanity: content plus the existing `pricingRules` document type (seasons, discounts, fees, taxes)
- Supabase: stores calendar prices and is read by the front-end calendar
- Stripe: checkout, with Adaptive Pricing for guest-currency display (to be verified, see SPEC section 7)
- Airbnb listing is priced in Costa Rican colones (CRC)

## Success criteria (definition of done)

1. Admin can select one or more date ranges on a calendar and set a price for them in a single action, with a preview and a confirmation.
2. Admin can enter the **Airbnb price** and have the website price computed automatically (discount, rounding, floor), or override the website price directly.
3. Prices are stored per date in Supabase. Dates with no explicit price fall back to the existing season rules from Sanity. Existing behavior must not regress.
4. The public calendar and the checkout quote use **one shared pricing function**. The server recomputes the quote at checkout and never trusts client-sent prices.
5. Every bulk change is recorded in an audit log and the last bulk change can be undone.
6. Stripe checkout charges the correct amount, and guest-currency display behaves as documented in SPEC section 7.
7. Unit tests cover the pricing function. The changed flows work end to end (admin edit, public calendar, quote, checkout in test mode).

## Non-goals

- Scraping Airbnb or integrating with any PMS, channel manager or dynamic pricing tool (future work only)
- Replicating Airbnb promotions, smart pricing, or length-of-stay logic beyond the existing long-stay discount rule
- Availability or booking sync changes (existing iCal or booking logic stays as is)
- Multi-property support (design for one property, but don't hardcode in ways that make a second one painful)

## How to work

1. **Explore before writing.** Read the existing pricing code path end to end: the Sanity `pricingRules` schema, the Supabase tables and queries, the front-end calendar component, the quote and checkout code. Write a short summary of what you found and any conflict with `SPEC.md` before implementing.
2. **Resolve the open questions in SPEC section 10** by reading the code first. Ask the owner only about what the code can't answer, and ask all questions in one batch.
3. **Work in the phases defined in SPEC section 9.** One phase per branch or PR. Stop and report after each phase, and do not start the next without confirmation.
4. **Keep changes small and reversible.** Add new tables and columns via migrations. Do not drop or rewrite existing price data. Back up or snapshot before any data migration.
5. **Money rules:** store prices as integers in minor units, with an explicit currency code. No floating point for money. Rounding happens in one place only.
6. **Security:** all writes go through server-side code that checks the admin session. Never expose the Supabase service role key to the browser.
7. **Don't invent facts about Stripe or Supabase behavior.** If unsure, check the official docs, or test in Stripe test mode.
8. Match the repo's existing conventions: lint, formatting, folder structure, component library.

## Out-of-band notes for the owner

- Edit Airbnb prices in Airbnb as usual. This tool is where the website prices get set afterwards.
- Prices on the website are "Airbnb base price minus discount". Airbnb promotions are deliberately not mirrored.
