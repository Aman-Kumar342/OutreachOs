/**
 * Parse a redis:// or rediss:// URL into ioredis ConnectionOptions.
 * BullMQ requires maxRetriesPerRequest: null for blocking workers, and
 * Upstash (and most hosted Redis) require TLS via the rediss:// scheme.
 */
export function buildRedisConnection(url: string) {
  const u = new URL(url);
  const isTls = u.protocol === "rediss:";
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    username: u.username ? decodeURIComponent(u.username) : undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
    tls: isTls ? {} : undefined,
    maxRetriesPerRequest: null as null,
    enableReadyCheck: false,
  };
}
