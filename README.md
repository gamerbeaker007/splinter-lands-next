This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Configuration

Copy `.env.example` to `.env` and fill in the required values. Documented
sections:

- **Database** — `DATABASE_URL` (PostgreSQL).
- **SPL test API** — `NEXT_PUBLIC_SPL_DEV_API=true` points the worker and app
  at `api.mavs-sl.com` and `vapi.mavs-sl.com`. Use a separate test database:
  the worker replaces the deed snapshot and updates metric tables. Token USD
  prices still come from `prices.splinterlands.com`.
- **App** — `ALLOWED_ORIGINS`,
  `CACHE_INVALIDATE_TOKEN` (must match between the `app` and `worker`
  containers).
- **Admin auth** — `ADMIN_ACCOUNT`
  (only used for `/admin`).
- **Rental Authority (required for renting)** —
  `SPL_LAND_SERVICE_ACCOUNT`, `SPL_LAND_SERVICE_ACTIVE_KEY`. Renting is
  server-side only: the configured account signs `sm_market_rent` on behalf of
  any player who has granted it the **Rental** authority via
  [SPL Account Security](https://splinterlands.com/?p=account_security). The
  Land Manager page exposes a card that links the player directly into that
  flow. Neither env var is exposed via `NEXT_PUBLIC_*`; the UI reads the
  configured account name via a server action. See
  `.github/landmanager-feature.md` for the full design.

The worker stores the new land building details, structure fields, and pool
resources while retaining the legacy worksite label. Grain factors use the
published worksite mint rates. Ore mines produce a variable mix of ores, so no
individual iron production factor or grain equivalent is assumed. The planner
shows total ore production but leaves its DEC value unavailable. Other ores and
refined resources have no assumed factor. Factors are unavailable if the grain or resource pool has no
liquidity. Existing historical factor values are retained. Resource tracking records the
API worksite recipe costs in `costs_per_hour`. Player production summaries
record net worksite production and recipe consumption for all observed resources;
building work orders are not included. Empty or missing pools leave affected
resource values, player DEC totals, and DEC-based rankings unavailable. Mixed ore
is recorded as ORE without assuming an iron yield or price. Existing summaries
retain their legacy resource breakdown until the worker refreshes them. The
existing resource overview still covers only the legacy resource set. AURA is priced from its trade hub pool;
an absent or empty pool has no usable price. Apply pending Prisma
migrations before starting the updated worker.

Land DEC summaries include both the regional worksite pool and DEC locked in
buildings, with a theoretical maximum of 50,000 DEC per plot. Building stake is
already covered and is not included in the Land Manager's worksite stake and
unstake actions. Region and player summaries use the deed snapshot, so filtered
views still include the full worksite pool for each represented player/region.
The region summary separately counts legacy research and aura plots without
their corresponding Land 2.0 building. They transition on their first harvest;
an Ore Mine reporting IRON alone does not establish a pending transition.

Resource supply snapshots use the aggregate SPL supply endpoint: `in_region`
and `in_lp` are stored separately and `total_supply` is their sum, including
fractional units. Older snapshots retain their original regional-only
`total_supply`, with the new columns unset. Until the aggregate endpoint is
available on production, a 404 there uses the legacy leaderboards and pool data;
other errors do not fall back.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
