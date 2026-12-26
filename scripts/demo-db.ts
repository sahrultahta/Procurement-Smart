/**
 * A local database with about six months of fictional purchases, for looking at the dashboard and
 * the reports and for screenshots. It never touches the development database.
 *
 *   npm run demo:db      drop and recreate procureflow_demo, seed it, add the history
 *   npm run demo:start   run the built application on it (http://127.0.0.1:3200)
 *
 * Demo passwords: .local/demo-credentials.json (gitignored).
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { DEMO_DATABASE, isLocal } from './lib/demo-database.ts';
import { withDatabase } from './lib/e2e-database.ts';

const root = resolve(import.meta.dirname, '..');
const envFile = resolve(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const appUrl = process.env.DATABASE_URL;
const ownerUrl = process.env.TEST_DATABASE_URL;
if (process.env.NODE_ENV === 'production' || !appUrl || !ownerUrl || !isLocal(appUrl) || !isLocal(ownerUrl)) {
  console.error('Needs DATABASE_URL and TEST_DATABASE_URL on this computer (see .env.example).');
  process.exit(1);
}

const port = '3200';
const env = {
  ...process.env,
  DATABASE_URL: withDatabase(appUrl, DEMO_DATABASE),
  DATABASE_MIGRATION_URL: withDatabase(ownerUrl, DEMO_DATABASE),
  BETTER_AUTH_URL: `http://127.0.0.1:${port}`,
  HOSTNAME: '127.0.0.1',
  PORT: port,
};

function run(args: string[]): void {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit', env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (process.argv[2] === 'start') {
  console.log(`Demo data on http://127.0.0.1:${port} (passwords: .local/demo-credentials.json)`);
  run(['.next/standalone/server.js']);
} else {
  const admin = new pg.Client({ connectionString: ownerUrl });
  await admin.connect();
  try {
    const name = admin.escapeIdentifier(DEMO_DATABASE);
    await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${name}`);
  } finally {
    await admin.end();
  }
  const client = new pg.Client({ connectionString: env.DATABASE_MIGRATION_URL });
  await client.connect();
  try {
    await migrate(drizzle({ client }), { migrationsFolder: resolve(root, 'db/migrations') });
  } finally {
    await client.end();
  }
  const tsx = ['node_modules/tsx/dist/cli.mjs', '--conditions=react-server'];
  run([...tsx, 'scripts/seed.ts', '--out', '.local/demo-credentials.json']);
  run([...tsx, 'scripts/demo-history.ts']);
}
