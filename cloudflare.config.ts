/// <reference types="node" />
import { bindings, defineConfig, exports } from 'cf/config';
import * as entrypoint from './workers/app' with { type: 'cf-worker' };

// Local dev and CI e2e read these from .env. Declared secrets must exist on the
// deployed Worker, and prod reads them from the Secrets Store instead, so leave
// them out when Workers Builds (WORKERS_CI) deploys.
const localSecrets = process.env.WORKERS_CI
  ? {}
  : { GITHUB_KEY: bindings.secret(), RESEND_API_KEY: bindings.secret() };

// Previews share these bindings: the KV only caches pinned GitHub repos and the
// secrets are read-only. The Book Room is reached through ctx.exports.Room, so
// each Preview gets its own Room namespace.
export default defineConfig({
  worker: {
    name: 'portfolio-os',
    compatibilityDate: '2026-11-01',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint,
    // Preview URLs (one per PR build) only exist on workers.dev, so keep it enabled alongside os.ppconde.com.
    workersDev: true,
    previewUrls: true,
    observability: { enabled: true },
    env: {
      ...localSecrets,
      PORTFOLIO_OS_KV: bindings.kv({ id: '4024c012098c4498922e7af3e1fab339' }),
      PORTFOLIO_OS_SECRETS: bindings.secretsStoreSecret({
        storeId: '0b4a28417fcf4ab9946e2b14d442ef81',
        secretName: 'GITHUB_KEY',
      }),
      // The contact form sends through Resend.
      RESEND_SECRET: bindings.secretsStoreSecret({
        storeId: '0b4a28417fcf4ab9946e2b14d442ef81',
        secretName: 'RESEND_API_KEY',
      }),
    },
    // The Book Room: one SQLite-backed Durable Object holds avatars and Mancala tables.
    exports: {
      Room: exports.durableObject({ storage: 'sqlite' }),
    },
  },
});
