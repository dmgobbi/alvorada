import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, Minus, Plus } from 'lucide-react-native';
import { Mark, Row, Screen, Txt } from '@/components/ui';
import { TimeStepper } from '@/components/TimeStepper';
import { useAppStore } from '@/store/useAppStore';
import { LANGUAGES, LANGUAGE_META } from '@/i18n/languages';
import { MAX_FREEZES } from '@/lib/streak';
import { legalLinks } from '@/services/legal';
import { blocking } from '@/services/blocking';
import { resetApp } from '@/features/reset/resetApp';
import { useBlockingHealth } from '@/features/lock/useBlockingHealth';
import { useT } from '@/i18n/useT';
import { formatClock } from '@/lib/dates';
import { haptic } from '@/services/haptics';
import { fonts, space, useTheme } from '@/theme';

/**
 * Settings is opened many times: no entrance, no boxes. Each section is a quiet heading over hairline rows on the
 * background; rows tint on press instead of scaling.
 */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View>
      <Txt variant="small" color={c.inkSoft} style={{ fontFamily: fonts.uiBold, marginBottom: space.sm }} accessibilityRole="header">{title}</Txt>
      <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }}>{children}</View>
    </View>
  );
}

function Line({ label, value, onPress, right }: { label: string; value?: string; onPress?: () => void; right?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress}
      style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line, backgroundColor: pressed ? c.sunk : 'transparent' })}>
      <Txt variant="bodyStrong" style={{ flex: 1 }}>{label}</Txt>
      {value ? <Txt color={c.inkSoft}>{value}</Txt> : null}
      {right ?? (onPress ? <ChevronRight strokeWidth={1.75} size={20} color={c.inkFaint} /> : null)}
    </Pressable>
  );
}

export default function Settings() {
  const router = useRouter();
  const { t, lang } = useT();
  const { c, isDark } = useTheme();
  const s = useAppStore();
  const thumb = isDark ? c.ink : c.surface;
  const [editTime, setEditTime] = useState(false);
  const [editEvening, setEditEvening] = useState(false);
  const { report } = useBlockingHealth();

  const stepBtn = (Icon: typeof Plus, d: number, label: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { haptic.tap(); s.setDuration(s.durationMinutes + d); }} hitSlop={6}
      style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
      <Icon strokeWidth={1.75} size={22} color={c.ink} />
    </Pressable>
  );
  const reset = () => Alert.alert(t('settings.resetTitle'), t('settings.resetBody'), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('settings.reset'), style: 'destructive', onPress: async () => { await resetApp({ blocking, resetStore: s.reset }); router.replace('/'); } },
  ]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.xxl, paddingBottom: space.huge }} showsVerticalScrollIndicator={false}>
        <Txt variant="title" accessibilityRole="header">{t('settings.title')}</Txt>

        <Section title={t('settings.blocking')}>
          <Line label={t('settings.enabled')} right={<Switch accessibilityLabel={t('settings.enabled')} value={s.blockingEnabled} onValueChange={(v) => { haptic.tap(); s.setBlockingEnabled(v); }} trackColor={{ true: c.rubric, false: c.line }} thumbColor={thumb} />} />
          <Line label={t('settings.apps')} value={s.selection.count ? t('settings.appsCount', { count: s.selection.count }) : t('settings.none')} onPress={() => router.push('/blocking')} />
          <Line label={t('settings.start')} value={formatClock(s.startMinutes)} onPress={() => setEditTime((v) => !v)} />
          <Line label={t('settings.reliability')} value={t(`reliability.state.${report.level}`)} onPress={() => router.push('/reliability')} />
          {editTime ? <View style={{ paddingVertical: space.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }}><TimeStepper value={s.startMinutes} onChange={s.setStartMinutes} /></View> : null}
        </Section>

        <Section title={t('settings.reading')}>
          <Line label={t('settings.duration')} right={
            <Row style={{ gap: space.md }}>
              {stepBtn(Minus, -1, t('common.minuteLess'))}
              <Txt variant="bodyStrong" style={{ minWidth: 56, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{t('common.minutes', { count: s.durationMinutes })}</Txt>
              {stepBtn(Plus, 1, t('common.minuteMore'))}
            </Row>} />
          <Line label={t('settings.translation')} value={LANGUAGE_META[lang].translation.short} />
          <Line label={t('settings.pauses')} value={t('settings.pausesValue', { count: s.freezes.bank, max: MAX_FREEZES })} />
          <View style={{ paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }}>
            <Txt variant="small" color={c.inkSoft}>{t('settings.pausesBody')}</Txt>
          </View>
          <Line label={t('settings.reminders')} right={<Switch accessibilityLabel={t('settings.reminders')} value={s.remindersEnabled} onValueChange={(v) => { haptic.tap(); s.setReminders(v); }} trackColor={{ true: c.rubric, false: c.line }} thumbColor={thumb} />} />
          {/* The evening streak-saver rides on the morning permission: it is off by default and greyed out without it. */}
          <Line label={t('settings.evening')} right={
            <Switch accessibilityLabel={t('settings.evening')} accessibilityHint={t('settings.eveningBody')} disabled={!s.remindersEnabled} value={s.remindersEnabled && s.evening.enabled}
              onValueChange={(v) => { haptic.tap(); s.setEvening({ enabled: v }); }} trackColor={{ true: c.rubric, false: c.line }} thumbColor={thumb} />} />
          {s.remindersEnabled && s.evening.enabled ? (
            <Line label={t('settings.eveningAt')} value={formatClock(s.evening.minutes)} onPress={() => setEditEvening((v) => !v)} />
          ) : null}
          {s.remindersEnabled && s.evening.enabled && editEvening ? (
            <View style={{ paddingVertical: space.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }}><TimeStepper value={s.evening.minutes} onChange={(minutes) => s.setEvening({ minutes })} /></View>
          ) : null}
        </Section>

        <Txt variant="small" color={c.inkSoft} style={{ marginTop: -space.xl + space.sm }}>{t('settings.eveningBody')}</Txt>

        <Section title={t('settings.language')}>
          {LANGUAGES.map((l) => (
            <Pressable key={l} accessibilityRole="radio" accessibilityState={{ selected: s.lang === l }} onPress={() => { haptic.tap(); s.setLang(l); }}
              style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line, backgroundColor: pressed ? c.sunk : 'transparent' })}>
              <Txt variant="bodyStrong" style={{ flex: 1 }}>{LANGUAGE_META[l].nativeName}</Txt>
              <Txt color={c.inkSoft} style={{ marginRight: space.md }}>{LANGUAGE_META[l].translation.short}</Txt>
              <Mark on={s.lang === l} />
            </Pressable>
          ))}
        </Section>

        <Section title={t('settings.support')}>
          <Line label={s.supporter.active ? t('settings.supporter') : t('settings.supportBody')} value={s.supporter.active ? t('settings.manage') : undefined} onPress={() => router.push('/support')} />
        </Section>

        <Section title={t('settings.about')}>
          <View style={{ paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }}><Txt variant="small" color={c.inkSoft}>{t('settings.sources')}</Txt></View>
          {legalLinks.privacy ? <Line label={t('paywall.privacy')} onPress={() => Linking.openURL(legalLinks.privacy).catch(() => {})} /> : null}
          <Line label={t('settings.redoQuiz')} onPress={() => router.push('/onboarding')} />
          <Line label={t('settings.reset')} onPress={reset} />
        </Section>
      </ScrollView>
    </Screen>
  );
}
