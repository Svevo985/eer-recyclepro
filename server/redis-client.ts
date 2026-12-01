// ============================================================
// EER RecyclePro — Redis client
// ============================================================

import { createClient, RedisClientType } from 'redis';

let redisClient: RedisClientType | null = null;
let redisErrorLogged = false;

export async function getRedisClient(): Promise<RedisClientType | null> {
  if (redisClient) return redisClient;

  const redisUrl = process.env.REDIS_URL;
  const redisHost = process.env.REDIS_HOST || 'localhost';
  const redisPort = parseInt(process.env.REDIS_PORT || '6379');
  const redisPassword = process.env.REDIS_PASSWORD || '';
  const redisDb = parseInt(process.env.REDIS_DB || '0');

  if (!redisUrl && (!redisHost || redisHost === 'localhost')) {
    // Only log once if no Redis available
    if (!redisErrorLogged) {
      console.log('⚠️  Redis non disponibile — nessuna cache attiva');
      redisErrorLogged = true;
    }
    return null;
  }

  const url = redisUrl || `redis://:${redisPassword}@${redisHost}:${redisPort}/${redisDb}`;

  try {
    redisClient = createClient({ url });
    redisClient.on('error', (err) => {
      if (!redisErrorLogged) {
        console.error('❌ Redis error:', err.message);
        redisErrorLogged = true;
      }
    });

    await redisClient.connect();
    console.log('✅ Redis connected');
    return redisClient;
  } catch (err) {
    console.error('❌ Redis connection failed:', err);
    return null;
  }
}

export async function closeRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.destroy();
  }
}
