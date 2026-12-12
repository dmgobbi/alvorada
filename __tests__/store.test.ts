import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppStore, secondsToday } from '@/store/useAppStore';
import { finishDay } from '@/lib/progress';
import { migrate } from '@/store/migrations';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const s = () => useAppStore.getState();
const at = (d: number, h = 7) => new Date(2026, 2, d, h);

describe('app store actions', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    s().reset();
  });

  it('completeOnboarding applies the cleaned answers and resets the plan cursor', () => {
    useAppStore.setState({ cursor: 9 });
    s().completeOnboarding({ name: '  Ana ', language: 'es', planStyle: 'gospels', durationMinutes: 99, startMinutes: 1500, __durationTouched: true });
    expect(s()).toMatchObject({ onboarded: true, name: 'Ana', lang: 'es', planId: 'gospels', cursor: 0, durationMinutes: 60, startMinutes: 60 });
    expect(s().quizAnswers).not.toHaveProperty('__durationTouched');
  });

  it('turns reminders on only when the pre-prompt was accepted and granted', () => {
    expect(s().remindersEnabled).toBe(false);
    s().completeOnboarding({ reminders: true });
    expect(s().remindersEnabled).toBe(true);
    s().completeOnboarding({ reminders: false });
    expect(s().remindersEnabled).toBe(false);
  });

  it('keeps the current language when the quiz did not set one', () => {
    s().setLang('en');
    s().completeOnboarding({});
    expect(s().lang).toBe('en');
  });

  it('clamps settings', () => {
    s().setDuration(0);
    s().setStartMinutes(-30);
    expect(s().durationMinutes).toBe(1);
    expect(s().startMinutes).toBe(1410);
  });

  it('accumulates reading time for today only', () => {
    s().addReadingSeconds(30, at(10));
    s().addReadingSeconds(15, at(10));
    expect(secondsToday(s(), at(10))).toBe(45);
    expect(secondsToday(s(), at(11))).toBe(0);
    s().addReadingSeconds(5, at(11));
    expect(secondsToday(s(), at(11))).toBe(5);
  });

  it('applyCompletion stores history and the completed day', () => {
    const r = finishDay({}, 300, at(10));
    s().applyCompletion(r);
    expect(s().completedDay).toBe('2026-03-10');
    expect(Object.keys(s().history)).toEqual(['2026-03-10']);
  });

  it('advances the cursor along the plan and setPlan restarts it', () => {
    s().setPlan('gospels');
    s().advanceCursor({ book: 'mat', chapter: 1 });
    s().advanceCursor({ book: 'mat', chapter: 2 });
    expect(s().cursor).toBe(2);
    s().setPlan('wisdom');
    expect(s().cursor).toBe(0);
  });

  it('reset wipes everything but stays hydrated', () => {
    s().completeOnboarding({ name: 'Ana' });
    s().reset();
    expect(s()).toMatchObject({ onboarded: false, name: '', lang: 'pt', hydrated: true });
  });

  it('never persists the hydrated flag', async () => {
    s().setReminders(false);
    await new Promise((r) => setTimeout(r, 0));
    const raw = JSON.parse((await AsyncStorage.getItem('alvorada-v1')) as string);
    expect(raw.state).not.toHaveProperty('hydrated');
    expect(raw.state.remindersEnabled).toBe(false);
  });
});

describe('evening reminder in the store', () => {
  beforeEach(() => s().reset());
  it('starts off at 21:00 and clamps the time', () => {
    expect(s().evening).toEqual({ enabled: false, minutes: 1260 });
    s().setEvening({ enabled: true });
    s().setEvening({ minutes: 2000 });
    expect(s().evening.enabled).toBe(true);
    expect(s().evening.minutes).toBeLessThan(1440);
  });
});

describe('streak pauses in the store', () => {
  beforeEach(() => s().reset());
  it('spends a pause on open and leaves a quiet notice for today', () => {
    useAppStore.setState({ history: { '2026-03-08': { seconds: 300, completedAt: 1 } } });
    s().checkFreezes(new Date(2026, 2, 10, 8));
    expect(s().freezes).toMatchObject({ bank: 1, frozen: ['2026-03-09'] });
    expect(s().freezeNotice).toEqual({ day: '2026-03-10', left: 1 });
  });
  it('migrates v2 installs to a full bank without a refill burst', () => {
    const days = Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`2026-01-${String(i + 1).padStart(2, '0')}`, {}]));
    expect(migrate({ lang: 'pt', history: days }, 2)).toMatchObject({ freezes: { bank: 2, frozen: [], refills: 2 }, freezeNotice: null });
  });
});
