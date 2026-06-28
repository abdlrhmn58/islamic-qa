const { search } = require('./packages/rag/dist/index.js');

async function main() {
  try {
    const results = await search('فضل آية الكرسي', { limit: 3 });
    console.log('Search OK, results:', results.length);
    if (results[0]) {
      console.log('First result source:', results[0].source);
      console.log('Score:', results[0].score);
    }
  } catch (e) {
    console.error('Search ERROR:', e.message);
  }
}
main();
