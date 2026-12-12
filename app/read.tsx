import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View, type NativeScrollEvent, type ScrollViewInstance, type NativeSyntheticEvent } from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion, ZoomIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { Pause, Play, X } from 'lucide-react-native';
import { Button, Row, Screen, Txt, ease, rise, useBottomPad } from '@/components/ui';
import { Celebration } from '@/components/Celebration';
import { Sunrise } from '@/components/Sunrise';
import { useAppStore, secondsToday } from '@/store/useAppStore';
import { blocking } from '@/services/blocking';
import { useT } from '@/i18n/useT';
import { useReadingTimer } from '@/features/reading/useReadingTimer';
import { chapterAt, planLength } from '@/lib/readingPlan';
import { bookName, getVerses, verseLabel } from '@/lib/bible';
import { dayKey } from '@/lib/dates';
import { completeReading } from '@/features/reading/completeReading';
import { askAfterReading } from '@/features/support/asks';
import { shouldCompleteDay, type DayCompletion } from '@/lib/progress';
import { haptic } from '@/services/haptics';
import { fonts, space, spring, useTheme } from '@/theme';

export default function Read() {
  useKeepAwake();
  const router = useRouter();
  const { t, lang } = useT();
  const { c } = useTheme();
  const pad = useBottomPad();
  const store = useAppStore;
  const target = useAppStore((s) => s.durationMinutes) * 60;
  const planId = useAppStore((s) => s.planId);
  const [index, setIndex] = useState(() => store.getState().cursor);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);
  const [atEnd, setAtEnd] = useState(false);
  const [celebrated, setCelebrated] = useState(false);
  const [completion, setCompletion] = useState<DayCompletion | null>(null);
  const scroller = useRef<ScrollViewInstance>(null);
  const [start] = useState(() => secondsToday(store.getState()));
  const [alreadyDone] = useState(() => !!store.getState().history[dayKey(new Date())]);

  const ref = chapterAt(planId, index);
  const verses = getVerses(lang, ref.book, ref.chapter);

  const seconds = useReadingTimer({
    startSeconds: start,
    enabled: !paused && !celebrated,
    onFlush: (d) => store.getState().addReadingSeconds(d),
  });

  const remaining = Math.max(0, target - seconds);
  const progress = Math.min(1, seconds / target);
  const bar = useAnimatedStyle(() => ({ width: withTiming(`${progress * 100}%`, { duration: 300, easing: ease }) }));

  // completion moment
  useEffect(() => {
    if (shouldCompleteDay({ seconds, targetSeconds: target, alreadyDone, done })) {
      setDone(true);
      setCompletion(
        completeReading({
          seconds,
          now: new Date(),
          history: store.getState().history,
          freezes: store.getState().freezes,
          commit: store.getState().applyCompletion,
          lock: blocking,
        }),
      );
      haptic.success();
      setCelebrated(true);
    }
  }, [seconds, target, done, store, alreadyDone]);

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  const next = useCallback(() => {
    haptic.medium();
    store.getState().advanceCursor(chapterAt(planId, index));
    setIndex((i) => (i + 1) % planLength(planId));
    setAtEnd(false);
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [index, planId, store]);

  const leave = () => {
    if (atEnd) store.getState().advanceCursor(chapterAt(planId, index));
    // Opened cold from the widget or a deep link there is nothing underneath: land where entryRoute says.
    if (router.canGoBack()) router.back();
    else router.replace('/');
    // The seventh-day re-ask (or the store review) only follows a session that finished the day.
    if (done && askAfterReading() === 'support') router.push('/reask');
  };
  const close = () => {
    if (done || alreadyDone || seconds === start) return leave();
    Alert.alert(t('read.exitTitle'), t('read.exitBody'), [
      { text: t('read.keepReading'), style: 'cancel' },
      { text: t('read.exit'), onPress: leave },
    ]);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const end = contentOffset.y + layoutMeasurement.height >= contentSize.height - 80;
    if (end !== atEnd) setAtEnd(end);
  };

  const streak = completion?.streak ?? 0;
  const milestone = completion?.milestone ?? null;

  return (
    <Screen scheme="surface">
      <Row style={{ paddingHorizontal: space.lg, height: 56, gap: space.md }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('read.close')} onPress={close} hitSlop={8} style={{ width: 44, height: 44, justifyContent: 'center' }}>
          <X strokeWidth={1.75} size={24} color={c.ink} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Txt variant="label" color={c.inkSoft} style={{ fontVariant: ['tabular-nums'] }}>{remaining > 0 ? t('read.remaining', { time: fmt(remaining) }) : t('read.finishTitle')}</Txt>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={paused ? t('read.tapResume') : t('read.pause')} onPress={() => { haptic.tap(); setPaused((p) => !p); }} hitSlop={8}
          style={{ width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
          {paused ? <Play strokeWidth={1.75} size={22} color={c.ink} /> : <Pause strokeWidth={1.75} size={22} color={c.ink} />}
        </Pressable>
      </Row>
      <View style={{ height: 3, backgroundColor: c.line }}>
        <Animated.View style={[{ height: 3, backgroundColor: c.rubric }, bar]} />
      </View>

      <ScrollView ref={scroller} onScroll={onScroll} scrollEventThrottle={100} contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: space.xxl, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <Animated.View key={`${ref.book}${ref.chapter}`} entering={FadeIn.duration(500)} style={{ maxWidth: 560, alignSelf: 'center', width: '100%' }}>
          <Txt variant="hero" accessibilityRole="header" style={{ marginBottom: space.xl }}>{`${bookName(lang, ref.book)} ${ref.chapter}`}</Txt>
          <Text selectable style={{ fontFamily: fonts.read, fontSize: 20, lineHeight: 33, color: c.ink }}>
            {verses.map((v) => (
              <Text key={v.n}>
                <Text style={{ fontFamily: fonts.uiBold, fontSize: 12, color: c.rubric }}>{verseLabel(v.n)}</Text>
                {v.text}{'  '}
              </Text>
            ))}
          </Text>
          <View style={{ marginTop: space.xxl }}>
            <Button variant="outline" label={t('read.next')} onPress={next} />
          </View>
        </Animated.View>
      </ScrollView>

      {paused && !celebrated ? (
        <Animated.View entering={FadeIn.duration(200)} style={{ position: 'absolute', inset: 0, top: 59, backgroundColor: c.scrim, alignItems: 'center', justifyContent: 'center' }}>
          <Pressable onPress={() => setPaused(false)} accessibilityRole="button" style={{ padding: space.xxl, alignItems: 'center', gap: space.md }}>
            <Play strokeWidth={1.75} size={40} color={c.onNight} />
            <Txt variant="heading" color={c.onNight}>{t('read.pause')}</Txt>
            <Txt color={c.onNight}>{t('read.tapResume')}</Txt>
          </Pressable>
        </Animated.View>
      ) : null}

      {celebrated ? (
        <Animated.View entering={FadeIn.duration(500)} style={{ position: 'absolute', inset: 0, backgroundColor: c.bg, padding: space.xl, justifyContent: 'center' }}>
          <Celebration count={milestone ? 60 : 36} />
          <View style={{ alignItems: 'flex-start', gap: space.lg }}>
            <Animated.View entering={rise(0)}><Sunrise size={120} /></Animated.View>
            <Animated.View entering={rise(1)}><Txt variant="hero" accessibilityRole="header">{t('read.finishTitle')}</Txt></Animated.View>
            <Animated.View entering={rise(2)}><Txt variant="lead" color={c.inkSoft}>{t('read.finishBody')}</Txt></Animated.View>
            <Animated.View entering={FadeInDown.delay(500).duration(600).easing(ease)} style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.md, marginVertical: space.lg }}>
              {/* the new streak springs up into place */}
              <Animated.View entering={ZoomIn.delay(650).springify().damping(spring.pop.damping).stiffness(spring.pop.stiffness).reduceMotion(ReduceMotion.System)}>
                <Txt variant="numeral" color={c.rubric} style={{ fontSize: 96, lineHeight: 100 }}>{streak}</Txt>
              </Animated.View>
              <Txt variant="heading" color={c.inkSoft}>{milestone ? t('read.milestone') : t('home.dayUnit', { count: streak })}</Txt>
            </Animated.View>
          </View>
          <View style={{ position: 'absolute', left: space.xl, right: space.xl, bottom: pad, gap: space.sm }}>
            <Button label={t('read.close')} onPress={leave} />
            <Button variant="quiet" label={t('read.keepReading')} onPress={() => setCelebrated(false)} />
          </View>
        </Animated.View>
      ) : null}
    </Screen>
  );
}
