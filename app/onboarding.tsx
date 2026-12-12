import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInLeft, FadeInRight, FadeOut, useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { Button, Row, Screen, useBottomPad } from '@/components/ui';
import { StepBody } from '@/features/onboarding/steps';
import { DEFAULT_ANSWERS, QUIZ_STEPS, isStepValid, nextIndex, prevIndex, progressOf, suggestDuration, type QuizAnswers, type QuizContext } from '@/lib/quiz';
import { useAppStore } from '@/store/useAppStore';
import { entryRoute } from '@/lib/entry';
import { blocking } from '@/services/blocking';
import { ensureNotificationPermission } from '@/services/notifications';
import { useT } from '@/i18n/useT';
import { duration, easing, space, useTheme } from '@/theme';

const CTA: Record<string, string> = {
  intro: 'quiz.intro.cta', bibleDays: 'quiz.bibleDays.cta', ready: 'quiz.ready.cta',
};

export default function Onboarding() {
  const router = useRouter();
  const { t, lang } = useT();
  const { c } = useTheme();
  const pad = useBottomPad();
  const reduce = useReducedMotion();
  const complete = useAppStore((s) => s.completeOnboarding);
  const setLang = useAppStore((s) => s.setLang);
  const [answers, setAnswers] = useState<QuizAnswers>({ ...DEFAULT_ANSWERS, language: lang });
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const ctx: QuizContext = useMemo(() => ({ needsPermissions: blocking.requiredPermissions().length > 0 }), []);
  const step = QUIZ_STEPS[index];
  const valid = isStepValid(step, answers);
  const set = (patch: Partial<QuizAnswers>) => setAnswers((a) => ({ ...a, ...patch }));
  const toggle = (field: 'goals', v: string) =>
    set({ [field]: (answers[field] ?? []).includes(v) ? (answers[field] ?? []).filter((x) => x !== v) : [...(answers[field] ?? []), v] });

  const [busy, setBusy] = useState(false);
  const finish = (final: QuizAnswers) => {
    complete(final);
    // Redoing the quiz from Settings must not push someone who already saw the paywall back into it.
    router.replace(entryRoute(useAppStore.getState()));
  };
  const next = (a: QuizAnswers = answers) => {
    const to = nextIndex(index, a, QUIZ_STEPS, ctx);
    if (to < 0) finish(a);
    else { setDir(1); setIndex(to); }
  };
  const back = () => {
    const to = prevIndex(index, answers, QUIZ_STEPS, ctx);
    if (to >= 0) { setDir(-1); setIndex(to); }
  };
  const onNotify = async (allow: boolean) => {
    if (!allow) { const a = { ...answers, reminders: false }; setAnswers(a); return next(a); }
    setBusy(true);
    const granted = await ensureNotificationPermission().catch(() => false);
    setBusy(false);
    const a = { ...answers, reminders: granted };
    setAnswers(a);
    next(a);
  };

  // when entering the duration step, preselect a believable value until the user picks one
  useEffect(() => {
    if (step.id === 'duration' && !answers.__durationTouched) set({ durationMinutes: suggestDuration(answers) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id]);

  const progress = progressOf(index, answers, QUIZ_STEPS, ctx);
  const bar = useAnimatedStyle(() => ({ width: withTiming(`${Math.max(3, progress * 100)}%`, { duration: duration.screen + 120, easing: easing.out }) }));
  const auto = !!step.auto;
  const bare = auto || step.kind === 'congrats' || step.kind === 'intro';
  const ownFooter = step.kind === 'notify' || step.kind === 'permissions';
  const canBack = index > 0 && !auto && prevIndex(index, answers, QUIZ_STEPS, ctx) >= 0;
  // Steps slide in from the side they come from; with reduce motion they only crossfade.
  const enter = reduce ? FadeIn.duration(duration.quick) : (dir > 0 ? FadeInRight : FadeInLeft).duration(duration.screen).easing(easing.out);

  return (
    <Screen>
      <Row style={{ paddingHorizontal: space.xl, paddingTop: space.md, gap: space.lg, height: 56, opacity: bare ? 0 : 1 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={back} disabled={!canBack || bare} hitSlop={12}
          style={{ width: 44, height: 44, justifyContent: 'center', opacity: canBack ? 1 : 0 }}>
          <ArrowLeft strokeWidth={1.75} size={24} color={c.ink} />
        </Pressable>
        <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
          style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.sunk, overflow: 'hidden' }}>
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, backgroundColor: c.rubric }, bar]} />
        </View>
        <View style={{ width: 44 }} />
      </Row>

      <Animated.View key={step.id} entering={enter} exiting={FadeOut.duration(duration.micro)} style={{ flex: 1 }}>
        {step.kind === 'permissions' ? (
          <StepBody step={step} answers={answers} set={set} toggle={toggle} onAuto={() => next()} setLang={setLang} onNotify={onNotify} busy={busy} />
        ) : (
          <ScrollView contentContainerStyle={{ flexGrow: 1, padding: space.xl, paddingTop: space.lg }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <StepBody step={step} answers={answers} set={set} toggle={toggle} onAuto={() => next()} setLang={setLang} onNotify={onNotify} busy={busy} />
          </ScrollView>
        )}
      </Animated.View>

      {!auto && !ownFooter && (
        <View style={{ paddingHorizontal: space.xl, paddingBottom: pad, paddingTop: space.md }}>
          <Button label={t(CTA[step.id] ?? 'common.continue')} onPress={() => next()} disabled={!valid} />
        </View>
      )}
    </Screen>
  );
}
