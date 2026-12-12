import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Circle, CircleCheck, X } from 'lucide-react-native';
import { Button, Row, Screen, Txt, useBottomPad } from '@/components/ui';
import { blocking, type InstallInfo, type SettingsTarget } from '@/services/blocking';
import { useBlockingHealth } from '@/features/lock/useBlockingHealth';
import { RestrictedGuide } from '@/features/lock/PermissionsView';
import { type HealthIssueId } from '@/lib/health';
import { needsRestrictedGuide } from '@/lib/permissions';
import { useAppStore } from '@/store/useAppStore';
import { useT } from '@/i18n/useT';
import { haptic } from '@/services/haptics';
import { space, useTheme } from '@/theme';

const TARGET: Record<HealthIssueId, SettingsTarget | null> = {
  usage: 'usage', overlay: 'overlay', exactAlarm: 'exactAlarm', popups: 'popups', battery: 'battery', autostart: 'autostart',
  notifications: 'notifications', familyControls: null,
};

/**
 * Ajustes → Confiabilidade do bloqueio: everything the lock depends on, with live status, as hairline rows (a moss
 * check-circle when done). The two onboarding permissions come first; exact alarm appears only after the lock was
 * measured late; the Xiaomi helpers follow. One primary action: the first open item. A revisited screen, so no entrance.
 */
export default function Reliability() {
  const router = useRouter();
  const { t } = useT();
  const { c } = useTheme();
  const pad = useBottomPad();
  const { health, report, refresh } = useBlockingHealth(3000);
  const setAck = useAppStore((s) => s.setAutostartAcknowledged);
  const [note, setNote] = useState<string | null>(null);
  const [install, setInstall] = useState<InstallInfo | null>(null);
  const [usageTrip, setUsageTrip] = useState(false);
  const away = useRef(false);

  useEffect(() => { blocking.installInfo().then(setInstall).catch(() => setInstall(null)); }, []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active' && away.current) { away.current = false; refresh(); } });
    return () => sub.remove();
  }, [refresh]);

  const pending = new Set(report.issues.map((i) => i.id));
  const order: HealthIssueId[] = blocking.kind === 'ios' ? ['familyControls'] : [
    'usage', 'overlay',
    ...(pending.has('exactAlarm') ? (['exactAlarm'] as const) : []),
    ...(health?.xiaomi && health.backgroundPopups !== null ? (['popups'] as const) : []),
    'battery',
    ...(health?.xiaomi ? (['autostart'] as const) : []),
    'notifications',
  ];
  const firstOpen = order.find((id) => pending.has(id));
  const restricted = !!install && needsRestrictedGuide({ sdk: install.sdk, installer: install.installer, usageGranted: !pending.has('usage'), returnedFromSettings: usageTrip });

  const act = async (id: HealthIssueId) => {
    setNote(null);
    if (id === 'familyControls') await blocking.requestPermission('familyControls');
    else {
      away.current = true;
      const ok = await blocking.openSetting(TARGET[id]!);
      if (id === 'usage') setUsageTrip(true);
      if (!ok) { await blocking.openSetting('appDetails'); setNote(t('reliability.notOpened')); }
    }
    refresh();
  };

  return (
    <Screen scheme="surface">
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.xl, height: 56 }}>
        <Txt variant="heading" accessibilityRole="header">{t('reliability.title')}</Txt>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.done')} onPress={() => router.back()} hitSlop={10} style={{ width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
          <X strokeWidth={1.75} size={24} color={c.ink} />
        </Pressable>
      </Row>
      <ScrollView contentContainerStyle={{ padding: space.xl, paddingBottom: pad + space.xxl, gap: space.xl }} showsVerticalScrollIndicator={false}>
        <View style={{ gap: space.md }}>
          <Txt color={c.inkSoft}>{blocking.kind === 'ios' ? t('reliability.introIos') : t('reliability.intro')}</Txt>
          <Txt variant="bodyStrong" color={report.level === 'ok' ? c.moss : report.level === 'broken' ? c.rubric : c.goldText}>{t(`reliability.status.${report.level}`)}</Txt>
        </View>

        <View>
          {order.map((id) => {
            const done = !pending.has(id);
            const body = id === 'battery' && health?.xiaomi ? t('reliability.item.battery.bodyXiaomi') : t(`reliability.item.${id}.body`);
            return (
              <View key={id} style={{ gap: space.sm, paddingVertical: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }}>
                <Row style={{ gap: space.md }}>
                  {done ? <CircleCheck size={22} strokeWidth={1.75} color={c.moss} /> : <Circle size={22} strokeWidth={1.75} color={c.inkFaint} />}
                  <Txt variant="bodyStrong" style={{ flex: 1 }}>{t(`reliability.item.${id}.title`)}</Txt>
                  <Txt variant="label" color={done ? c.moss : c.inkSoft}>{done ? t('reliability.done') : t('reliability.todo')}</Txt>
                </Row>
                <Txt color={c.inkSoft} style={{ marginLeft: 22 + space.md }}>{body}</Txt>
                {!done ? (
                  <View style={{ gap: space.sm, marginLeft: 22 + space.md, marginTop: space.xs }}>
                    {id === 'usage' && restricted ? <RestrictedGuide /> : null}
                    <Row style={{ gap: space.sm, flexWrap: 'wrap' }}>
                      {id === 'usage' && restricted
                        ? <Button variant={id === firstOpen ? 'primary' : 'outline'} label={t('permissions.restricted.cta')} onPress={() => { away.current = true; blocking.openSetting('appDetails'); }} />
                        : null}
                      <Button variant={id === firstOpen && !(id === 'usage' && restricted) ? 'primary' : 'outline'} label={t(`reliability.item.${id}.cta`)} onPress={() => act(id)} />
                      {id === 'autostart' ? <Button variant="quiet" label={t('reliability.item.autostart.confirm')} onPress={() => { haptic.tap(); setAck(true); }} /> : null}
                    </Row>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        {note ? <Txt variant="small" color={c.rubric}>{note}</Txt> : null}

        {health?.xiaomi ? (
          <View style={{ gap: space.xs }}>
            <Txt variant="bodyStrong">{t('reliability.recents.title')}</Txt>
            <Txt color={c.inkSoft}>{t('reliability.recents.body')}</Txt>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
