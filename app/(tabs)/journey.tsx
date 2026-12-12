import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Row, Screen, Txt } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { useT } from '@/i18n/useT';
import { LANGUAGE_META } from '@/i18n/languages';
import { dayKey } from '@/lib/dates';
import { monthGrid, shiftMonth } from '@/lib/calendar';
import { MAX_FREEZES, completedDaysInMonth, currentStreak, longestStreak, nextMilestone, totalDays, totalMinutes } from '@/lib/streak';
import { haptic } from '@/services/haptics';
import { space, useTheme } from '@/theme';

/** Journey is a revisited tab: no entrance, content just appears. */
export default function Journey() {
  const { t, lang, arr } = useT();
  const { c } = useTheme();
  const history = useAppStore((s) => s.history);
  const freezes = useAppStore((s) => s.freezes);
  const today = new Date();
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() }); // m: 0-based
  const streak = currentStreak(history, dayKey(today), freezes.frozen);
  const monthPrefix = `${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}-`;
  const paused = new Set(freezes.frozen.filter((k) => k.startsWith(monthPrefix)).map((k) => Number(k.slice(8))));
  const done = new Set(completedDaysInMonth(history, cursor.y, cursor.m + 1));
  const cells = monthGrid(cursor.y, cursor.m);
  const rawMonth = new Date(cursor.y, cursor.m, 1).toLocaleDateString(LANGUAGE_META[lang].locale, { month: 'long', year: 'numeric' });
  const monthLabel = rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1);
  const move = (d: number) => { haptic.tap(); setCursor(shiftMonth(cursor, d)); };
  const isToday = (d: number) => cursor.y === today.getFullYear() && cursor.m === today.getMonth() && d === today.getDate();
  const stat = (v: number, label: string) => (
    <View style={{ flex: 1 }}>
      <Txt variant="title" style={{ fontVariant: ['tabular-nums'] }}>{v}</Txt>
      <Txt variant="small" color={c.inkSoft}>{label}</Txt>
    </View>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.xxl }} showsVerticalScrollIndicator={false}>
        <View style={{ gap: space.xs }}>
          <Txt variant="title" accessibilityRole="header">{t('journey.title')}</Txt>
          <Txt variant="lead" color={c.inkSoft}>{totalDays(history) === 0 ? t('journey.empty') : t('journey.next', { count: nextMilestone(streak) })}</Txt>
          {totalDays(history) > 0 ? <Txt variant="small" color={c.inkSoft}>{t('journey.pauses', { count: freezes.bank, max: MAX_FREEZES })}</Txt> : null}
        </View>

        {/* Four zeros read as a scoreboard of nothing; before the first reading the empty line above says enough. */}
        {totalDays(history) > 0 ? (
          <View>
            {/* Top-aligned so a label that wraps ("Sequência atual") does not lift its numeral out of line. */}
            <Row style={{ gap: space.lg, alignItems: 'flex-start' }}>
              {stat(streak, t('journey.current'))}
              {stat(longestStreak(history, freezes.frozen), t('journey.longest'))}
              {stat(totalDays(history), t('journey.total'))}
              {stat(totalMinutes(history), t('journey.minutes'))}
            </Row>
          </View>
        ) : null}

        <View style={{ gap: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('journey.prevMonth')} onPress={() => move(-1)} style={{ width: 44, height: 44, justifyContent: 'center' }}><ChevronLeft color={c.ink} strokeWidth={1.75} size={24} /></Pressable>
            <Txt variant="heading" style={{ flex: 1, textAlign: 'center' }}>{monthLabel}</Txt>
            <Pressable accessibilityRole="button" accessibilityLabel={t('journey.nextMonth')} onPress={() => move(1)} style={{ width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}><ChevronRight color={c.ink} strokeWidth={1.75} size={24} /></Pressable>
          </Row>
          <Row>{arr('journey.days').map((d, i) => <View key={i} style={{ flex: 1, alignItems: 'center' }}><Txt variant="small" color={c.inkFaint}>{d}</Txt></View>)}</Row>
          {Array.from({ length: cells.length / 7 }, (_, r) => (
            <Row key={r}>
              {cells.slice(r * 7, r * 7 + 7).map((d, i) => (
                <View key={i} style={{ flex: 1, alignItems: 'center', paddingVertical: 3 }}>
                  {d ? (
                    <View accessible accessibilityLabel={`${d}${done.has(d) ? `, ${t('journey.read')}` : paused.has(d) ? `, ${t('journey.paused')}` : ''}`}
                      style={{
                        width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
                        backgroundColor: done.has(d) ? c.rubric : paused.has(d) ? c.goldSoft : 'transparent',
                        borderWidth: done.has(d) ? 0 : paused.has(d) || isToday(d) ? 1.5 : 0, borderColor: paused.has(d) ? c.gold : c.ink,
                      }}>
                      <Txt variant="bodyStrong" color={done.has(d) ? c.onRubric : c.ink} style={{ fontVariant: ['tabular-nums'] }}>{d}</Txt>
                    </View>
                  ) : null}
                </View>
              ))}
            </Row>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}
