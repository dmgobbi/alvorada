import { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withTiming, ZoomIn, ReduceMotion } from 'react-native-reanimated';
import { Check, CircleCheck, Lock } from 'lucide-react-native';
import { Button, Choice, Row, Txt, rise } from '@/components/ui';
import { Sunrise } from '@/components/Sunrise';
import { ProgressRing } from '@/components/Art';
import { LifeLine, SixtySixSpines } from '@/components/Figures';
import { Celebration } from '@/components/Celebration';
import { useCountUp } from '@/components/useCountUp';
import { TimeStepper } from '@/components/TimeStepper';
import { DurationPicker } from '@/components/DurationPicker';
import { LanguageChips } from '@/components/LanguageChips';
import { PermissionsView } from '@/features/lock/PermissionsView';
import {
  BIBLE_HOURS, LIFE_EXPECTANCY, bibleDays, buildPlan, screenHours, suggestDuration, yearsAhead, yearsGivenBack, yearsOnPhone, type QuizAnswers, type QuizStep,
} from '@/lib/quiz';
import { showcaseApps } from '@/lib/showcase';
import { formatClock } from '@/lib/dates';
import { bookName } from '@/lib/bible';
import { blocking, type InstalledApp } from '@/services/blocking';
import { useT } from '@/i18n/useT';
import { LANGUAGE_META, type Lang } from '@/i18n/languages';
import { duration, easing, fonts, radius, space, spring, useTheme } from '@/theme';

/**
 * Renders one onboarding step. Pure presentation: answers come in, patches go out through `set` / `toggle`;
 * flow (next/back/validation) lives in lib/quiz and the screen in app/onboarding.tsx.
 * Add a new step: add it to QUIZ_STEPS in lib/quiz, add its strings in all three i18n files, render it here.
 */
function Heading({ title, body, i = 0 }: { title: string; body?: string; i?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.sm, marginBottom: space.xl }}>
      <Animated.View entering={rise(i)}><Txt variant="title" accessibilityRole="header">{title}</Txt></Animated.View>
      {body ? <Animated.View entering={rise(i + 1)}><Txt color={c.inkSoft}>{body}</Txt></Animated.View> : null}
    </View>
  );
}

/** Choice rows under one hairline, rising in once (onboarding is a first-time moment). */
function List({ children }: { children: React.ReactNode[] }) {
  const { c } = useTheme();
  return (
    <View style={{ marginHorizontal: -space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }}>
      {children.map((ch, i) => <Animated.View key={i} entering={rise(i + 2)}>{ch}</Animated.View>)}
    </View>
  );
}

/** "Plain **bold** plain": the plan-ready lines put the user's own numbers in weight. */
function Strong({ text, color }: { text: string; color?: string }) {
  const parts = text.split('**');
  return (
    <Txt color={color}>
      {parts.map((p, i) => (i % 2 ? <Txt key={i} variant="bodyStrong" color={color}>{p}</Txt> : p))}
    </Txt>
  );
}

export type StepProps = {
  step: QuizStep; answers: QuizAnswers; set: (p: Partial<QuizAnswers>) => void;
  toggle: (f: 'goals', v: string) => void; onAuto: () => void; setLang: (l: Lang) => void;
  /** notify step: true asks the OS for permission, false skips the system dialog */
  onNotify: (allow: boolean) => void; busy?: boolean;
};

export function StepBody({ step, answers, set, toggle, onAuto, setLang, onNotify, busy }: StepProps) {
  const { t, lang } = useT();
  const k = (key: string) => `quiz.${step.id}.${key}`;
  const plan = useMemo(() => buildPlan(answers), [answers]);

  switch (step.kind) {
    case 'intro':
      return <Intro language={answers.language ?? lang} onLang={(l) => { set({ language: l }); setLang(l); }} />;
    case 'blocks':
      return <Blocks />;
    case 'single':
    case 'multi': {
      const multi = step.kind === 'multi';
      return (
        <>
          <Heading title={t(k('title'))} body={t(k('body'))} />
          <List>
            {(step.options ?? []).map((o) => (
              <Choice key={o} multi={multi} label={t(k(o))}
                selected={multi ? ((answers[step.field as 'goals'] ?? []) as string[]).includes(o) : answers[step.field as 'experience'] === o}
                onPress={() => (multi ? toggle('goals', o) : set({ [step.field as string]: o }))} />
            ))}
          </List>
        </>
      );
    }
    case 'calcRing':
      return <CalcRing onDone={onAuto} />;
    case 'lifeYears':
      return <LifeYears answers={answers} />;
    case 'giveBack':
      return <GiveBack answers={answers} />;
    case 'bibleDays':
      return <BibleDays answers={answers} />;
    case 'time':
      return (
        <>
          <Heading title={t(k('title'))} body={t(k('body'))} />
          <Animated.View entering={rise(2)}><TimeStepper value={answers.startMinutes ?? 390} onChange={(startMinutes) => set({ startMinutes, __timeTouched: true })} hint={t(k('hint'))} /></Animated.View>
        </>
      );
    case 'duration':
      return (
        <>
          <Heading title={t(k('title'))} body={t(k('body'))} />
          <Animated.View entering={rise(2)}>
            <DurationPicker value={answers.durationMinutes ?? 5} suggested={suggestDuration(answers)}
              onChange={(durationMinutes) => set({ durationMinutes, __durationTouched: true })} />
          </Animated.View>
        </>
      );
    case 'plan':
      return (
        <>
          <Heading title={t(k('title'))} body={t(k('body'))} />
          <List>
            {(step.options ?? []).map((o) => (
              <Choice key={o} label={t(k(o))} body={t(k(o + 'Body'))} selected={answers.planStyle === o} onPress={() => set({ planStyle: o as never })} />
            ))}
          </List>
        </>
      );
    case 'permissions':
      return <PermissionsView onDone={onAuto} />;
    case 'notify':
      return <NotifyStep startMinutes={plan.startMinutes} onChoose={onNotify} busy={busy} />;
    case 'customizing':
      return <Customizing onDone={onAuto} />;
    case 'ready':
      return (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Heading title={t('quiz.ready.title')} body={t('quiz.ready.body')} />
          <View style={{ gap: space.lg }}>
            {[
              t('quiz.ready.habit', { count: plan.durationMinutes }),
              t('quiz.ready.lock', { time: formatClock(plan.startMinutes) }),
              t('quiz.ready.path', { book: bookName(lang, plan.firstBook) }),
            ].map((line, i) => <ReadyLine key={i} text={line} i={i} />)}
          </View>
        </View>
      );
    case 'congrats':
      return <Congrats time={formatClock(plan.startMinutes)} />;
    default:
      return null;
  }
}

function Intro({ language, onLang }: { language: Lang; onLang: (l: Lang) => void }) {
  const { t } = useT();
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: space.xxl }}>
      <Animated.View entering={FadeIn.duration(600)} style={{ alignItems: 'flex-end' }}>
        <LanguageChips value={language} onChange={onLang} />
      </Animated.View>
      <View style={{ alignItems: 'center', gap: space.md }}>
        <Animated.View entering={FadeIn.duration(900)}><Sunrise size={150} /></Animated.View>
        <Animated.View entering={rise(1)}><Txt variant="lead" color={c.inkSoft}>{t('quiz.intro.welcome')}</Txt></Animated.View>
        <Animated.View entering={rise(2)}><Txt variant="hero" color={c.rubric} accessibilityRole="header" style={{ fontSize: 48, lineHeight: 54 }}>{t('quiz.intro.title')}</Txt></Animated.View>
        <Animated.View entering={rise(3)}><Txt variant="lead" style={{ textAlign: 'center', fontSize: 22, lineHeight: 30 }}>{t('quiz.intro.body')}</Txt></Animated.View>
      </View>
      <Animated.View entering={rise(4)}><Txt variant="small" color={c.inkSoft} style={{ textAlign: 'center' }}>{t('quiz.intro.trust')}</Txt></Animated.View>
    </View>
  );
}

/** "Alvorada blocks distracting apps until… you read the Bible, every day", over the user's own feeds when found. */
function Blocks() {
  const { t } = useT();
  const { c } = useTheme();
  const [apps, setApps] = useState<InstalledApp[] | null>(null);
  useEffect(() => {
    let live = true;
    blocking.listApps().then((all) => live && setApps(showcaseApps(all))).catch(() => live && setApps([]));
    return () => { live = false; };
  }, []);
  const shown = apps && apps.length >= 2 && apps.every((a) => a.icon) ? apps : null;
  const named = !shown && apps && apps.length >= 2 ? apps : null;
  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: space.xxl }}>
      <Animated.View entering={rise(0)}><Txt variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>{t('quiz.blocks.title')}</Txt></Animated.View>
      <Row style={{ justifyContent: 'center', gap: space.md, minHeight: shown || named ? 92 : 0 }}>
        {apps === null ? null : shown ? shown.map((a, i) => (
          <Animated.View key={a.id} entering={ZoomIn.delay(300 + i * 120).springify().damping(spring.pop.damping).stiffness(spring.pop.stiffness).reduceMotion(ReduceMotion.System)} style={{ alignItems: 'center', gap: space.xs, width: 68 }}>
            <View>
              <Image source={{ uri: a.icon }} style={{ width: 58, height: 58, borderRadius: 14 }} accessibilityIgnoresInvertColors />
              <LockBadge />
            </View>
            <Txt variant="small" color={c.inkSoft} numberOfLines={1}>{a.label}</Txt>
          </Animated.View>
        )) : named ? (
          // no icons (web preview, or a launcher that hides them): the real names, never placeholder art
          <Txt variant="bodyStrong" color={c.inkSoft} style={{ flex: 1, textAlign: 'center' }}>{named.map((a) => a.label).join(', ')}</Txt>
        ) : null}
      </Row>
      {!shown && !named && apps !== null ? <Txt variant="small" color={c.inkSoft} style={{ textAlign: 'center', marginTop: -space.xl }}>{t('quiz.blocks.generic')}</Txt> : null}
      <Animated.View entering={rise(3)}><Txt variant="title" style={{ textAlign: 'center' }}>{t('quiz.blocks.end')}</Txt></Animated.View>
    </View>
  );
}

function LockBadge() {
  const { c } = useTheme();
  return (
    <View style={{ position: 'absolute', right: -6, bottom: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: c.bg }}>
      <Lock strokeWidth={1.75} size={12} color={c.bg} />
    </View>
  );
}

const CALC_MS = 2600;

function CalcRing({ onDone }: { onDone: () => void }) {
  const { t } = useT();
  const { c } = useTheme();
  const pct = Math.round(useCountUp(100, CALC_MS));
  useEffect(() => {
    const id = setTimeout(onDone, CALC_MS + 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl }}>
      <ProgressRing progress={1} durationMs={CALC_MS}>
        <Txt variant="numeral" color={c.rubric} style={{ fontSize: 48, lineHeight: 54, fontVariant: ['tabular-nums'] }}>{`${pct}%`}</Txt>
      </ProgressRing>
      <Txt color={c.inkSoft} accessibilityLiveRegion="polite">{t('quiz.calcRing.title')}</Txt>
    </View>
  );
}

/**
 * The insight composition: a data figure in the upper optical third, the statement in
 * ink with only the number coloured, one quiet line, the assumption in small type. The block's top sits at about a
 * quarter of the screen height, whatever the header and safe area.
 */
function InsightLayout({ children }: { children: React.ReactNode }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const above = insets.top + 56 + space.lg; // onboarding header + scroll padding
  return <View style={{ flex: 1, paddingTop: Math.max(space.lg, Math.round(height * 0.24) - above), gap: space.xl }}>{children}</View>;
}

/** Hero numeral with its unit beside it, both in the tone; the number counts up once (final with Reduce Motion). */
function Numeral({ value, unit, tone, decimals = 1 }: { value: number; unit: string; tone: string; decimals?: number }) {
  const { lang } = useT();
  const v = useCountUp(value, COUNT_MS, COUNT_DELAY);
  const n = v.toLocaleString(LANGUAGE_META[lang].locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <Row style={{ alignItems: 'flex-end', gap: space.md }}>
      <Txt variant="numeral" color={tone} style={{ fontSize: 96, lineHeight: 92, fontVariant: ['tabular-nums'] }}>{n}</Txt>
      <Txt variant="title" color={tone} style={{ paddingBottom: space.md }}>{unit}</Txt>
    </Row>
  );
}

const COUNT_MS = 1100;
const COUNT_DELAY = 450;

function LifeYears({ answers }: { answers: QuizAnswers }) {
  const { t, lang } = useT();
  const { c } = useTheme();
  const years = yearsOnPhone(answers);
  const locale = LANGUAGE_META[lang].locale;
  const hours = screenHours(answers).toLocaleString(locale);
  const n = years.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <InsightLayout>
      <Animated.View entering={rise(0)}>
        <LifeLine yearsAhead={yearsAhead(answers)} life={LIFE_EXPECTANCY} hoursPerDay={screenHours(answers)} delayMs={COUNT_DELAY + COUNT_MS - 300} />
      </Animated.View>
      <Animated.View entering={rise(1)} accessible accessibilityRole="header" accessibilityLabel={`${t('quiz.lifeYears.a')} ${n} ${t('quiz.lifeYears.unit')} ${t('quiz.lifeYears.c')}`}>
        <Txt variant="title">{t('quiz.lifeYears.a')}</Txt>
        <Numeral value={years} unit={t('quiz.lifeYears.unit')} tone={c.rubric} />
        <Txt variant="title">{t('quiz.lifeYears.c')}</Txt>
      </Animated.View>
      <Animated.View entering={rise(2)}>
        <Txt variant="small" color={c.inkSoft}>{t('quiz.lifeYears.note', { hours, life: LIFE_EXPECTANCY })}</Txt>
      </Animated.View>
    </InsightLayout>
  );
}

function GiveBack({ answers }: { answers: QuizAnswers }) {
  const { t, lang } = useT();
  const { c } = useTheme();
  const years = yearsGivenBack(answers);
  const n = years.toLocaleString(LANGUAGE_META[lang].locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <InsightLayout>
      <Animated.View entering={rise(0)}><Sunrise size={96} /></Animated.View>
      <Animated.View entering={rise(1)} accessible accessibilityRole="header" accessibilityLabel={`${t('quiz.giveBack.a')} ${n} ${t('quiz.giveBack.unit')} ${t('quiz.giveBack.c')}`}>
        <Txt variant="title">{t('quiz.giveBack.a')}</Txt>
        <Numeral value={years} unit={t('quiz.giveBack.unit')} tone={c.gold} />
        <Txt variant="title">{t('quiz.giveBack.c')}</Txt>
      </Animated.View>
      <Animated.View entering={rise(2)}>
        <Txt variant="small" color={c.inkSoft}>{t('quiz.giveBack.note')}</Txt>
      </Animated.View>
    </InsightLayout>
  );
}

function BibleDays({ answers }: { answers: QuizAnswers }) {
  const { t } = useT();
  const { c } = useTheme();
  const days = bibleDays(answers);
  const n = Math.round(useCountUp(days, COUNT_MS, COUNT_DELAY));
  // the sentence is all ink; only the number, the screen's one fact, is gold
  const [pre, post] = t('quiz.bibleDays.title', { days: '\u0000' }).split('\u0000');
  return (
    <InsightLayout>
      <Animated.View entering={rise(0)}><SixtySixSpines height={64} delayMs={COUNT_DELAY} /></Animated.View>
      <Animated.View entering={rise(1)} accessible accessibilityRole="header" accessibilityLabel={`${t('quiz.bibleDays.title', { days })} ${t('quiz.bibleDays.d')}`}>
        <Txt variant="title">
          {pre}<Txt variant="title" color={c.gold} style={{ fontVariant: ['tabular-nums'] }}>{String(n)}</Txt>{post}
        </Txt>
      </Animated.View>
      <Animated.View entering={rise(2)}><Txt variant="lead" color={c.inkSoft}>{t('quiz.bibleDays.d')}</Txt></Animated.View>
      <Animated.View entering={rise(3)}>
        <Txt variant="small" color={c.inkSoft}>{t('quiz.bibleDays.note', { hours: BIBLE_HOURS })}</Txt>
      </Animated.View>
    </InsightLayout>
  );
}

/**
 * Reminder pre-prompt. Instead of an illustration it shows the exact notification the user will get, at their time,
 * so the request is concrete. The system dialog only fires after "Continuar" (HIG: a pre-prompt never says "Allow"); "Agora não" keeps iOS's one-shot prompt unburnt.
 */
function NotifyStep({ startMinutes, onChoose, busy }: { startMinutes: number; onChoose: (allow: boolean) => void; busy?: boolean }) {
  const { t } = useT();
  const { c } = useTheme();
  const time = formatClock(startMinutes);
  return (
    <View style={{ flex: 1, justifyContent: 'space-between', gap: space.xxl }}>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.xl }}>
        <Animated.View entering={rise(0)} accessible accessibilityLabel={`${t('notif.title')}. ${t('notif.body')}`}
          style={{ flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: c.surface }}>
          <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Sunrise size={26} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt variant="label" color={c.inkSoft}>Alvorada</Txt>
              <Txt variant="small" color={c.inkSoft} style={{ fontVariant: ['tabular-nums'] }}>{time}</Txt>
            </Row>
            <Txt variant="bodyStrong">{t('notif.title')}</Txt>
            <Txt variant="small" color={c.inkSoft}>{t('notif.body')}</Txt>
          </View>
        </Animated.View>
        <Animated.View entering={rise(1)}><Txt variant="title" accessibilityRole="header">{t('quiz.notify.title', { time })}</Txt></Animated.View>
        <Animated.View entering={rise(2)}><Txt variant="lead" color={c.inkSoft}>{t('quiz.notify.body')}</Txt></Animated.View>
      </View>
      <Animated.View entering={rise(3)} style={{ gap: space.xs }}>
        <Button label={t('quiz.notify.allow')} onPress={() => onChoose(true)} loading={busy} />
        <Button variant="quiet" label={t('quiz.notify.later')} onPress={() => onChoose(false)} disabled={busy} />
      </Animated.View>
    </View>
  );
}

const CUSTOM_MS = 5600;
const STAGES = ['s1', 's2', 's3', 's4', 's5'];

/**
 * "Customizing your Alvorada": the percent counts up, the bar fills, five dots tick to checks one by one and the
 * caption follows the stage. About 5.6 s, then the plan. The bar fill is an absolute, childless view (width is safe).
 */
function Customizing({ onDone }: { onDone: () => void }) {
  const { t } = useT();
  const { c } = useTheme();
  const v = useCountUp(100, CUSTOM_MS);
  const pct = Math.round(v);
  const done = Math.min(5, Math.floor((v + 0.5) / 20));
  const stage = STAGES[Math.min(4, done)];
  // no haptics here: ticks are for choices, success is for a finished reading
  useEffect(() => {
    const id = setTimeout(onDone, CUSTOM_MS + 500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: space.xl }}>
      <Txt variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
        {t('quiz.custom.title')}{'\n'}{t('quiz.custom.brand')}
      </Txt>
      <Txt variant="numeral" accessibilityLabel={t('quiz.custom.progress', { pct })} style={{ textAlign: 'center', fontSize: 72, lineHeight: 80, fontVariant: ['tabular-nums'] }}>{`${pct}%`}</Txt>
      <View style={{ height: 14, borderRadius: 7, backgroundColor: c.sunk, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${v}%`, borderRadius: 7, backgroundColor: c.rubric }} />
      </View>
      <Row style={{ justifyContent: 'center', gap: space.md }}>
        {STAGES.map((s, i) => <StageDot key={s} on={i < done} />)}
      </Row>
      <View style={{ minHeight: 30, alignItems: 'center' }}>
        <Animated.View key={stage} entering={FadeIn.duration(duration.quick).reduceMotion(ReduceMotion.System)}>
          <Txt variant="heading" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{t(`quiz.custom.${stage}`)}</Txt>
        </Animated.View>
      </View>
    </View>
  );
}

function StageDot({ on }: { on: boolean }) {
  const { c } = useTheme();
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => { p.value = withTiming(on ? 1 : 0, { duration: duration.quick, easing: easing.out }); }, [on, p]);
  const fill = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scale: 0.7 + 0.3 * p.value }] }));
  return (
    <View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: c.inkFaint }}>
      <Animated.View style={[StyleSheet.absoluteFill, { margin: -1.5, borderRadius: 17, backgroundColor: c.moss, alignItems: 'center', justifyContent: 'center' }, fill]}>
        <Check strokeWidth={1.75} size={16} color={c.surface} />
      </Animated.View>
    </View>
  );
}

function ReadyLine({ text, i }: { text: string; i: number }) {
  const { c } = useTheme();
  return (
    <Row style={{ gap: space.md, alignItems: 'flex-start' }}>
      <Animated.View entering={ZoomIn.delay(350 + i * 260).springify().damping(spring.pop.damping).stiffness(spring.pop.stiffness).reduceMotion(ReduceMotion.System)} style={{ marginTop: 1 }}>
        <CircleCheck size={22} strokeWidth={1.75} color={c.moss} />
      </Animated.View>
      <Animated.View entering={rise(2 + i * 1.5)} style={{ flex: 1 }}><Strong text={text} /></Animated.View>
    </Row>
  );
}

function Congrats({ time }: { time: string }) {
  const { t } = useT();
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.xl }}>
      <Animated.View entering={ZoomIn.springify().damping(spring.pop.damping).stiffness(spring.pop.stiffness).reduceMotion(ReduceMotion.System)}><Sunrise size={170} /></Animated.View>
      <Animated.View entering={rise(2)}><Txt variant="title" accessibilityRole="header" style={{ textAlign: 'center', fontSize: 32, lineHeight: 38 }}>{t('quiz.congrats.title')}</Txt></Animated.View>
      <Animated.View entering={rise(3)}><Txt variant="lead" color={c.inkSoft} style={{ textAlign: 'center', fontFamily: fonts.displayItalic }}>{t('quiz.congrats.body', { time })}</Txt></Animated.View>
      <Celebration />
    </View>
  );
}
