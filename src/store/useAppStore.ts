import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dayKey, type DayKey } from '@/lib/dates';
import { INITIAL_FREEZES, spendFreezes, type FreezeState, type History } from '@/lib/streak';
import { addSeconds, advanceCursor, secondsOnDay, type DayCompletion, type DayProgress } from '@/lib/progress';
import { clampDuration, clampMinutes } from '@/lib/schedule';
import type { PlanId } from '@/lib/readingPlan';
import { DEFAULT_ANSWERS, cleanAnswers, type QuizAnswers } from '@/lib/quiz';
import { DEFAULT_LANG, normalizeLang, type Lang } from '@/i18n/languages';
import { STORE_VERSION, migrate } from './migrations';
import type { BlockedSelection } from '@/services/blocking/types';

export type State = {
  hydrated: boolean;
  onboarded: boolean;
  paywallSeen: boolean;
  quizAnswers: QuizAnswers;
  name: string;
  lang: Lang;
  planId: PlanId;
  /** flat chapter index inside the plan: where the next reading starts */
  cursor: number;
  durationMinutes: number;
  startMinutes: number;
  blockingEnabled: boolean;
  selection: BlockedSelection;
  remindersEnabled: boolean;
  /** evening streak-saver: off until the user opts in, sent only when morning reminders are on */
  evening: { enabled: boolean; minutes: number };
  history: History;
  /** seconds read today (partial progress survives leaving the screen) */
  today: DayProgress;
  completedDay: DayKey | null;
  /** streak pauses: bank, the days they covered, refills granted */
  freezes: FreezeState;
  /** set on the day a pause was spent, so Today can say so once, quietly */
  freezeNotice: { day: DayKey; left: number } | null;
  supporter: { active: boolean; productId: string | null };
  /** the one-time "put the widget on your home screen" tip was answered */
  widgetTipDone: boolean;
  /** one-time asks after the seventh reading day (lib/asks) */
  asks: { reaskShown: boolean; reviewAsked: boolean };
  /** Xiaomi autostart cannot be queried, so the user confirms it once */
  autostartAcknowledged: boolean;
};

export type Actions = {
  setHydrated: () => void;
  completeOnboarding: (a: QuizAnswers) => void;
  markPaywallSeen: () => void;
  setLang: (l: Lang) => void;
  setDuration: (m: number) => void;
  setStartMinutes: (m: number) => void;
  setBlockingEnabled: (v: boolean) => void;
  setSelection: (s: BlockedSelection) => void;
  setReminders: (v: boolean) => void;
  setEvening: (patch: Partial<State['evening']>) => void;
  setSupporter: (active: boolean, productId: string | null) => void;
  markAsk: (k: keyof State['asks']) => void;
  dismissWidgetTip: () => void;
  setAutostartAcknowledged: (v: boolean) => void;
  addReadingSeconds: (seconds: number, now?: Date) => void;
  /** Applies a finished day (see completeReading). */
  applyCompletion: (result: DayCompletion) => void;
  /** Spends banked pauses on missed days (on open / foreground). */
  checkFreezes: (now?: Date) => void;
  advanceCursor: (chapterJustRead: { book: string; chapter: number }) => void;
  setPlan: (p: PlanId) => void;
  reset: () => void;
};

/** 21:00, the research default for the streak-saver */
export const DEFAULT_EVENING_MINUTES = 21 * 60;

const emptySelection: BlockedSelection = { ids: [], count: 0 };

const initial = (): State => ({
  hydrated: false,
  onboarded: false,
  paywallSeen: false,
  quizAnswers: {},
  name: '',
  lang: DEFAULT_LANG,
  planId: DEFAULT_ANSWERS.planStyle!,
  cursor: 0,
  durationMinutes: DEFAULT_ANSWERS.durationMinutes!,
  startMinutes: DEFAULT_ANSWERS.startMinutes!,
  blockingEnabled: true,
  selection: emptySelection,
  remindersEnabled: false,
  evening: { enabled: false, minutes: DEFAULT_EVENING_MINUTES },
  history: {},
  today: { day: dayKey(new Date()), seconds: 0 },
  completedDay: null,
  freezes: INITIAL_FREEZES,
  freezeNotice: null,
  supporter: { active: false, productId: null },
  asks: { reaskShown: false, reviewAsked: false },
  widgetTipDone: false,
  autostartAcknowledged: false,
});

export const useAppStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      ...initial(),
      setHydrated: () => set({ hydrated: true }),
      completeOnboarding: (raw) => {
        const a = cleanAnswers(raw);
        set({
          onboarded: true,
          quizAnswers: a,
          name: a.name ?? '',
          lang: a.language ?? get().lang,
          planId: a.planStyle ?? 'starter',
          cursor: 0,
          durationMinutes: clampDuration(a.durationMinutes ?? 5),
          startMinutes: clampMinutes(a.startMinutes ?? 390),
          // reminders are on only after the pre-prompt was accepted and the OS granted permission
          remindersEnabled: a.reminders ?? get().remindersEnabled,
        });
      },
      markPaywallSeen: () => set({ paywallSeen: true }),
      setLang: (lang) => set({ lang: normalizeLang(lang) }),
      setDuration: (m) => set({ durationMinutes: clampDuration(m) }),
      setStartMinutes: (m) => set({ startMinutes: clampMinutes(m) }),
      setBlockingEnabled: (blockingEnabled) => set({ blockingEnabled }),
      setSelection: (selection) => set({ selection }),
      setReminders: (remindersEnabled) => set({ remindersEnabled }),
      setEvening: (patch) => set((s) => ({ evening: { ...s.evening, ...patch, minutes: clampMinutes(patch.minutes ?? s.evening.minutes) } })),
      setSupporter: (active, productId) => set({ supporter: { active, productId } }),
      dismissWidgetTip: () => set({ widgetTipDone: true }),
      markAsk: (k) => set((s) => ({ asks: { ...s.asks, [k]: true } })),
      setAutostartAcknowledged: (autostartAcknowledged) => set({ autostartAcknowledged }),
      addReadingSeconds: (seconds, now = new Date()) => set((s) => ({ today: addSeconds(s.today, seconds, now) })),
      applyCompletion: ({ history, completedDay, freezes }) => set((s) => ({
        history, completedDay, freezes,
        freezeNotice: freezes.frozen.length > s.freezes.frozen.length ? { day: completedDay, left: freezes.bank } : s.freezeNotice,
      })),
      checkFreezes: (now = new Date()) => {
        const s = get();
        const today = dayKey(now);
        const r = spendFreezes(s.history, s.freezes, today);
        if (r.spent > 0) set({ freezes: r.state, freezeNotice: { day: today, left: r.state.bank } });
      },
      advanceCursor: (ref) => set((s) => ({ cursor: advanceCursor(s.planId, s.cursor, ref) })),
      setPlan: (planId) => set({ planId, cursor: 0 }),
      reset: () => set({ ...initial(), hydrated: true }),
    }),
    {
      name: 'alvorada-v1',
      version: STORE_VERSION,
      migrate: (persisted, version) => migrate(persisted, version) as never,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ hydrated: _h, ...rest }) => rest as never,
      onRehydrateStorage: () => (state) => state?.setHydrated(),
    },
  ),
);

/** Seconds read today (0 if the stored day is stale). */
export const secondsToday = (s: Pick<State, 'today'>, now = new Date()): number => secondsOnDay(s.today, now);
