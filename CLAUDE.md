# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A prototype buyer cabinet for a trading company: the buyer opens their order request, sees how it is being processed, what is offered for each line, the total, and downloads a PDF invoice. A minimal staff admin drives the order through its lifecycle. It is a test assignment; the brief is `promt.txt`, and `README.md` holds the rationale for the status model (keep its tables in sync when statuses or transitions change).

All user-facing text, API error messages, code comments and the README are in **Russian** — keep new ones in Russian. API exception messages are shown to users verbatim.

## Commands

pnpm 12 workspaces (`apps/*`, `packages/*`), Node ≥ 22.12. Package names: `@cabinet/api`, `@cabinet/client`, `@cabinet/admin`, `@cabinet/ui`, `@cabinet/api-client`.

```bash
# Local development
cp .env.example .env
pnpm install
pnpm db:up            # PostgreSQL in Docker on host port 5433
pnpm db:migrate       # apply existing migrations (prisma migrate deploy)
pnpm db:seed          # create order 853933 from materials/; no-op if it exists
pnpm db:seed --force  # reset the order to the base state
pnpm dev              # API :3000, client :5173, admin :5174

# Checks
pnpm typecheck        # tsc / vue-tsc in every package
pnpm lint             # eslint . (one flat config at the root)
pnpm test             # vitest in every package
pnpm build

# One package / one test
pnpm --filter @cabinet/api test
pnpm --filter @cabinet/api exec vitest run src/orders/order-status.machine.spec.ts
pnpm --filter @cabinet/client exec vitest run -t "итог"

# Schema changes
pnpm --filter @cabinet/api db:migrate --name <name>   # prisma migrate dev: create a migration
pnpm openapi          # regenerate OpenAPI schema + frontend types (see below)

# Whole stack in Docker: client :8080, admin :8081, API :3000
docker compose up --build
docker compose down -v   # also drops the database
```

- `docker compose up` and `pnpm dev` both bind port 3000 — run one at a time.
- The DB is mapped to host port **5433** on purpose (5432 is often taken by another local PostgreSQL). Don't change it back.
- `nest build` deletes `apps/api/dist` first. Running `pnpm build` or `pnpm openapi` while `pnpm dev` is up breaks the watching API server. With the dev server running, regenerate types with `node apps/api/dist/openapi.js && pnpm --filter @cabinet/api-client generate` instead.
- Swagger UI: http://localhost:3000/api/docs.

## Architecture

```
apps/api       NestJS 12 (ESM) + Prisma 7 + PostgreSQL — REST API, PDF invoices, demo scenarios, seed
apps/client    Vue 3 + Vite + Tailwind 4 — buyer cabinet
apps/admin     Vue 3 + Vite + Tailwind 4 — staff admin
packages/ui          shared Vue components, Tailwind theme, money/date/plural formatters
packages/api-client  types generated from OpenAPI + openapi-fetch wrapper used by both frontends
docker/        Dockerfiles (one for the API, one shared by both frontends), nginx config, API entrypoint
materials/     assignment input data — seed source and PDF sample; do not modify
```

### The status model (core of the project)

An order has three independent kinds of state. Do not merge them into one chain.

| Axis | Where it lives |
|---|---|
| Order processing (`OrderStatus`) | stored on the order; changes only through allowed transitions |
| Payment (`PaymentStatus`) | **never stored** — derived by `derivePaymentStatus` from invoices and whether any item is still pending |
| Line item (`ItemStatus`: `pending` / `matched` / `unavailable`) | stored on the item |

- `apps/api/src/orders/order-status.machine.ts` is the single place that defines transitions, their conditions and the Russian refusal reasons (`decideAction`, `availableActions`). `order-calc.ts` computes totals, payment status and `isFinal`. Both are pure and unit-tested; change rules there, not in the service or the UI.
- `orders.service.ts` performs every change through the private `mutate()` wrapper: one transaction, an `OrderEvent` log entry, `updatedAt` bump, and clearing `demoScenarioKey`. A refused action is a `409` with the reason.
- `offer_partial ↔ offer_ready` switches automatically when the last pending item is resolved or an item is sent back to matching — there is no button for it.
- **Invoice rule** (`syncInvoice`): an invoice is a snapshot of lines (`InvoiceLine`), not live data. The single unpaid invoice always covers every matched item not yet in a paid invoice; when the selection changes after the offer is published, the old unpaid invoice is voided and a new one issued in the same transaction (`DEMO-853933` → `DEMO-853933-2`). Paid invoices never change; items matched after payment get an additional invoice. `partially_paid` describes the whole order: a paid invoice plus either an unpaid one or items still pending — so a fully paid invoice can sit on a partially paid order.
- `order.mapper.ts` builds two views of the same record: `toOrderDto` for the buyer (void invoices hidden) and `toAdminOrderDto` (adds the event log, `actions` with `allowed`/`reason`, `itemsEditable`, `lockedItemIds`).
- Money is integer kopecks everywhere; quantity is `Decimal(12,3)`.

Adding or renaming an order status touches: the Prisma enum + a migration, the machine, `demo/scenarios.ts`, regenerated OpenAPI types, the client's `status-copy.ts` (`ORDER_STATUS`, `STAGES`) and the `describe()` switch in `order-view.ts`, the admin's `labels.ts`, and the README tables. Most of these are `Record<OrderStatus, …>`, so `pnpm typecheck` points at what is missing.

### API → frontends contract

The API is the source of truth. DTOs in `apps/api/src/**/dto` carry explicit `@ApiProperty` decorators; `pnpm openapi` builds the API, writes `packages/api-client/openapi.json`, and generates `packages/api-client/src/schema.d.ts`. Both files are committed and generated — never edit them by hand. After changing a DTO or a controller, run `pnpm openapi`, otherwise the frontends won't see the change. `packages/api-client/src/index.ts` exposes short type aliases and `createApiClient()`.

`packages/ui` and `packages/api-client` are consumed as TypeScript source (`exports` → `src/index.ts`); they have no build step.

### Buyer cabinet (`apps/client`)

`useOrder` polls the order every 5 s while the tab is visible → `buildOrderView(order)` in `features/order/order-view.ts` turns the API response into everything the buyer reads (status badges, "what is happening now", required/optional action, stepper steps, invoice notes, totals wording, pending-item wording) → components only render that view model. Buyer-facing wording belongs in `order-view.ts` / `status-copy.ts`, and `order-view.spec.ts` asserts it for every order state. The eight statuses are folded into five stepper stages (`STAGES`); payment is deliberately not a stepper step.

A line without an offer must never look free or broken: no `0 ₽`, dash or empty cell — the price cell carries words, and a total without priced items is `amountKopecks: null`. While any item is pending the total is labelled as preliminary; finality comes from the server's `totals.isFinal`.

### Admin (`apps/admin`)

`useAdminOrder` loads and polls the order and wraps every staff action in `run()` (locks buttons, shows the server's refusal reason, refreshes). The UI does not decide which transitions are possible — it renders `order.actions` from the API. Staff-facing wording lives in `labels.ts` and intentionally differs from the buyer's.

### Demo scenarios and seed

`apps/api/src/demo/scenarios.ts` is a pure builder of ten complete order states from `materials/`; `apply-scenario.ts` replaces the order with one of them in a transaction. The seed (`src/seed/run.ts`) applies the base scenario `offer_partial` — the state described in the assignment (9 of 10 items matched, 131 786 ₽) — only if the order does not exist yet. `/api/demo/*` returns 404 unless `DEMO_MODE=true`; the client's demo panel and the admin's scenario picker hide themselves on that 404. Item 10 has no offer in `materials/`; the product used in "everything matched" scenarios (`DEMO-010`) is invented for the demo.

`materials/positions.csv` starts with a UTF-8 BOM, which the loader strips.

### PDF invoice

`invoices/invoice-pdf.service.ts` renders the invoice with pdfmake 0.3 from the `InvoiceLine` snapshot, mirroring `materials/invoice-demo.pdf`. Roboto TTFs with Cyrillic live in `apps/api/assets/fonts` and are resolved relative to the module, so the path works from both `src/` and `dist/`. The layout is tuned to fit ten lines on one page — re-check the page count after changing it.

## Things that will bite

- **Links between the two frontends are runtime config**, not `VITE_*`: `/config.js` sets `window.__APP_CONFIG__`. In dev it is `apps/*/public/config.js`; in Docker nginx generates it from `ADMIN_URL` / `CLIENT_URL` (root `.env` → compose). `docker/nginx.conf` is therefore an envsubst template.
- **API is ESM** (`"type": "module"`, `module: nodenext`): relative imports need the `.js` extension. Classes used for Nest DI or as DTOs must be value imports, not `import type` — `consistent-type-imports` is switched off for `apps/api` for this reason.
- **Prisma 7**: the client is generated into `apps/api/src/generated/prisma` (gitignored; `dev`, `build` and `typecheck` regenerate it), uses the `@prisma/adapter-pg` driver adapter, and is configured in `prisma.config.ts`. Prisma no longer reads `.env` by itself — the root `.env` is loaded with `process.loadEnvFile` in `prisma.config.ts` and `src/config/env.ts`.
- **Pinned versions**: `prisma` / `@prisma/client` / `@prisma/adapter-pg` are pinned to exactly `7.10.1` (npm's `latest` tag points at an 8.0 release candidate); TypeScript is `~6.0.3` because `@nestjs/cli` and `typescript-eslint` don't accept 7 yet; `packages/api-client` uses TypeScript 5.9 for `openapi-typescript`. Don't bump these in passing.
- **pnpm 12 `allowBuilds`** (`pnpm-workspace.yaml`): a new dependency with an install script fails the install with `ERR_PNPM_IGNORED_BUILDS` until it is listed there as `true` or `false`.
- **Dockerfiles copy every workspace `package.json` by name.** Adding a workspace package means updating both `docker/api.Dockerfile` and `docker/web.Dockerfile`.
- **Tailwind 4 scans `packages/ui` only through `@source "../"`** in `packages/ui/src/styles/theme.css`. Tone classes in `packages/ui/src/tones.ts` are spelled out in full so the scanner finds them — don't assemble class names dynamically.
- **Tests are unit tests of pure functions** (Vitest, node environment); there are no DB or DOM tests. Behaviour that needs the database or a browser has to be checked against a running stack.
