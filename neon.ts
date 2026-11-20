import { defineConfig } from "@neon/config/v1";

/**
 * Vendor Debit backend policy for existing Neon project:
 * org-jolly-hill-66037329 / mute-term-50687766 / production.
 *
 * The org, project and branch are selected by `neon init` / `neon link`;
 * credentials and .neon linkage must not be committed.
 *
 * Keep services separated from financial posting. Every bucket is private.
 * Realtime, AI and other Neon capabilities depend on project region/entitlement.
 */
export default defineConfig({
  auth: true,
  aiGateway: true,
  buckets: {
    "vendor-debit-evidence": {
      access: "private",
    },
  },
  functions: {
    "vd-neon-health": {
      name: "Vendor Debit Neon Service Health",
      source: "./neon/functions/health.ts",
    },
  },
  preview: {
    realtime: true,
  },
});
