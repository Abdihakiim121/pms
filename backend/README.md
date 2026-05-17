# PMS Backend (NestJS)

Property Management System API. NestJS + TypeORM + MySQL, JWT auth, role-based access, branch isolation, scheduled jobs, event-driven notifications, PDF receipts.

---

## Quick start

```bash
# 1. install deps
npm install

# 2. copy env and edit DB / secrets
cp .env.example .env

# 3. start MySQL locally and create the database
#    (e.g. CREATE DATABASE pms_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;)

# 4. run dev server (DB_SYNCHRONIZE=true will auto-create tables on first boot)
npm run start:dev

# 5. seed a believable demo dataset
npm run seed:demo
```

Default super-admin (created on first boot when `SEED_SUPER_ADMIN=true`):
- email: `admin@pms.local`
- password: `ChangeMeNow!1`  ← change for any non-local environment

Demo logins (created by `seed:demo`):
- `branch.admin@demo.local` / `Demo@1234`
- `accountant@demo.local` / `Demo@1234`

---

## Logging and request IDs

The app uses **`nestjs-pino`**: structured JSON logs in production, human-readable **`pino-pretty`** output in development.

- **`LOG_LEVEL`**: `trace` | `debug` | `info` | `warn` | `error` | `fatal` | `silent`. Defaults to **`debug`** outside production and **`info`** in production.
- **Request ID**: Every HTTP request gets an `X-Request-Id` response header. If the client sends **`X-Request-Id`** or **`X-Correlation-Id`** (non-empty, no `..`), that value is reused (trimmed, max 128 chars); otherwise a new UUID is assigned.
- **`req.log`**: Route handlers and interceptors after the Pino middleware attach child loggers to the request; mutation audit lines use `audit.mutation_ok` with `userId`, `role`, `branchId`.
- **Errors**: JSON error responses may include **`requestId`** so callers can quote it when reporting issues. Unhandled exceptions are logged with `{ err, requestId, path, method }`.
- **Redaction**: `Authorization` and `Cookie` headers are redacted from automatic request logs.

---

## Schema management

Two modes, controlled by `DB_SYNCHRONIZE`:

| Env | `DB_SYNCHRONIZE` | Behaviour |
|---|---|---|
| Local dev | `true` | TypeORM auto-syncs entities → schema on boot. Fast iteration. **Don't use elsewhere.** |
| CI / Staging / Prod | `false` | Schema is owned by migrations. App auto-runs pending migrations on boot (`migrationsRun: true`). |

### Migration workflow

1. Edit an entity (or add a new one).
2. Generate the migration by diffing against the live DB:
   ```bash
   npm run migration:generate -- src/database/migrations/AddOwnerEmailToProperty
   ```
3. Inspect the generated SQL, commit it.
4. Apply locally:
   ```bash
   npm run migration:run
   ```
5. Revert the latest if needed:
   ```bash
   npm run migration:revert
   ```
6. Manually authored migration (rare):
   ```bash
   npm run migration:create
   ```

> The CLI scripts use `src/database/data-source.ts`, which reads `.env` directly via `dotenv` (it does not go through Nest's `ConfigService`).

### First-time baseline

On a fresh project with `DB_SYNCHRONIZE=false` and no migrations yet, generate one canonical baseline:

```bash
# point at an empty DB
npm run migration:generate -- src/database/migrations/InitialSchema
npm run migration:run
```

From that point on, every entity change → its own small migration.

---

## Seeds

| Seed | What it does | When |
|---|---|---|
| Super-admin bootstrap | Creates the initial super-admin from `SEED_SUPER_ADMIN_*` env vars. Idempotent. | Auto, on app boot, when `SEED_SUPER_ADMIN=true`. |
| `npm run seed:demo` | Creates 1 branch, 2 staff users, 2 properties, 6 units, 4 tenants, 2 active leases with payment schedules and historic payments, 3 maintenance requests. Idempotent — exits if demo branch already exists. | Manually, in dev/staging only. Refuses to run when `NODE_ENV=production`. |

To re-seed from scratch:

```bash
# nukes ALL tables (data + schema). Dev only.
npm run schema:drop
# bring app up so DB_SYNCHRONIZE re-creates tables (or run migrations)
npm run start:dev
# in another shell:
npm run seed:demo
```

---

## Useful scripts

```bash
npm run start:dev        # nest start --watch
npm run build            # compile to dist/
npm run start:prod       # node dist/main
npm run lint             # eslint --fix
npm run test             # unit tests
npm run test:e2e         # e2e tests
npm run typeorm -- ...   # raw TypeORM CLI
npm run postman:collection   # regenerate postman/PMS-Backend.postman_collection.json
```

---

## Architecture notes

- **Modules** own their entities: every `*.entity.ts` lives under `src/modules/<feature>/entities/`. The runtime relies on each module's `TypeOrmModule.forFeature([...])` registration; the CLI uses a glob in `src/database/data-source.ts`.
- **Branch isolation** is enforced by `resolveEffectiveBranchScope` + `applyBranchScope` helpers used in every list/find query.
- **Auth** is global: `JwtAuthGuard` is registered as `APP_GUARD`. Public routes opt out with `@Public()`. Roles enforced with `@Roles(...)` + `RolesGuard`.
- **Logging** uses `nestjs-pino`: per-request child loggers (`req.log`), correlation via `X-Request-Id`, and JSON logs in production.
- **Notifications** are event-driven via `@nestjs/event-emitter`. The scheduler emits `payment.overdue` / `payment.reminder`; listeners persist a `NotificationLog` and dispatch over mail/SMS abstractions.
- **PDF receipts** generated on demand via `pdfkit` and streamed back to the client.

---

## Environment variables

See `.env.example`. The most important non-obvious ones:

- `DB_SYNCHRONIZE` — `true` only in local dev. When `false`, migrations auto-run on boot.
- `LOG_LEVEL` — Pino verbosity; defaults by `NODE_ENV` if unset.
- `SEED_SUPER_ADMIN` — set `true` once to bootstrap the first user; safe to leave on (idempotent).
- `JWT_SECRET`, `JWT_REFRESH_SECRET` — required; the app fails to boot without them.
