import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { ChevronRight, Lock, LockOpen, Clock, TriangleAlert, Smartphone } from 'lucide-react-native';
import { Button, Row, Screen, Txt, rise } from '@/components/ui';
import { ProgressRing } from '@/components/Art';
import { useTodayState } from '@/features/today/useTodayState';
import { todayView } from '@/features/today/todayView';
import { useT } from '@/i18n/useT';
import { useNow } from '@/features/today/useNow';
import { useFreezeCheck } from '@/features/today/useFreezeCheck';
import { useWidgetTip } from '@/features/widget/useWidgetTip';
import { dayKey, formatClock } from '@/lib/dates';
import { WeekStrip } from '@/components/WeekStrip';
import { chapterAt } from '@/lib/readingPlan';
import { bookName, getVerses } from '@/lib/bible';
import { useBlockingHealth } from '@/features/lock/useBlockingHealth';
import { fonts, radius, space, useTheme } from '@/theme';

export default function Today() {
  const router = useRouter();
  const { t, lang, arr } = useT();
  const { c } = useTheme();
  const now = useNow();
  useFreezeCheck(now);
  const tip = useWidgetTip();
  const { report } = useBlockingHealth();
  const s = useTodayState();
  const today = dayKey(now);
  const v = todayView({ ...s, now, health: report.level });
  // Today is opened many times a day: content just appears, except on the first-run morning
  const enter = (i: number) => (v.firstRun ? rise(i) : undefined);
  const { streak, phase, doneToday, untilLockMinutes: untilLock, minutesLeft: mins, remainingSeconds: remaining } = v;
  const ref = chapterAt(s.planId, s.cursor);
  const preview = getVerses(lang, ref.book, ref.chapter)[0]?.text ?? '';
  const greeting = t(`home.greeting${v.greeting === 'morning' ? 'Morning' : v.greeting === 'day' ? 'Day' : 'Evening'}`);

  const status = {
    locked: { Icon: Lock, tone: c.rubric, title: t('home.locked'), body: t('home.lockedBody', { count: s.durationMinutes }) },
    unlocked: { Icon: LockOpen, tone: c.moss, title: t('home.unlocked'), body: t('home.unlockedBody') },
    waiting: { Icon: Clock, tone: c.gold, title: t('home.waiting', { time: formatClock(s.startMinutes) }), body: t('home.waitingBody') },
    disabled: { Icon: LockOpen, tone: c.inkFaint, title: t('home.disabled'), body: t('home.disabledBody') },
  }[phase];

  // the ring shows how much of today's reading is done
  const target = s.durationMinutes * 60;
  const readFraction = doneToday ? 1 : target > 0 ? Math.min(1, Math.max(0, (target - remaining) / target)) : 0;

  const cta = t({ readAgain: 'home.readAgain', continue: 'home.continue', start: 'home.start' }[v.cta]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.xl }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={enter(0)} style={{ gap: space.xs }}>
          <Txt variant="lead" color={c.inkSoft}>{s.name ? `${greeting}, ${s.name}` : greeting}</Txt>
          {v.firstRun ? (
            <View style={{ gap: space.sm, marginTop: space.sm }}>
              <Txt variant="hero" accessibilityRole="header">{t('home.firstTitle')}</Txt>
              <Txt variant="lead" color={c.inkSoft}>{t('home.firstBody')}</Txt>
            </View>
          ) : (
            <>
              <Row style={{ alignItems: 'flex-end', gap: space.md }}>
                <Txt variant="numeral" accessibilityLabel={String(streak)} color={streak > 0 ? c.rubric : c.inkFaint} style={{ fontSize: 88, lineHeight: 92, fontVariant: ['tabular-nums'] }}>{streak}</Txt>
                <Txt variant="heading" color={c.inkSoft} style={{ paddingBottom: 14 }}>{t('home.dayUnit', { count: streak })}</Txt>
              </Row>
              {v.pauseNotice !== null ? <Txt color={c.inkSoft}>{t('home.pauseUsed', { count: v.pauseNotice })}</Txt> : streak === 0 ? <Txt color={c.inkSoft}>{t('home.restart')}</Txt> : null}
              <View style={{ marginTop: space.lg }}><WeekStrip history={s.history} frozen={s.frozen} today={today} labels={arr('journey.days')} words={{ read: t('journey.read'), paused: t('journey.paused') }} /></View>
            </>
          )}
        </Animated.View>

        {v.lockRow === 'off' ? (
          <QuietRow icon={<LockOpen size={22} strokeWidth={1.75} color={c.inkSoft} />} title={t('home.lockOff')} action={t('home.lockOn')} onPress={() => router.push('/blocking')} />
        ) : (
          <Animated.View entering={enter(1)} accessible accessibilityLabel={`${status.title}. ${status.body}`}>
            <Row style={{ gap: space.lg, alignItems: 'flex-start', paddingVertical: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
              <status.Icon strokeWidth={1.75} size={22} color={status.tone} style={{ marginTop: 3 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="heading">{status.title}</Txt>
                <Txt color={c.inkSoft}>{status.body}</Txt>
                {phase === 'waiting' ? <Txt variant="small" color={c.inkSoft}>{`${Math.floor(untilLock / 60)}h ${untilLock % 60}m`}</Txt> : null}
              </View>
            </Row>
          </Animated.View>
        )}
        {v.lockRow === 'fragile' ? (
          <QuietRow icon={<TriangleAlert size={22} strokeWidth={1.75} color={c.gold} />} title={t('home.lockFragile')} action={t('home.lockCheck')} onPress={() => router.push('/reliability')} />
        ) : null}

        <Animated.View entering={enter(2)} style={{ gap: space.md, padding: space.xl, borderRadius: radius.lg, backgroundColor: c.surface }}>
          <Row style={{ justifyContent: 'space-between', gap: space.md }}>
            <Txt variant="title" style={{ flex: 1 }}>{bookName(lang, ref.book)} {ref.chapter}</Txt>
            <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(readFraction * 100) }}>
              <ProgressRing progress={readFraction} durationMs={0} size={44} stroke={5} />
            </View>
          </Row>
          <Txt variant="lead" color={c.inkSoft} numberOfLines={3} style={{ fontFamily: fonts.readItalic, fontSize: 16, lineHeight: 25 }}>{preview}</Txt>
          {!doneToday && remaining > 0 ? <Txt variant="small" color={c.rubric}>{t('home.left', { time: t('common.minutes', { count: mins }) })}</Txt> : null}
          <Button label={cta} onPress={() => router.push('/read')} style={{ marginTop: space.md }} />
        </Animated.View>

        {tip.show ? (
          <Animated.View entering={enter(3)} style={{ flexDirection: 'row', gap: space.lg, alignItems: 'flex-start', paddingVertical: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
            <Smartphone strokeWidth={1.75} size={22} color={c.gold} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: space.xs }}>
              <Txt variant="bodyStrong">{t('home.widgetTip')}</Txt>
              {!tip.canPin ? <Txt variant="small" color={c.inkSoft}>{t('home.widgetHowIos')}</Txt> : null}
              <Row style={{ gap: space.xl, marginTop: space.xs, flexWrap: 'wrap' }}>
                {tip.canPin ? (
                  <Pressable accessibilityRole="button" onPress={tip.add} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
                    <Txt variant="label" color={c.rubric}>{t('home.widgetAdd')}</Txt>
                  </Pressable>
                ) : null}
                <Pressable accessibilityRole="button" onPress={tip.dismiss} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Txt variant="label" color={c.inkSoft}>{t(tip.canPin ? 'home.widgetLater' : 'home.widgetOk')}</Txt>
                </Pressable>
              </Row>
            </View>
          </Animated.View>
        ) : null}

      </ScrollView>
    </Screen>
  );
}

/** A full-width hairline row with one quiet action on the right; it tints on press instead of scaling. */
function QuietRow({ icon, title, action, onPress }: { icon: React.ReactNode; title: string; action: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title} ${action}`} onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: 56, paddingVertical: space.md,
        borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line,
        backgroundColor: pressed ? c.sunk : 'transparent',
      })}>
      {icon}
      <Txt style={{ flex: 1 }}>{title}</Txt>
      <Row style={{ gap: space.xs }}>
        <Txt variant="label" color={c.ink}>{action}</Txt>
        <ChevronRight size={20} strokeWidth={1.75} color={c.inkSoft} />
      </Row>
    </Pressable>
  );
}
