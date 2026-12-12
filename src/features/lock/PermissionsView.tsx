import { useEffect, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { AppWindow, CircleCheck, Layers, ShieldCheck, type LucideIcon } from 'lucide-react-native';
import { Button, Row, Txt, rise, useBottomPad } from '@/components/ui';
import { blocking, type InstallInfo, type PermissionId } from '@/services/blocking';
import { needsRestrictedGuide } from '@/lib/permissions';
import { useT } from '@/i18n/useT';
import { haptic } from '@/services/haptics';
import { duration, space, useTheme } from '@/theme';

const ICON: Partial<Record<PermissionId, LucideIcon>> = { usage: AppWindow, overlay: Layers, familyControls: ShieldCheck };
/** how long the moss check stays before the next permission slides in */
const ADVANCE_MS = 700;

/**
 * One permission per screen: an icon, the title, one sentence on what it does for you,
 * one naming exactly what to tap in Settings, a primary "Continuar" that opens Settings and a quiet "Agora não", with
 * "1 de 2" on top. Back from Settings it re-checks: granted → a moss check, a selection tick, and the next one; still off
 * → an inline hint, and for a sideloaded APK on Android 13+ the Restricted Settings guide (lib/permissions).
 * Only what the lock cannot work without is asked here; the reliability helpers live in Ajustes.
 */
export function PermissionsView({ onDone, onSkip }: { onDone: () => void; /** "Agora não" on every step; defaults to onDone */ onSkip?: () => void }) {
  const { t } = useT();
  const { c } = useTheme();
  const pad = useBottomPad();
  const { height } = useWindowDimensions();
  const [ids] = useState(() => blocking.requiredPermissions());
  const [i, setI] = useState(0);
  const [granted, setGranted] = useState(false);
  const [returned, setReturned] = useState(false);
  /** Restricted Settings guide: off, shown (primary opens App info), visited (primary goes back to Usage access) */
  const [guide, setGuide] = useState<'off' | 'shown' | 'visited'>('off');
  const install = useRef<InstallInfo | null>(null);
  const away = useRef<null | 'settings' | 'appInfo'>(null);
  const id = ids[i];

  useEffect(() => { blocking.installInfo().then((v) => { install.current = v; }).catch(() => undefined); }, []);

  // Skip steps that are already on (a second visit, or granted from Reliability); finish when none are left.
  useEffect(() => {
    let live = true;
    if (!id) { onDone(); return; }
    blocking.isPermissionGranted(id).then((on) => { if (live && on) next(); }).catch(() => undefined);
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', async (s) => {
      if (s !== 'active' || !away.current || !id) return;
      const from = away.current;
      away.current = null;
      const on = await blocking.isPermissionGranted(id).catch(() => false);
      if (on) land();
      else if (from === 'settings') back();
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function next() {
    setGranted(false);
    setReturned(false);
    setGuide('off');
    if (i + 1 >= ids.length) onDone();
    else setI(i + 1);
  }
  /** granted: moss check, one selection tick, then the next permission */
  function land() {
    setGranted(true);
    haptic.tap();
    setTimeout(next, ADVANCE_MS);
  }
  /** back from the Settings page and still off: a hint, or the Restricted Settings guide for a sideloaded APK */
  function back() {
    setReturned(true);
    const info = install.current;
    if (id === 'usage' && info && needsRestrictedGuide({ sdk: info.sdk, installer: info.installer, usageGranted: false, returnedFromSettings: true })) setGuide('shown');
  }

  const openSettings = async () => {
    away.current = 'settings';
    await blocking.requestPermission(id);
    // iOS answers in-app and web previews at once: no AppState round trip
    if (blocking.kind !== 'android') {
      away.current = null;
      if (await blocking.isPermissionGranted(id).catch(() => false)) land();
      else back();
    }
  };
  const openAppInfo = async () => {
    away.current = 'appInfo';
    setGuide('visited');
    await blocking.openSetting('appDetails');
    if (blocking.kind !== 'android') away.current = null;
  };

  if (!id) return null;
  const Icon = ICON[id] ?? ShieldCheck;
  const k = (key: string) => t(`permissions.${id}.${key}`);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: space.xl, paddingTop: Math.max(space.lg, Math.round(height * 0.22) - 88), paddingBottom: space.xl }} showsVerticalScrollIndicator={false}>
        <Animated.View key={id} entering={rise(0)} style={{ gap: space.lg }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Icon size={32} strokeWidth={1.75} color={c.ink} />
            {ids.length > 1 ? <Txt variant="small" color={c.inkSoft} style={{ fontVariant: ['tabular-nums'] }}>{t('permissions.step', { n: i + 1, total: ids.length })}</Txt> : null}
          </Row>
          <Txt variant="title" accessibilityRole="header">{k('title')}</Txt>
          <Txt color={c.inkSoft}>{k('body')}</Txt>
          <Txt>{k('tap')}</Txt>
          <View style={{ minHeight: 24 }} accessibilityLiveRegion="polite">
            {granted ? (
              <Animated.View entering={FadeIn.duration(duration.quick).reduceMotion(ReduceMotion.System)}>
                <Row style={{ gap: space.sm }}>
                  <CircleCheck size={22} strokeWidth={1.75} color={c.moss} />
                  <Txt variant="label" color={c.moss}>{t('permissions.granted')}</Txt>
                </Row>
              </Animated.View>
            ) : returned && guide === 'off' ? (
              <Txt variant="small" color={c.inkSoft}>{t('permissions.notYet')}</Txt>
            ) : null}
          </View>
          {guide !== 'off' && !granted ? <RestrictedGuide /> : null}
        </Animated.View>
      </ScrollView>

      <View style={{ paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: pad, gap: space.xs }}>
        {guide === 'shown'
          ? <Button label={t('permissions.restricted.cta')} onPress={openAppInfo} />
          : <Button label={t('permissions.continue')} onPress={openSettings} disabled={granted} />}
        <Button variant="quiet" label={t('permissions.later')} onPress={() => (onSkip ?? onDone)()} disabled={granted} />
      </View>
    </View>
  );
}

/** Sideloaded APK on Android 13+: Usage access is greyed out until "Allow restricted settings" is on in App info. */
export function RestrictedGuide() {
  const { t } = useT();
  const { c } = useTheme();
  return (
    <Animated.View entering={FadeIn.duration(duration.quick).reduceMotion(ReduceMotion.System)}
      style={{ gap: space.sm, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }}>
      <Txt>{t('permissions.restricted.body')}</Txt>
      <Txt variant="small" color={c.inkSoft}>{t('permissions.restricted.note')}</Txt>
    </Animated.View>
  );
}
