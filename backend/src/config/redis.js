import IORedis from 'ioredis';
import { env } from './env.js';

let redisClient = null;
let redisAvailable = false;

if (env.redisUrl) {
  try {
    redisClient = new IORedis(env.redisUrl, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      retryStrategy: (times) => (times > 2 ? null : 500),
    });
    redisClient.on('ready', () => {
      redisAvailable = true;
    });
    redisClient.on('error', () => {
      redisAvailable = false;
    });
    await redisClient.connect().catch(() => {
      redisAvailable = false;
    });
  } catch {
    redisAvailable = false;
  }
}

// In-memory TTL cache fallback when Redis is not configured
const memoryCache = new Map();

export async function cacheGet(key) {
  if (redisAvailable && redisClient) {
    const val = await redisClient.get(key);
    return val ? JSON.parse(val) : null;
  }
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value;
}

export async function cacheSet(key, value, ttlSeconds = 300) {
  if (redisAvailable && redisClient) {
    await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    return;
  }
  memoryCache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export { redisClient, redisAvailable };
