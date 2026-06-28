const ragPath = require.resolve('@islamic-qa/rag');
console.log('Resolved to:', ragPath);
const ragPkg = require('./packages/rag/package.json');
console.log('RAG main:', ragPkg.main);
console.log('RAG exports:', JSON.stringify(ragPkg.exports, null, 2));
