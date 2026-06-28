// Load env vars from .env.local
const fs = require('fs');
const path = require('path');

const envFile = fs.readFileSync(path.join(__dirname, 'apps/web/.env.local'), 'utf8');
for (const line of envFile.split('\n')) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const idx = trimmed.indexOf('=');
  if (idx < 0) continue;
  const key = trimmed.slice(0, idx).trim();
  const val = trimmed.slice(idx + 1).trim();
  process.env[key] = val;
}

async function main() {
  try {
    const { orchestrate } = require('./packages/agents/dist/index.js');

    console.log('Calling orchestrate...');
    const result = await orchestrate({
      question: 'ما فضل آية الكرسي؟',
      context: {
        questionId: 'test-001',
        userId: 'test',
        language: 'ar',
        madhab: 'general',
      }
    });

    console.log('SUCCESS!');
    console.log('Workflow:', result.workflow);
    console.log('Answer (first 300 chars):', result.answer?.slice(0, 300));
    console.log('Citations count:', result.citations?.length);
  } catch (err) {
    console.error('ERROR TYPE:', err?.constructor?.name);
    console.error('ERROR MESSAGE:', err?.message);
    console.error('FULL ERROR:', err);
  }
}

main();
