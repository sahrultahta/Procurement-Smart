/** The database `npm run demo:db` recreates and `demo-history.ts` may change. No other one. */
export const DEMO_DATABASE = 'procureflow_demo';

export function isLocal(url: string): boolean {
  return ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname);
}
