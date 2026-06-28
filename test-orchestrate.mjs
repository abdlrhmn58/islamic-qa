import { orchestrate } from './packages/agents/dist/index.js';

const result = await orchestrate({
  question: 'ما فضل آية الكرسي؟',
  context: {
    questionId: 'test-123',
    userId: 'test',
    language: 'ar',
  }
});

console.log(JSON.stringify({ answer: result.answer?.substring(0, 200), workflow: result.workflow }, null, 2));
