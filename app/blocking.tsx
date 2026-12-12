import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ShieldCheck, X } from 'lucide-react-native';
import { Button, Mark, Row, Screen, Txt, useBottomPad } from '@/components/ui';
import { blocking, type InstalledApp } from '@/services/blocking';
import { useAppStore } from '@/store/useAppStore';
import { usePermissions } from '@/features/lock/usePermissions';
import { PermissionsView } from '@/features/lock/PermissionsView';
import { useT } from '@/i18n/useT';
import { haptic } from '@/services/haptics';
import { radius, space, useTheme } from '@/theme';

export default function Blocking() {
  const router = useRouter();
  const { t } = useT();
  const { c } = useTheme();
  const pad = useBottomPad();
  const saved = useAppStore((s) => s.selection);
  const setSelection = useAppStore((s) => s.setSelection);
  const perms = usePermissions();
  // When something was missing on arrival, the permissions step stays until every required toggle is on and the user
  // taps "Done"; when everything was already granted, it is skipped.
  const [needsStep, setNeedsStep] = useState<boolean | null>(null);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (perms.checked && needsStep === null) setNeedsStep(!perms.allRequired);
  }, [perms.checked, perms.allRequired, needsStep]);
  const allGranted = perms.allRequired && needsStep !== null && (!needsStep || connected);
  const [apps, setApps] = useState<InstalledApp[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set(saved.ids));
  const [q, setQ] = useState('');

  useEffect(() => {
    if (blocking.pickerKind === 'list' && allGranted && !apps) blocking.listApps().then(setApps).catch(() => setApps([]));
  }, [allGranted, apps]);

  const filtered = useMemo(() => (apps ?? []).filter((a) => a.label.toLowerCase().includes(q.trim().toLowerCase())), [apps, q]);
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); haptic.tap(); return n; });
  const save = () => { setSelection({ ids: [...picked], count: picked.size }); haptic.success(); router.back(); };

  const pickNative = async () => {
    const sel = await blocking.pickNative();
    if (sel) { setSelection(sel); haptic.success(); }
  };

  const Header = (
    <View style={{ gap: space.lg, paddingBottom: space.lg }}>
      {allGranted && blocking.kind !== 'mock' ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/reliability')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Txt variant="small" color={c.rubric} style={{ textDecorationLine: 'underline' }}>{t('reliability.open')}</Txt>
        </Pressable>
      ) : null}
      {blocking.kind === 'mock' ? <Txt variant="small" color={c.inkSoft}>{t('blocking.mock')}</Txt> : null}
      {blocking.pickerKind === 'list' ? (
        <TextInput value={q} onChangeText={setQ} placeholder={t('blocking.search')} placeholderTextColor={c.inkFaint} selectionColor={c.rubric}
          style={{ minHeight: 48, borderRadius: radius.pill, paddingHorizontal: space.lg, backgroundColor: c.sunk, color: c.ink, fontFamily: 'InstrumentSans_400Regular', fontSize: 16 }} />
      ) : null}
    </View>
  );

  return (
    <Screen scheme="surface">
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.xl, height: 56 }}>
        <Txt variant="heading" accessibilityRole="header">{t('blocking.title')}</Txt>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.cancel')} onPress={() => router.back()} hitSlop={10} style={{ width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
          <X strokeWidth={1.75} size={24} color={c.ink} />
        </Pressable>
      </Row>

      {!allGranted ? (
        needsStep !== null ? <PermissionsView onDone={() => setConnected(true)} onSkip={() => router.back()} /> : <ActivityIndicator color={c.rubric} style={{ margin: space.xl }} />
      ) : blocking.pickerKind === 'native' ? (
        <View style={{ flex: 1, padding: space.xl }}>
          {Header}
          {allGranted ? (
            <View style={{ gap: space.lg, alignItems: 'flex-start' }}>
              <ShieldCheck strokeWidth={1.75} size={32} color={c.ink} />
              <Txt variant="title">{saved.count > 0 ? t('settings.appsCount', { count: saved.count }) : t('settings.none')}</Txt>
              <Button label={t('blocking.pick')} onPress={pickNative} />
            </View>
          ) : null}
        </View>
      ) : (
        <>
          <FlatList
            data={allGranted ? filtered : []}
            keyExtractor={(a) => a.id}
            ListHeaderComponent={<View style={{ paddingHorizontal: space.xl, paddingTop: space.sm }}>{Header}</View>}
            ListEmptyComponent={allGranted ? (apps ? <Txt color={c.inkSoft} style={{ padding: space.xl }}>{t('blocking.empty')}</Txt> : <ActivityIndicator color={c.rubric} style={{ margin: space.xl }} accessibilityLabel={t('blocking.loading')} />) : undefined}
            contentContainerStyle={{ paddingBottom: 120 }}
            initialNumToRender={14}
            renderItem={({ item }) => {
              const on = picked.has(item.id);
              return (
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => toggle(item.id)}
                  style={({ pressed }) => ({ minHeight: 64, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.lg, backgroundColor: pressed ? c.sunk : 'transparent' })}>
                  {item.icon ? <Image source={{ uri: item.icon }} style={{ width: 40, height: 40, borderRadius: 10 }} /> : (
                    <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: c.sunk, alignItems: 'center', justifyContent: 'center' }}><Txt variant="heading" color={c.inkSoft}>{item.label[0]}</Txt></View>
                  )}
                  <Txt variant="bodyStrong" style={{ flex: 1 }}>{item.label}</Txt>
                  <Mark on={on} square />
                </Pressable>
              );
            }}
          />
          {allGranted ? (
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.xl, paddingBottom: pad, backgroundColor: c.surface }}>
              <Button label={`${t('blocking.save')} · ${t('blocking.selected', { count: picked.size })}`} onPress={save} />
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
