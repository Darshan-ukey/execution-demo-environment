/**
 * Minimal Neon Function for infrastructure verification.
 * Public status-only probe; does not read or mutate cases or expose secrets.
 */
export default async function health(request: Request): Promise<Response> {
  if (request.method !== "GET") {
    return Response.json({ error: "METHOD_NOT_ALLOWED" }, { status: 405 });
  }
  const path = new URL(request.url).pathname;
  if (path !== "/" && path !== "/health") {
    return Response.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  return Response.json({
    service: "vendor-debit-neon",
    status: "ok",
    version: 1,
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    authConfigured: Boolean(process.env.NEON_AUTH_BASE_URL),
    aiGatewayConfigured: Boolean(process.env.NEON_AI_GATEWAY_BASE_URL && process.env.NEON_AI_GATEWAY_TOKEN),
    storageConfigured: Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY),
    realtimeConfigured: Boolean(process.env.NEON_REALTIME_URL && process.env.NEON_REALTIME_SECRET),
  });
}
