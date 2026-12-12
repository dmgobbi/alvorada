import { getVerses, verseRange, bookName } from '@/lib/bible';
import {
  QUIZ_STEPS, visibleSteps, nextIndex, prevIndex, isStepValid, progressOf, buildPlan, suggestDuration, DEFAULT_ANSWERS, verseForGoals, GOAL_VERSES, GOAL_OPTIONS, cleanAnswers,
  suggestStartMinutes, yearsOnPhone, yearsGivenBack, bibleDays, screenHours, yearsAhead, LIFE_EXPECTANCY, BIBLE_HOURS, GIVE_BACK_SHARE,
} from '@/lib/quiz';
import { chapterAt, indexOfChapter, planLength, daysToFinish } from '@/lib/readingPlan';

const idx = (id: string) => QUIZ_STEPS.findIndex((s) => s.id === id);

describe('quiz flow', () => {
  it('follows BibleScroll\'s order with our own steps', () => {
    expect(QUIZ_STEPS.map((x) => x.id)).toEqual([
      'intro', 'blocks', 'goals', 'experience', 'frequency', 'tradition', 'gender', 'age', 'screen', 'calcRing', 'lifeYears', 'giveBack',
      'bibleDays', 'time', 'duration', 'planStyle', 'permissions', 'notify', 'customizing', 'ready', 'congrats',
    ]);
  });
  it('has no account, rating or testimonial step', () => {
    expect(QUIZ_STEPS.some((x) => /account|signin|rating|review|testimon/i.test(x.id))).toBe(false);
  });
  it('has unique ids', () => {
    expect(new Set(QUIZ_STEPS.map((s) => s.id)).size).toBe(QUIZ_STEPS.length);
  });
  it('skips the frequency question for someone just starting out', () => {
    expect(nextIndex(idx('experience'), { experience: 'new' })).toBe(idx('tradition'));
    expect(nextIndex(idx('experience'), { experience: 'basics' })).toBe(idx('frequency'));
    expect(visibleSteps({ experience: 'new' }).length).toBe(QUIZ_STEPS.length - 1);
  });
  it('skips the permissions step where the lock needs none (web, previews)', () => {
    expect(nextIndex(idx('planStyle'), {}, QUIZ_STEPS, { needsPermissions: false })).toBe(idx('notify'));
    expect(nextIndex(idx('planStyle'), {}, QUIZ_STEPS, { needsPermissions: true })).toBe(idx('permissions'));
  });
  it('back navigation mirrors forward navigation and never lands on a loader', () => {
    expect(prevIndex(idx('tradition'), { experience: 'new' })).toBe(idx('experience'));
    expect(prevIndex(idx('lifeYears'), {})).toBe(idx('screen'));
    expect(prevIndex(idx('ready'), {})).toBe(idx('notify'));
    expect(prevIndex(0, {})).toBe(-1);
    expect(nextIndex(QUIZ_STEPS.length - 1, {})).toBe(-1);
  });
  it('validates required answers', () => {
    const goals = QUIZ_STEPS[idx('goals')];
    expect(isStepValid(goals, {})).toBe(false);
    expect(isStepValid(goals, { goals: [] })).toBe(false);
    expect(isStepValid(goals, { goals: ['peace'] })).toBe(true);
    expect(isStepValid(QUIZ_STEPS[idx('screen')], {})).toBe(false);
    expect(isStepValid(QUIZ_STEPS[idx('screen')], { screenTime: 'h2' })).toBe(true);
    expect(isStepValid(QUIZ_STEPS[idx('intro')], {})).toBe(true);
  });
  it('progress is monotonic 0..1', () => {
    const a = { experience: 'basics' };
    let last = -1;
    for (let i = 0; i < QUIZ_STEPS.length; i++) {
      const p = progressOf(i, a);
      expect(p).toBeGreaterThanOrEqual(last);
      last = p;
    }
    expect(progressOf(0, a)).toBe(0);
    expect(last).toBe(1);
  });
});

describe('the three honest numbers', () => {
  it('uses the middle of the screen-time band, and earlier answers as a fallback', () => {
    expect(screenHours({ screenTime: 'lt2' })).toBe(1.5);
    expect(screenHours({ screenTime: 'gt8' })).toBe(9);
    expect(screenHours({ socialHours: 4 })).toBe(4);
    expect(screenHours({})).toBe(3);
  });
  it('years left come from the age band and Brazil\'s life expectancy, never fewer than fifteen', () => {
    expect(LIFE_EXPECTANCY).toBe(76);
    expect(yearsAhead({ age: 'a18' })).toBe(55);
    expect(yearsAhead({ age: 'a55' })).toBe(16);
    expect(yearsAhead({})).toBe(46);
  });
  it('years on the phone = hours/24 of every year left', () => {
    expect(yearsOnPhone({ screenTime: 'lt2', age: 'a18' })).toBe(3.4); // 1.5 h a day from 21 to 76
    expect(yearsOnPhone({ screenTime: 'h4', age: 'a25' })).toBe(9.6); // 5 h a day from 30 to 76
    expect(yearsOnPhone({ screenTime: 'gt8', age: 'under18' })).toBe(22.5);
  });
  it('gives back the stated share of those years', () => {
    expect(GIVE_BACK_SHARE).toBe(0.5);
    expect(yearsGivenBack({ screenTime: 'h4', age: 'a25' })).toBe(4.8);
  });
  it('the whole Bible in N days at today\'s screen time', () => {
    expect(BIBLE_HOURS).toBe(80);
    expect(bibleDays({ screenTime: 'lt2' })).toBe(54);
    expect(bibleDays({ screenTime: 'h4' })).toBe(16);
    expect(bibleDays({ screenTime: 'gt8' })).toBe(9);
  });
});

describe('personal plan', () => {
  it('computes projections', () => {
    const p = buildPlan({ socialHours: 3, durationMinutes: 10, startMinutes: 390, planStyle: 'gospels' });
    expect(p.socialHoursPerYear).toBe(1095);
    expect(p.readingHoursPerYear).toBe(61);
    expect(p.chaptersPerYear).toBe(913);
    expect(p.shareOfSocial).toBeCloseTo(0.0557, 3);
    expect(p.startMinutes).toBe(390);
  });
  it('falls back to defaults', () => {
    expect(buildPlan({}).durationMinutes).toBe(DEFAULT_ANSWERS.durationMinutes);
  });
  it('suggests a believable duration', () => {
    expect(suggestDuration({ experience: 'new' })).toBe(3);
    expect(suggestDuration({ experience: 'regular', obstacles: ['time'] })).toBe(5);
    expect(suggestDuration({ experience: 'regular' })).toBe(10);
    expect(suggestDuration({ experience: 'well' })).toBe(10);
    expect(suggestDuration({ experience: 'basics' })).toBe(5);
  });
});

describe('reading plans', () => {
  it('walks chapters across books and wraps', () => {
    expect(chapterAt('gospels', 0)).toEqual({ book: 'mat', chapter: 1 });
    expect(chapterAt('gospels', 28)).toEqual({ book: 'mrk', chapter: 1 });
    expect(chapterAt('gospels', planLength('gospels'))).toEqual({ book: 'mat', chapter: 1 });
  });
  it('index and chapter are inverse', () => {
    for (const i of [0, 27, 28, 100, planLength('wholeBible') - 1]) {
      expect(indexOfChapter('wholeBible', chapterAt('wholeBible', i))).toBe(i);
    }
    expect(indexOfChapter('gospels', { book: 'gen', chapter: 1 })).toBe(-1);
  });
  it('whole bible has 1189 chapters', () => expect(planLength('wholeBible')).toBe(1189));
  it('days to finish', () => expect(daysToFinish('gospels', 10)).toBe(Math.ceil((planLength('gospels') * 4) / 10)));
});


describe('bundled text', () => {
  it('loads chapters in both languages', () => {
    expect(verseRange('en', { book: 'jhn', chapter: 3, from: 16, to: 16 })[0]).toMatch(/^For God so loved the world/);
    expect(verseRange('pt', { book: 'jhn', chapter: 3, from: 16, to: 16 })[0]).toMatch(/^Porque Deus amou/);
    expect(getVerses('en', 'psa', 23).length).toBe(6);
    expect(bookName('pt', 'rev')).toBe('Apocalipse');
  });
});

describe('personal verse', () => {
  it('has a verse with text in both languages for every goal', () => {
    for (const g of GOAL_OPTIONS) {
      const v = GOAL_VERSES[g];
      expect(v).toBeDefined();
      for (const lang of ['en', 'pt', 'es'] as const) {
        expect(verseRange(lang, v)).toHaveLength(v.to - v.from + 1);
      }
    }
  });
  it('uses the first chosen goal, defaulting to peace', () => {
    expect(verseForGoals(['wisdom', 'peace'])).toBe(GOAL_VERSES.wisdom);
    expect(verseForGoals([])).toBe(GOAL_VERSES.peace);
    expect(verseForGoals(undefined)).toBe(GOAL_VERSES.peace);
    expect(verseForGoals(['nonsense'])).toBe(GOAL_VERSES.peace);
  });
  it('plan includes 30-day and first-book projections', () => {
    const p = buildPlan({ durationMinutes: 8, planStyle: 'gospels' });
    expect(p.chaptersIn30Days).toBe(60);
    expect(p.firstBook).toBe('mat');
    expect(p.firstBookDays).toBe(Math.ceil((28 * 4) / 8));
    expect(buildPlan({ durationMinutes: 1 }).chaptersIn30Days).toBeGreaterThanOrEqual(1);
  });
});

describe('cleanAnswers', () => {
  it('drops UI-only flags, trims and clamps', () => {
    const r = cleanAnswers({ name: '  Ana  ', durationMinutes: 99, __durationTouched: true });
    expect(r).not.toHaveProperty('__durationTouched');
    expect(r.name).toBe('Ana');
    expect(r.durationMinutes).toBe(60);
    expect(cleanAnswers({ durationMinutes: 0 }).durationMinutes).toBe(1);
    expect(cleanAnswers({}).durationMinutes).toBeUndefined();
    expect(cleanAnswers({ name: 'x'.repeat(40) }).name).toHaveLength(24);
  });
});

describe('start time suggestion', () => {
  it('meets the user at their first-phone moment', () => {
    expect(suggestStartMinutes('inBed')).toBe(390);
    expect(suggestStartMinutes('minutes')).toBe(390);
    expect(suggestStartMinutes('breakfast')).toBe(450);
    expect(suggestStartMinutes('commute')).toBe(480);
    expect(suggestStartMinutes(undefined)).toBe(390);
  });
  it('never persists the UI-only touched flags', () => {
    const a = cleanAnswers({ name: ' Ana ', __timeTouched: true, __durationTouched: true });
    expect(a).not.toHaveProperty('__timeTouched');
    expect(a).not.toHaveProperty('__durationTouched');
  });
});

describe('reminder pre-prompt', () => {
  it('is optional: declining is a valid answer', () => {
    const notify = QUIZ_STEPS[idx('notify')];
    expect(isStepValid(notify, {})).toBe(true);
    expect(isStepValid(notify, { reminders: false })).toBe(true);
  });
  it('comes after the lock is set up and before the plan is built', () => {
    expect(nextIndex(idx('notify'), {})).toBe(idx('customizing'));
    expect(nextIndex(idx('congrats'), {})).toBe(-1);
  });
});
