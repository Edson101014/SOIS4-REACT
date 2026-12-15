# SOIS4 React

SOIS4 uses React, Vite, and TypeScript for the frontend and Node.js, Express, and TypeScript for the API. The API connects to MySQL through a `mysql2` connection pool. XAMPP’s MariaDB also works with this setup.

## Local development

Use Node.js 22.18+ on the 22.x release line, or Node.js 24+. Make sure your MySQL or MariaDB instance is running.

```powershell
npm ci
if (!(Test-Path -LiteralPath backend/.env)) {
    Copy-Item backend/.env.example backend/.env
}
```

Create `backend/.env` only on a fresh checkout. If it already exists, keep its database settings. Set `DB_PASSWORD` to the application account password. If MySQL runs on a different address, also update `DB_HOST` and `DB_PORT`.

For a new database, run the following as a database administrator. Replace `REPLACE_WITH_A_STRONG_PASSWORD` before running the SQL. The example assumes the API and database run on the same machine.

```sql
CREATE DATABASE sois4_react CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'sois4_app'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_A_STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON sois4_react.* TO 'sois4_app'@'127.0.0.1';
```

```powershell
npm run dev
```

Open [the frontend](http://127.0.0.1:5173). Vite proxies `/api` to Express, which listens on `127.0.0.1:3000` by default. Restart the development processes after changing the environment file.

## Authentication setup

Select the database listed in `DB_NAME` in a MySQL or MariaDB administrator session. Run the pending database migrations in order. For a fresh install, start with [001_auth.sql](backend/database/001_auth.sql), then run [002_employee_code_and_brands.sql](backend/database/002_employee_code_and_brands.sql) and [003_counter_incoming.sql](backend/database/003_counter_incoming.sql). The second migration assigns existing accounts an employee code in the form `EMP-000001` based on their user ID and preserves their passwords.

Create a user from the project root.

```powershell
npm run --silent user:create -- EMP-000123 "Person Name"
```

The command prints the employee code and a generated password. Employee codes accept up to 32 letters, digits, hyphens, or underscores and are case-insensitive. Store the password in a password manager and share it securely with the account owner. Repeat the command for each account.

Each sign-in opens the selection page for SONY/GMA, JBL, YAMAHA, and BEKO. The selected brand stays with the session when the page is refreshed. Select **Switch brand** to return to the four choices. Sign-in sessions expire after eight hours. The local environment example uses HTTP on loopback. When serving SOIS4 over HTTPS, set `AUTH_COOKIE_SECURE=true` so the browser sends the session cookie only over HTTPS.

## Counter and New Unit

After signing in and selecting a brand, open **Counter**, then **Incoming Process**, then **New Unit**. Counter requires an explicit account permission. To create a Counter operator, add `--counter` after the display name.

```powershell
npm run --silent user:create -- EMP-000123 "Counter Operator" --counter
```

Press Enter in **Model number** or select **Find model** to search the local model catalog for the selected brand. Administrators maintain the brand, model number, and category in `counter_models`. Selecting a catalog model fills its category and moves focus to the serial number. For an ABS model, SOIS4 starts the serial with `VI` and accepts up to 18 characters. Operators can also use an entered model number and supply its category.

Saving creates a local service report and a Counter movement, identified by `INC` and `CTR`, plus a printable receipt. The database prevents duplicate open units and makes retrying the same submission safe.

### SOIS3 source evidence

The input was the local [REALbasic binary project](sois3/sois3.rb), SHA-256 `d350aa2887aa199ddd23d887a2368913139af92e2dffbc83863ceeb3ecb7c1c7`. The REA CLI identified the file as unsupported. The trace below comes from decoding the artifact's tagged records and stored source lines. Offsets are decimal byte positions.

| Stage | Observed in SOIS3 |
| --- | --- |
| Login and modules | `LoginForm.Enter` looks up an active employee code near offset 32975232. `SoisForm.Main_Load` opens the login dialog near 33473760 and derives Counter access from the employee's position near 33474468. |
| Counter menu | `SoisForm` creates `CounterMenuForm` near 33507572. The form sets `CounterMenu` for regular branches near 26323248. Its menu resource lists **Incoming Process** and **New Unit** near 33593140 and 33593388. |
| New Unit | `IncomingProcessNewUnit` at 26325164 calls `Entry(1)`. The handler selects `IncomingFormsonyunit` when the date's weekday value is 1. Both recovered forms validate the unit, customer, complaints, and warranty details and save an incoming Counter record. |
| Incoming save | `IncomingForm` assigns `INC` / `CTR` near 33093036 and writes the unit and movement near 33095128 and 33095948. It assigns an automatic branch service report number near 33078468 and offers printing near 33103756. |

SOIS4 uses a single form for the shared New Unit behavior, its own `SR` sequence, and local storage. The legacy branch numbering and manual-number approval, Sunday form selection, live catalogs and duplicate history, queue, and brand image checks depend on external legacy data or services and are outside the local web flow.

## Project structure

| Path | Contents |
| --- | --- |
| `frontend/src/` | React sign-in form, brand selection, Counter New Unit intake, styles, and API requests. |
| `frontend/vite.config.ts` | Vite development server and API proxy. |
| `backend/src/config/` | Environment settings. |
| `backend/src/db/` | MySQL connection pool. |
| `backend/src/auth/` | Password hashing and database-backed sessions. |
| `backend/database/` | Database setup scripts. |
| `backend/src/routes/` | Express API routes. |
| `backend/src/app.ts`, `backend/src/server.ts` | Express configuration and server entry point. |

## Health endpoints

| Endpoint | Behavior |
| --- | --- |
| `GET /api/health` | Returns `200` while Express is listening. |
| `GET /api/health/ready` | Runs `SELECT 1` through the database pool. Returns `200` when the query succeeds and `503` when the database is unavailable. |

## Build and run

```powershell
npm run lint
npm run typecheck
npm run build
npm start
```

After the build, Express serves the React app and API together at [127.0.0.1:3000](http://127.0.0.1:3000).
