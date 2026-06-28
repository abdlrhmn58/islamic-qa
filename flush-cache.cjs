const redis = require('./node_modules/redis');
async function main() {
  const client = redis.createClient({ url: process.env.REDIS_URL ?? 'redis://localhost:6379' });
  await client.connect();
  await client.flushAll();
  console.log('Cache cleared!');
  await client.quit();
}
main().catch(console.error);
