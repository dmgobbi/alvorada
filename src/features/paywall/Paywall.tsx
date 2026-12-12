import { useEffect, useMemo, useState } from 'react';
import { BackHandler, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { Check, Gift, X } from 'lucide-react-native';
import { Button, Row, Screen, Txt, rise, usePress, useBottomPad } from '@/components/ui';
import { Sunrise } from '@/components/Sunrise';
import { Celebration } from '@/components/Celebration';
import { purchases, type SupportOffer } from '@/services/purchases';
import { legalLinks } from '@/services/legal';
import { useAppStore } from '@/store/useAppStore';
import { formatClock } from '@/lib/dates';
import { bookName, verseRange } from '@/lib/bible';
import { defaultProduct, tiles, type TileView } from '@/features/paywall/paywallView';
import { askAfterReask } from '@/features/support/asks';
import { useT } from '@/i18n/useT';
import { haptic } from '@/services/haptics';
import { duration, easing, fadeIn, fonts, radius, space, spring, useTheme } from '@/theme';

/**
 * Support, as four yearly gifts shown per day (round 7, owner decision). `first` follows onboarding: no close button;
 * the lawful exit is system Back, which closes the app, and the next launch lands on Today (it is marked seen the moment
 * it appears, and shown once). `settings` and `reask` are voluntary visits and close with an X.
 * Store rules kept on screen: the yearly price billed for the selected tile right under the grid (13 pt+), "cancel any
 * time", Restore purchases, Terms and Privacy (when their URLs exist) and the auto-renewal terms.
 */
export type PaywallMode = 'first' | 'settings' | 'reask';

/** 2 Corinthians 9:6, "he who sows bountifully will also reap bountifully", from the bundled Bible in the UI language. */
const SOWER = { book: '2co', chapter: 9, from: 6, to: 6 };

const MANAGE_URL = Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions';

export function Paywall({ mode }: { mode: PaywallMode }) {
  const router = useRouter();
  const { t, lang } = useT();
  const { c } = useTheme();
  const pad = useBottomPad();
  const { markPaywallSeen, setSupporter } = useAppStore.getState();
  const durationMinutes = useAppStore((st) => st.durationMinutes);
  const startMinutes = useAppStore((st) => st.startMinutes);
  const supporter = useAppStore((st) => st.supporter.active);
  const [offer, setOffer] = useState<SupportOffer>({ products: [] });
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [thanks, setThanks] = useState(false);
  // the authored entrance belongs to the first presentation; Settings and the re-ask just appear
  const enter = (i: number) => (mode === 'first' ? rise(i) : undefined);

  // First presentation: a hard wall with no close button, but never a trap. It is marked seen as soon as it is on
  // screen, and Android Back is the lawful exit: it closes the app (instead of revealing Today behind the wall);
  // opening Alvorada again lands on Today. The wall is shown once.
  useEffect(() => {
    if (mode !== 'first') return;
    markPaywallSeen();
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { BackHandler.exitApp(); return true; });
    return () => sub.remove();
  }, [mode, markPaywallSeen]);

  useEffect(() => {
    setLoading(true);
    purchases.getOffer()
      .then((o) => { setOffer(o); setMsg(null); setFailed(o.products.length === 0); })
      .catch(() => { setMsg(t('paywall.loadError')); setFailed(true); })
      .finally(() => setLoading(false));
  }, [t, attempt]);

  const grid = useMemo(() => tiles(offer.products, t), [offer, t]);
  useEffect(() => {
    if (!grid.some((g) => g.id === selected)) setSelected(defaultProduct(offer.products)?.id ?? null);
  }, [grid, selected, offer.products]);

  const chosen = offer.products.find((p) => p.id === selected);
  const chosenTile = grid.find((g) => g.id === selected);
  const leave = () => {
    if (mode === 'first') { router.replace('/(tabs)'); return; }
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
    if (mode === 'reask') askAfterReask();
  };

  const buy = async () => {
    if (!chosen) return;
    setBusy(true); setMsg(null);
    try {
      if (await purchases.purchase(chosen.id)) {
        const st = await purchases.getStatus().catch(() => ({ active: true, productId: chosen.id }));
        setSupporter(st.active, st.productId ?? chosen.id);
        haptic.success();
        setThanks(true);
        setTimeout(leave, 2200);
      }
    } catch {
      setMsg(t('paywall.error'));
    } finally { setBusy(false); }
  };
  const restore = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await purchases.restore();
      setSupporter(r.active, r.productId);
      if (r.active) leave(); else setMsg(t('paywall.restoreNone'));
    } catch { setMsg(t('paywall.error')); }
    setBusy(false);
  };

  if (thanks) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl, padding: space.xl }}>
          <Animated.View entering={rise(0)}><Sunrise size={130} /></Animated.View>
          <Animated.View entering={rise(1)}><Txt variant="title" style={{ textAlign: 'center' }} accessibilityRole="header">{t('paywall.thanks')}</Txt></Animated.View>
        </View>
        <Celebration />
      </Screen>
    );
  }

  const link = (label: string, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="link" onPress={onPress} hitSlop={6} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Txt variant="small" color={c.inkSoft} style={{ textDecorationLine: 'underline' }}>{label}</Txt>
    </Pressable>
  );

  return (
    <Screen>
      {mode !== 'first' ? (
        <Row style={{ justifyContent: 'flex-end', paddingHorizontal: space.lg, height: 48 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('paywall.close')} onPress={leave} hitSlop={10} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <X strokeWidth={1.75} size={24} color={c.ink} />
          </Pressable>
        </Row>
      ) : null}
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: mode === 'first' ? space.xxl : space.sm, paddingBottom: space.xl }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={enter(0)} style={{ alignItems: 'center', gap: space.md }}>
          <Gift strokeWidth={1.75} size={28} color={c.gold} />
          <Txt variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>{t(mode === 'reask' ? 'paywall.reaskTitle' : 'paywall.title')}</Txt>
          <Txt variant="small" color={c.inkSoft} style={{ textAlign: 'center' }}>{t('paywall.yours', { count: durationMinutes, time: formatClock(startMinutes) })}</Txt>
        </Animated.View>

        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.xl + space.xs }}>
          {loading ? [0, 1, 2, 3].map((i) => <View key={i} style={[st.tile, { backgroundColor: c.sunk, opacity: 0.6, borderColor: 'transparent' }]} accessibilityLabel={t('paywall.loading')} />) : null}
          {!loading && grid.map((g, i) => (
            <Animated.View key={g.id} entering={enter(1 + i * 0.5)} style={{ width: '47.5%', flexGrow: 1 }}>
              <Tile tile={g} selected={g.id === selected} onPress={() => setSelected(g.id)} />
            </Animated.View>
          ))}
        </View>
        {!loading && failed ? <View style={{ marginTop: space.md }}><Button variant="outline" label={t('paywall.retry')} onPress={() => setAttempt((n) => n + 1)} /></View> : null}

        {/* The billed amount for the selected tile: secondary colour, but a normal, readable size. */}
        <View style={{ minHeight: 24, marginTop: space.md, alignItems: 'center' }}>
          {chosenTile ? (
            <Animated.View key={chosenTile.id} entering={fadeIn()}>
              <Txt color={c.inkSoft} style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}>{chosenTile.billed}</Txt>
            </Animated.View>
          ) : null}
        </View>

        {/* the one surface panel on this screen: tone, not an outline */}
        <Animated.View entering={enter(4)} style={{ marginTop: space.xl, padding: space.xl, gap: space.sm, borderRadius: radius.lg, backgroundColor: c.surface }}>
          <Txt variant="bodyStrong" style={{ fontFamily: fonts.display }}>{t('paywall.noteTitle')}</Txt>
          <Txt color={c.ink}>{t('paywall.note')}</Txt>
          <Txt color={c.inkSoft}>{t('paywall.note2')}</Txt>
          <View style={{ marginTop: space.sm, gap: 2 }}>
            <Txt style={{ fontFamily: fonts.readItalic }}>{`\u201C${verseRange(lang, SOWER).join(' ')}\u201D`}</Txt>
            <Txt variant="small" color={c.inkSoft} style={{ fontFamily: fonts.uiBold }}>{`${bookName(lang, SOWER.book)} ${SOWER.chapter}:${SOWER.from}`}</Txt>
          </View>
          <Txt variant="small" color={c.inkSoft} style={{ marginTop: space.sm }}>{`\u2014 ${t('paywall.signature')}`}</Txt>
        </Animated.View>

        {msg ? <Txt variant="small" color={c.rubric} style={{ marginTop: space.lg }}>{msg}</Txt> : null}
        {purchases.mode === 'mock' ? <Txt variant="small" color={c.inkSoft} style={{ marginTop: space.lg }}>{t('paywall.mock')}</Txt> : null}
        <Txt variant="small" color={c.inkSoft} style={{ marginTop: space.lg }}>{t('paywall.legal')}</Txt>
        {supporter && mode === 'settings' ? <Row style={{ marginTop: space.sm }}>{link(t('settings.manage'), () => Linking.openURL(MANAGE_URL).catch(() => {}))}</Row> : null}
      </ScrollView>

      <View style={{ paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: Math.max(pad - space.md, space.xs), borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line, backgroundColor: c.bg, gap: space.sm }}>
        <Row style={{ justifyContent: 'center', gap: space.xs }}>
          <Check strokeWidth={1.75} size={16} color={c.moss} />
          <Txt variant="small" color={c.inkSoft}>{t('paywall.cancel')}</Txt>
        </Row>
        {/* With no product to buy (offline, store down) the first visit must not dead-end: Continue then just leaves. */}
        <Button label={t('paywall.cta')} onPress={!loading && failed && mode === 'first' ? leave : buy} disabled={loading || (!chosen && !(failed && mode === 'first'))} loading={busy} />
        <Row style={{ justifyContent: 'center', flexWrap: 'wrap', columnGap: space.lg }}>
          {link(t('paywall.restore'), restore)}
          {legalLinks.terms ? link(t('paywall.terms'), () => Linking.openURL(legalLinks.terms).catch(() => {})) : null}
          {legalLinks.privacy ? link(t('paywall.privacy'), () => Linking.openURL(legalLinks.privacy).catch(() => {})) : null}
        </Row>
      </View>
    </Screen>
  );
}

/** One gift: the per-day figure large, its unit small; the border and fill settle on a spring when chosen. */
function Tile({ tile, selected, onPress }: { tile: TileView; selected: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const pr = usePress();
  const on = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    on.value = selected ? withSpring(1, spring.settle) : withTiming(0, { duration: duration.quick, easing: easing.out });
  }, [selected, on]);
  const look = useAnimatedStyle(() => ({
    borderColor: interpolateColor(on.value, [0, 1], [c.inkFaint, c.ink]),
    backgroundColor: interpolateColor(on.value, [0, 1], [c.bg, c.surface]),
    borderWidth: 1 + on.value,
  }));
  // popular: ink pill; makes a difference: warm gold pill. Both keep 4.5:1 text in light and dark.
  const badge = tile.badgeKind === 'popular' ? { bg: c.ink, fg: c.bg } : { bg: c.goldSoft, fg: c.ink };
  return (
    <Animated.View style={pr.scale}>
      <Pressable accessibilityRole="radio" accessibilityState={{ selected, checked: selected }} accessibilityLabel={tile.a11y}
        onPressIn={pr.onPressIn} onPressOut={pr.onPressOut}
        onPress={() => { haptic.tap(); onPress(); }}>
        <Animated.View style={[st.tile, look]}>
          <Row style={{ alignItems: 'baseline', gap: 2, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Txt variant="heading" style={{ fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] }}>{tile.figure}</Txt>
            <Txt variant="small" color={c.inkSoft}>{tile.unit}</Txt>
          </Row>
        </Animated.View>
      </Pressable>
      {tile.badge ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: -10, left: 0, right: 0, alignItems: 'center' }}>
          <View style={{ paddingHorizontal: space.sm + 2, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: badge.bg }}>
            <Txt variant="small" color={badge.fg} style={{ fontFamily: fonts.uiBold }}>{tile.badge}</Txt>
          </View>
        </View>
      ) : null}
    </Animated.View>
  );
}

const st = StyleSheet.create({
  tile: { minHeight: 84, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm, paddingVertical: space.lg, width: '100%' },
});
