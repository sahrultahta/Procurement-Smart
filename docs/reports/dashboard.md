# Dashboard, visual design, and security updates

Date: 2026-12-26. Branch `feat/dashboard-and-visuals`, not committed when this was written. Covers items 4 to 6 of the roadmap in docs/PLAN.md, except the maintainer's manual test and the demo video.

## What was built

- **Dashboard** (`src/app/(app)/page.tsx`). Each part appears only for the permission that already reads it:
  - `report.view`: where purchases stand (waiting for approval, approved but not issued, on order, received this month), issued spend for six months with the current month compared to the same days of the last one, late deliveries, top suppliers and departments, and signals (overdue orders, longest open approval, possible split purchases, median time to approve).
  - Everyone else: what they can act on (approvals, orders to issue, suppliers to review, orders waiting for goods, own requisitions) or, for `audit.read`, the latest activity.
- **`report.overview`**, one query over the existing reporting views. No migration. It calls the same functions as the reports, so both show the same figures.
- **Visual design**: navy and yellow tokens with a light and a dark theme (a cookie remembers it), a sidebar that becomes a menu on phones, one colour per kind of status in every document, framed tables, redesigned sign-in and set-password pages, an icon, and clearer document history. Printed pages always use the light theme.
- **Demo data**: `npm run demo:db` recreates `procureflow_demo` on this computer with six months of fictional purchases, made through the real commands and then moved back in time; `npm run demo:start` runs the build on it.
- **Security updates**, each version more than seven days old: next and eslint-config-next 16.4.6, better-auth and auth 1.7.30, vite 8.4.4, and the lockfile's cross-spawn, semver, minimatch, and typescript-eslint.

## Decisions

1. Charts are SVG drawn on the server, with sizes as attributes. The production Content-Security-Policy blocks inline styles, and no chart library was added.
2. Figures are in the organization's currency only. It locks with the first document.
3. An order is overdue from the day after its expected delivery date. Orders without one never are.
4. The number of receipts this month leaves reversals out; the value subtracts them.
5. Cycle time and split purchases look back 90 days.

## Commands and results

| Check | Result |
| --- | --- |
| `npx eslint --max-warnings=0 .` | no findings |
| `npx tsc --noEmit` | no errors |
| `npx vitest run` | 1161 passed, 50 files |
| `npm run build` | done |
| `npx playwright test`, last run | 52 passed (earlier runs: failures 2 and 4 below) |
| gitleaks on the changed files | no leaks |
| `npm audit` | 4 moderate, all in drizzle-kit (development only) |

New tests: three for the overview in `tests/integration/reports.test.ts` (figures worked out by hand from the existing fixture), three calendar tests, a permission-matrix row, and four end-to-end tests in `tests/e2e/dashboard.spec.ts`.

## Failures along the way

1. `next build` stopped once because Next.js 16.4.2 has known vulnerabilities. `npm audit` confirmed them, and also a critical one each in vite and cross-spawn and a high one in better-auth. Fixed by the updates above.
2. Two end-to-end tests failed: their link locators also matched the dashboard's "All approvals" and "All requisitions". They now look inside the main navigation. What they check did not change.
3. On a phone the dashboard was wider than the screen. Fixed for every page, and tested on eight.
4. Three full end-to-end runs each lost one long scenario to the 30-second limit, at its last step and not always the same one. Two causes were found. The dashboard's links made 31 prefetch requests per visit, for dynamic pages that gain nothing from it: prefetching is now off in the navigation and on the dashboard. And six browsers at once were too many for this computer: `playwright.config.ts` now uses three outside CI. The time limit and the tests' checks did not change. The next full run passed.

## Known limitations / not verified

- The unit and integration tests ran before the last changes (prefetching, the Playwright worker count), which touch no module code. Lint, types, the build, and the end-to-end tests ran after them.
- Demo documents have their dates moved back, but values inside their audit entries (such as the first expected delivery date) keep the day they were made.
- Not checked: browsers other than Microsoft Edge, screen readers, a printed page from the dark theme, and the online demo, which still runs v0.1.0 with the vulnerable versions until this is deployed.
