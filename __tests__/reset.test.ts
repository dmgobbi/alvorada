import { resetApp } from '@/features/reset/resetApp';
import { createAndroidBlocking } from '@/services/blocking/android';
import { useAppStore } from '@/store/useAppStore';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));

describe('Apagar dados do app', () => {
  it('clears native state first, then the store', async () => {
    const order: string[] = [];
    await resetApp({ blocking: { reset: async () => { order.push('native'); } }, resetStore: () => order.push('store') });
    expect(order).toEqual(['native', 'store']);
  });

  it('still resets the store when the native reset fails', async () => {
    const resetStore = jest.fn();
    await resetApp({ blocking: { reset: () => Promise.reject(new Error('gone')) }, resetStore });
    expect(resetStore).toHaveBeenCalled();
  });

  it('the Android adapter forwards to the native reset', async () => {
    const calls: string[] = [];
    const svc = createAndroidBlocking({ reset: () => calls.push('reset') } as never);
    await svc.reset();
    expect(calls).toEqual(['reset']);
  });

  it('leaves the store as a fresh install: no history, no supporter cache, reminders off', async () => {
    useAppStore.setState({ onboarded: true, name: 'Ana', history: { '2026-03-10': { seconds: 1, completedAt: 1 } }, supporter: { active: true, productId: 'x' }, remindersEnabled: true });
    await resetApp({ blocking: { reset: async () => undefined }, resetStore: useAppStore.getState().reset });
    expect(useAppStore.getState()).toMatchObject({ onboarded: false, name: '', history: {}, supporter: { active: false }, remindersEnabled: false, quizAnswers: {} });
  });
});
