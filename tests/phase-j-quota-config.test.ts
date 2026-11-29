import { describe, it, expect } from 'vitest';
import { dailyRequestLimit } from '../src/ai/gateway.js';
describe('Phase J quota configuration', () => {
  it('rejects malformed or unsafe limits', () => {
    for (const raw of ['10oops','1e9','-1','1.5','9007199254740992','0']) {
      expect(dailyRequestLimit({AI_MAX_DAILY_REQUESTS_PER_WORKSPACE:raw})).toBe(0);
    }
  });
  it('preserves valid explicit limits and defaults', () => {
    expect(dailyRequestLimit({AI_MAX_DAILY_REQUESTS_PER_WORKSPACE:'25'})).toBe(25);
    expect(dailyRequestLimit({})).toBe(100);
  });
});
