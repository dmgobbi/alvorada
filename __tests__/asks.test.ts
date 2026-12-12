import { ASK_AFTER_READING_DAYS, nextAsk } from '@/lib/asks';

const base = { readingDays: 7, supporter: false, reaskShown: false, reviewAsked: false };

describe('seventh-day asks', () => {
  it('asks nothing before the seventh reading day, and never during onboarding', () => {
    expect(ASK_AFTER_READING_DAYS).toBe(7);
    expect(nextAsk({ ...base, readingDays: 0 })).toBeNull();
    expect(nextAsk({ ...base, readingDays: 6 })).toBeNull();
  });
  it('re-asks a non-supporter once, then requests the store review once', () => {
    expect(nextAsk(base)).toBe('support');
    expect(nextAsk({ ...base, reaskShown: true })).toBe('review');
    expect(nextAsk({ ...base, reaskShown: true, reviewAsked: true })).toBeNull();
  });
  it('never re-asks a supporter for money', () => {
    expect(nextAsk({ ...base, supporter: true })).toBe('review');
    expect(nextAsk({ ...base, supporter: true, reviewAsked: true })).toBeNull();
  });
  it('still asks later if the seventh day passed while the app was not finishing sessions', () => {
    expect(nextAsk({ ...base, readingDays: 12 })).toBe('support');
  });
});
