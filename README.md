# ProcureFlow

An open-source procurement workflow system: suppliers, purchase requisitions with multi-step approvals, quotations, purchase orders, goods receipts, an append-only audit trail, and reporting.

![The dashboard as finance sees it, with fictional data](docs/images/dashboard.png)

## Status

**Version 0.1.0** ([CHANGELOG](CHANGELOG.md)): all ten planned phases are done. What works:
- signing in and out;
- one-time password-setup links;
- seven roles with code-defined permissions;
- administration screens: create, edit, deactivate, and reactivate users; grant and revoke roles; manage departments (with separation of duties: no admin can change their own account, and the last admin cannot be removed);
- suppliers: register, search, maker-checker review (the person who registers or renames a supplier cannot approve it), block and unblock, deactivate and reactivate, with duplicate detection that ignores punctuation;
- organization settings (name, time zone, currency that locks with the first requisition) and versioned approval policies with an editor;
- purchase requisitions: lines, server-computed totals, edit, cancel, and visibility by role (own, department, all);
- multi-step approvals: submitting freezes the route from the active policy; an approval inbox; approve, reject, or return for changes with comments; resubmission in a new round; withdraw, cancel after approval, and close; full approval history. Nobody approves their own requisition or two steps of one round (checked by the application and the database);
- requests for quotation (RFQs): procurement drafts one from an approved requisition, picks lines and quantities (never more than is left to order, and never a line already on another open RFQ), invites active suppliers, sets a due time, and issues, closes, or cancels it; finance and auditors can read RFQs;
- quotations: procurement records what each invited supplier quoted (a price per line, validity, lead time), submits it, and compares them in a server-computed table (lowest valid total and lowest price per line, late and expired quotations marked); awarding needs a justification when too few valid quotations arrived above a configurable amount, or for a quotation that is not the lowest;
- purchase orders: procurement orders from an approved requisition, directly or from an awarded quotation (whose prices it takes), with a tax rate per line and server-computed totals; never more than the requisition asks for, also when two buyers order at once; above a configurable amount only from an awarded quotation; on submit, approval is needed from a configurable total or for prices above the requisition estimate by more than a tolerance (otherwise it is approved at once); neither the buyer who created it nor the one who awarded its quotation can approve it; issuing fixes it and how much may be received; cancel and close give unordered quantities back; a print view;
- goods receipts: receivers record what arrived against an issued order (date, delivery note, quantity per line) and post it, which updates the order's received quantities and status (partially received, received); never more than ordered plus a configurable tolerance, also when two receipts are posted at once (the whole receipt is refused, naming the lines); whoever created the order cannot receive against it; a posted receipt is never changed, only reversed once by a separate reversal document;
- an append-only audit trail: every document shows its own history, and auditors and admins search all of it (by record, person, action, and date);
- reports for procurement, finance, and auditors, read live from the data and downloadable as CSV: spend by supplier and by department (as issued or as received), requisition cycle time (median and 90th percentile), approval aging, open purchase orders, and potential split purchases;
- a dashboard per role: finance, procurement, and auditors see where purchases stand, spend per month, and late deliveries, live from the data; everyone sees what they can act on; light and dark theme, and a phone layout;
- operations: a standalone production build, a tamper-evident (hash-chained) audit export with verification against the database, restore checks by per-table checksums, and maintenance commands;
- decimal-safe money calculations.

To install it, follow [docs/deployment.md](docs/deployment.md); to run it, [docs/operations.md](docs/operations.md) (backups, restore drills, audit archives, maintenance, incidents). Work happened in gated phases, and each phase ended with a report of exactly what was run and what passed (`docs/reports/`). Local setup is described in [docs/development.md](docs/development.md).

## See it with data

`npm run demo:db` fills a separate local database with six months of fictional purchases, and `npm run demo:start` runs the build on it (see [docs/development.md](docs/development.md)).

| Sign in | Dark theme | Phone |
| --- | --- | --- |
| ![Sign-in page](docs/images/sign-in.png) | ![Dashboard in the dark theme](docs/images/dashboard-dark.png) | ![Dashboard on a phone](docs/images/dashboard-phone.png) |

## Design documents

| Document | Contents |
| --- | --- |
| [docs/PLAN.md](docs/PLAN.md) | Phases, acceptance criteria, definition of done, report template, open decisions |
| [docs/architecture.md](docs/architecture.md) | Modules, dependency rules, request lifecycle, cross-cutting concerns, deployment target |
| [docs/adr/](docs/adr/README.md) | Architecture decision records 0001–0014 |
| [docs/user-stories.md](docs/user-stories.md) | Personas and stories with acceptance criteria |
| [docs/state-machines.md](docs/state-machines.md) | Requisition, approval, supplier, RFQ, quotation, PO, goods-receipt lifecycles |
| [docs/schema.md](docs/schema.md) | PostgreSQL schema design and constraints |
| [docs/api-contracts.md](docs/api-contracts.md) | Application commands and queries, error codes |
| [docs/threat-model.md](docs/threat-model.md) | STRIDE analysis and procurement abuse cases |
| [docs/deployment.md](docs/deployment.md) | Installing a release: database roles, migrations, standalone server, reverse proxy, several instances, upgrades |
| [docs/operations.md](docs/operations.md) | Runbook: backup and restore, audit archive, maintenance, secret rotation, incidents |

## Planned stack (versions checked 2026-10-18, see ADR 0011)

Next.js 16 (App Router, Node.js runtime) · React 19 · TypeScript 6.0 · PostgreSQL 18 · Drizzle ORM · Better Auth · Zod 4 · decimal.js · Vitest 5 · Playwright · GitHub Actions

## Principles

- Server-side authorization on every operation, least privilege, separation of duties (no self-approval).
- Every state transition validated on the server against the locked current state.
- Money computed on the server with decimal arithmetic. Client-sent totals are never trusted.
- Database constraints back up application rules (no over-ordering, no over-receipt).
- Append-only audit trail written in the same transaction as the change.
- No hardcoded metrics, no fake functionality, fictional seed data only, no secrets in the repo.

## License

[Apache License 2.0](LICENSE). Copyright 2026 ProcureFlow contributors (see [NOTICE](NOTICE)).
