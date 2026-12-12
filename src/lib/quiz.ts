import type { PlanId } from './readingPlan';
import { chaptersPerYear, daysToFinish, PLAN_BOOKS, MINUTES_PER_CHAPTER } from './readingPlan';
import { BOOKS } from '@/data/bible/books';

import type { Lang } from '@/i18n/languages';
export type { Lang };

export type QuizAnswers = {
  name?: string;
  language?: Lang;
  goals?: string[];
  experience?: string;
  frequency?: string;
  tradition?: string;
  gender?: string;
  age?: string;
  /** daily screen-time band, see SCREEN_OPTIONS */
  screenTime?: string;
  /** hours per day, derived from screenTime (kept under its old name: persisted answers from earlier versions use it) */
  socialHours?: number;
  startMinutes?: number;
  durationMinutes?: number;
  planStyle?: PlanId;
  /** the user accepted the reminder pre-prompt and the system granted permission */
  reminders?: boolean;
  /** UI-only flag: the user changed the duration themselves, so stop suggesting */
  __durationTouched?: boolean;
  /** UI-only flag: the user changed the start time themselves, so stop suggesting */
  __timeTouched?: boolean;
  // earlier versions of the quiz (still readable in persisted answers)
  distractions?: string[];
  firstPhone?: string;
  obstacles?: string[];
  committed?: boolean;
};

export type StepKind =
  | 'intro' | 'blocks' | 'single' | 'multi' | 'calcRing' | 'lifeYears' | 'giveBack' | 'bibleDays'
  | 'time' | 'duration' | 'plan' | 'permissions' | 'notify' | 'customizing' | 'ready' | 'congrats';

/** What the flow knows about the device: whether the lock still needs permissions (Android / iOS, not web). */
export type QuizContext = { needsPermissions: boolean };
const NO_CTX: QuizContext = { needsPermissions: true };

export type QuizStep = {
  id: string;
  kind: StepKind;
  field?: keyof QuizAnswers;
  options?: string[];
  required?: boolean;
  /** advances by itself (loaders); no Continue button, no back */
  auto?: boolean;
  /** step is skipped when this returns true */
  skipIf?: (a: QuizAnswers, ctx: QuizContext) => boolean;
};

export const GOAL_OPTIONS = ['habit', 'lessPhone', 'closer', 'understand', 'peace', 'wisdom'];
export const EXPERIENCE_OPTIONS = ['new', 'basics', 'familiar', 'well'];
export const FREQUENCY_OPTIONS = ['lessWeekly', 'oneTwo', 'threeFive', 'daily'];
export const TRADITION_OPTIONS = ['catholic', 'evangelical', 'orthodox', 'nondenominational', 'notSure', 'spiritual'];
export const GENDER_OPTIONS = ['man', 'woman', 'preferNot'];
export const AGE_OPTIONS = ['under18', 'a18', 'a25', 'a35', 'a45', 'a55'];
export const SCREEN_OPTIONS = ['lt2', 'h2', 'h4', 'h6', 'gt8'];
export const PLAN_OPTIONS: PlanId[] = ['starter', 'gospels', 'wisdom', 'newTestament', 'wholeBible'];

/**
 * The onboarding, in BibleScroll's order with our own words and art: welcome, what the app does, six questions,
 * a short calculation, three honest numbers built from the answers, the lock setup (time, minutes, path),
 * permissions, the reminder, then the plan is built, shown and celebrated. The paywall follows (lib/entry).
 * No account, no ratings, no testimonials.
 */
export const QUIZ_STEPS: QuizStep[] = [
  { id: 'intro', kind: 'intro' },
  { id: 'blocks', kind: 'blocks' },
  { id: 'goals', kind: 'multi', field: 'goals', options: GOAL_OPTIONS, required: true },
  { id: 'experience', kind: 'single', field: 'experience', options: EXPERIENCE_OPTIONS, required: true },
  // someone just starting out has no reading rhythm to report
  { id: 'frequency', kind: 'single', field: 'frequency', options: FREQUENCY_OPTIONS, required: true, skipIf: (a) => a.experience === 'new' },
  { id: 'tradition', kind: 'single', field: 'tradition', options: TRADITION_OPTIONS, required: true },
  { id: 'gender', kind: 'single', field: 'gender', options: GENDER_OPTIONS, required: true },
  { id: 'age', kind: 'single', field: 'age', options: AGE_OPTIONS, required: true },
  { id: 'screen', kind: 'single', field: 'screenTime', options: SCREEN_OPTIONS, required: true },
  { id: 'calcRing', kind: 'calcRing', auto: true },
  { id: 'lifeYears', kind: 'lifeYears' },
  { id: 'giveBack', kind: 'giveBack' },
  { id: 'bibleDays', kind: 'bibleDays' },
  { id: 'time', kind: 'time', field: 'startMinutes', required: true },
  { id: 'duration', kind: 'duration', field: 'durationMinutes', required: true },
  { id: 'planStyle', kind: 'plan', field: 'planStyle', options: PLAN_OPTIONS, required: true },
  { id: 'permissions', kind: 'permissions', skipIf: (_a, ctx) => !ctx.needsPermissions },
  // Value-timed pre-prompt: asked after the lock is set up, never stacked on the paywall. "Not now" skips the OS dialog.
  { id: 'notify', kind: 'notify', field: 'reminders' },
  { id: 'customizing', kind: 'customizing', auto: true },
  { id: 'ready', kind: 'ready' },
  { id: 'congrats', kind: 'congrats' },
];

export const DEFAULT_ANSWERS: QuizAnswers = {
  startMinutes: 6 * 60 + 30,
  durationMinutes: 5,
  planStyle: 'starter',
};

export function isStepVisible(step: QuizStep, a: QuizAnswers, ctx: QuizContext = NO_CTX): boolean {
  return !step.skipIf?.(a, ctx);
}

export function visibleSteps(a: QuizAnswers, steps = QUIZ_STEPS, ctx: QuizContext = NO_CTX): QuizStep[] {
  return steps.filter((s) => isStepVisible(s, a, ctx));
}

export function isStepValid(step: QuizStep, a: QuizAnswers): boolean {
  if (!step.required || !step.field) return true;
  const v = a[step.field];
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'boolean') return v;
  return v !== undefined && v !== null && v !== '';
}

/** Index (in the full list) of the next visible step after `from`, or -1 at the end. */
export function nextIndex(from: number, a: QuizAnswers, steps = QUIZ_STEPS, ctx: QuizContext = NO_CTX): number {
  for (let i = from + 1; i < steps.length; i++) if (isStepVisible(steps[i], a, ctx)) return i;
  return -1;
}

/** Previous visible step, skipping loaders (going back into a loader would only bounce forward again). */
export function prevIndex(from: number, a: QuizAnswers, steps = QUIZ_STEPS, ctx: QuizContext = NO_CTX): number {
  for (let i = from - 1; i >= 0; i--) if (isStepVisible(steps[i], a, ctx) && !steps[i].auto) return i;
  return -1;
}

/** Progress 0..1 across visible steps (last = 1). */
export function progressOf(index: number, a: QuizAnswers, steps = QUIZ_STEPS, ctx: QuizContext = NO_CTX): number {
  const vis = visibleSteps(a, steps, ctx);
  const pos = vis.findIndex((s) => s.id === steps[index]?.id);
  return vis.length <= 1 || pos < 0 ? 0 : pos / (vis.length - 1);
}

// ---------------------------------------------------------------- the three honest numbers

/** Hours a day for each screen-time band (the middle of the band; 9 for "more than 8"). */
export const SCREEN_HOURS: Record<string, number> = { lt2: 1.5, h2: 3, h4: 5, h6: 7, gt8: 9 };
/** A representative age for each band. */
export const AGE_YEARS: Record<string, number> = { under18: 16, a18: 21, a25: 30, a35: 40, a45: 50, a55: 60 };
/** Life expectancy at birth in Brazil (IBGE, 2023: 76.4), rounded down. Shown to the user with the result. */
export const LIFE_EXPECTANCY = 76;
/** Someone 60+ still has years ahead; never claim fewer than this many. */
export const MIN_YEARS_AHEAD = 15;
/** The give-back number assumes half of that phone time is traded. Stated on screen. */
export const GIVE_BACK_SHARE = 0.5;
/** Hours to read the whole Bible aloud (audio Bibles run about 75 to 90 hours). Stated on screen. */
export const BIBLE_HOURS = 80;

export function screenHours(a: QuizAnswers): number {
  return (a.screenTime ? SCREEN_HOURS[a.screenTime] : undefined) ?? a.socialHours ?? 3;
}

export function yearsAhead(a: QuizAnswers): number {
  const age = (a.age ? AGE_YEARS[a.age] : undefined) ?? 30;
  return Math.max(MIN_YEARS_AHEAD, LIFE_EXPECTANCY - age);
}

const oneDecimal = (n: number) => Math.round(n * 10) / 10;

/** Years of the rest of their life spent on the phone at this rate: hours/24 of every remaining year. */
export function yearsOnPhone(a: QuizAnswers): number {
  return oneDecimal((screenHours(a) / 24) * yearsAhead(a));
}

/** "We'll help you give N years back to God": half of those years, if half that phone time became time with God. */
export function yearsGivenBack(a: QuizAnswers): number {
  return oneDecimal(yearsOnPhone(a) * GIVE_BACK_SHARE);
}

/** Days to read the whole Bible if the daily screen time went to Scripture instead. */
export function bibleDays(a: QuizAnswers): number {
  return Math.ceil(BIBLE_HOURS / screenHours(a));
}

/** Lock start that meets the user at their first-phone moment (earlier quiz); 06:30 by default. */
export function suggestStartMinutes(firstPhone: string | undefined): number {
  switch (firstPhone) {
    case 'breakfast': return 7 * 60 + 30;
    case 'commute': return 8 * 60;
    default: return 6 * 60 + 30;
  }
}

// ---------------------------------------------------------------- personal verse

export type VerseRef = { book: string; chapter: number; from: number; to: number };

/** One verse per goal, shown back to the reader right after they pick it. Text comes from the bundled Bible. */
export const GOAL_VERSES: Record<string, VerseRef> = {
  closer: { book: 'jas', chapter: 4, from: 8, to: 8 },
  lessPhone: { book: 'eph', chapter: 5, from: 15, to: 16 },
  peace: { book: 'php', chapter: 4, from: 6, to: 7 },
  habit: { book: 'gal', chapter: 6, from: 9, to: 9 },
  understand: { book: 'psa', chapter: 119, from: 18, to: 18 },
  wisdom: { book: 'pro', chapter: 3, from: 5, to: 6 },
  growth: { book: '2pe', chapter: 3, from: 18, to: 18 },
};

/** The first chosen goal wins (the order the user tapped them), defaulting to peace. */
export function verseForGoals(goals: string[] | undefined): VerseRef {
  const first = (goals ?? []).find((g) => g in GOAL_VERSES);
  return GOAL_VERSES[first ?? 'peace'];
}

// ---------------------------------------------------------------- insights / plan

export type PersonalPlan = {
  durationMinutes: number;
  startMinutes: number;
  planId: PlanId;
  /** hours/year currently spent on social media */
  socialHoursPerYear: number;
  /** hours/year of Scripture the plan buys back */
  readingHoursPerYear: number;
  chaptersPerYear: number;
  daysToFinishPlan: number;
  /** share of the user's social time the reading replaces, 0..1 */
  shareOfSocial: number;
  /** chapters read in the first 30 mornings at this pace */
  chaptersIn30Days: number;
  /** first book of the chosen path and how many mornings it takes to finish it */
  firstBook: string;
  firstBookDays: number;
};

export function buildPlan(a: QuizAnswers): PersonalPlan {
  const d = a.durationMinutes ?? DEFAULT_ANSWERS.durationMinutes!;
  const social = screenHours(a);
  const plan = a.planStyle ?? 'starter';
  const readingHours = (d * 365) / 60;
  const socialYear = social * 365;
  return {
    durationMinutes: d,
    startMinutes: a.startMinutes ?? DEFAULT_ANSWERS.startMinutes!,
    planId: plan,
    socialHoursPerYear: Math.round(socialYear),
    readingHoursPerYear: Math.round(readingHours),
    chaptersPerYear: chaptersPerYear(d),
    daysToFinishPlan: daysToFinish(plan, d),
    shareOfSocial: socialYear > 0 ? Math.min(1, readingHours / socialYear) : 0,
    chaptersIn30Days: Math.max(1, Math.round((d * 30) / MINUTES_PER_CHAPTER)),
    firstBook: PLAN_BOOKS[plan][0],
    firstBookDays: Math.ceil(((BOOKS.find((b) => b.id === PLAN_BOOKS[plan][0])?.chapters ?? 1) * MINUTES_PER_CHAPTER) / Math.max(1, d)),
  };
}

/** Suggest a duration from the user's habits so the commitment is believable. */
export function suggestDuration(a: QuizAnswers): number {
  const base = a.experience === 'well' || a.experience === 'regular' || a.frequency === 'daily' ? 10 : a.experience === 'new' ? 3 : 5;
  const hasTimeObstacle = a.obstacles?.includes('time') ?? false;
  return hasTimeObstacle ? Math.min(base, 5) : base;
}

/** Answers as persisted: UI-only flags removed, name trimmed, numbers clamped to what the app supports. */
export function cleanAnswers(a: QuizAnswers): QuizAnswers {
  const { __durationTouched, __timeTouched, ...rest } = a;
  return {
    ...rest,
    name: (a.name ?? '').trim().slice(0, 24),
    durationMinutes: a.durationMinutes === undefined ? undefined : Math.min(60, Math.max(1, Math.round(a.durationMinutes))),
  };
}
