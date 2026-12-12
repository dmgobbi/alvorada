import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { PRESS_SCALE, duration, easing, fonts, radius, rise as riseToken, shadow, space, spring, type, useTheme } from '@/theme';
import { haptic } from '@/services/haptics';

export const ease = easing.rise;

/**
 * Staggered rise-in used once per screen, never per element type (tokens in theme/motion). With the OS "reduce motion"
 * setting on, content simply appears: rise() is built with .reduceMotion(ReduceMotion.System).
 */
export const rise = riseToken;

/**
 * Display sizes (hero titles, 64-104 pt numerals) scale with the OS text size up to 1.3x, then stop, so a streak
 * numeral never pushes its label off screen. Body and UI text scale without a cap.
 */
export const DISPLAY_MAX_SCALE = 1.3;

/** Drives a press shared value (0 = rest, 1 = pressed). Kept outside components so the compiler lint sees a plain function. */
function press(v: { value: number }, down: boolean) {
  v.value = down ? withTiming(1, { duration: 100, easing: easing.out }) : withSpring(0, spring.press);
}

/** Press feedback shared by buttons, choices and tiles: scale to PRESS_SCALE and a slight darkening veil. */
export function usePress() {
  const p = useSharedValue(0);
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(p.value, [0, 1], [1, PRESS_SCALE]) }] }));
  const veil = useAnimatedStyle(() => ({ opacity: p.value * 0.12 }));
  return { scale, veil, onPressIn: () => press(p, true), onPressOut: () => press(p, false) };
}

/**
 * Headings break lines evenly (no single-word widows such as "passar" alone on a line): Android's balanced break
 * strategy, and CSS text-wrap: balance on web. iOS balances short display text by itself.
 */
const DISPLAY_VARIANTS = new Set<string>(['hero', 'title', 'heading', 'lead']);
const WEB_BALANCE = (Platform.OS === 'web' ? { textWrap: 'balance' } : {}) as TextStyle;

export function Txt({ variant = 'body', style, children, color, ...rest }: {
  variant?: keyof typeof type; style?: StyleProp<TextStyle>; children?: ReactNode; color?: string; numberOfLines?: number; accessibilityRole?: 'header';
  accessibilityLabel?: string; accessibilityLiveRegion?: 'none' | 'polite' | 'assertive';
}) {
  const { c } = useTheme();
  const display = DISPLAY_VARIANTS.has(variant);
  return (
    <Text {...rest} maxFontSizeMultiplier={variant === 'numeral' || variant === 'hero' ? DISPLAY_MAX_SCALE : undefined}
      textBreakStrategy={display ? 'balanced' : undefined}
      style={[type[variant], { color: color ?? c.ink }, display && WEB_BALANCE, style]}>
      {children}
    </Text>
  );
}

export function Screen({ children, style, scheme = 'bg' }: { children: ReactNode; style?: StyleProp<ViewStyle>; scheme?: 'bg' | 'surface' }) {
  const { c } = useTheme();
  return <SafeAreaView style={[{ flex: 1, backgroundColor: scheme === 'bg' ? c.bg : c.surface }, style]}>{children}</SafeAreaView>;
}

export function Button({ label, onPress, variant = 'primary', disabled, loading, icon, style }: {
  label: string; onPress: () => void; variant?: 'primary' | 'quiet' | 'outline'; disabled?: boolean; loading?: boolean; icon?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const { c, isDark } = useTheme();
  const pr = usePress();
  const bg = variant === 'primary' ? c.rubric : 'transparent';
  const fg = variant === 'primary' ? c.onRubric : variant === 'outline' ? c.ink : c.inkSoft;
  return (
    <Animated.View style={[pr.scale, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
        disabled={disabled || loading}
        onPressIn={pr.onPressIn}
        onPressOut={pr.onPressOut}
        onPress={() => { if (variant === 'primary') haptic.light(); else haptic.tap(); onPress(); }}
        style={[
          s.btn,
          { backgroundColor: bg, borderColor: variant === 'outline' ? c.line : 'transparent', opacity: disabled ? 0.4 : 1 },
          variant === 'primary' && shadow(isDark, c),
        ]}
      >
        {variant === 'primary' ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius.pill, backgroundColor: c.ink }, pr.veil]} /> : null}
        {loading ? <ActivityIndicator color={fg} /> : (
          <>
            {icon}
            <Text style={[type.label, { color: fg, fontSize: 16, lineHeight: 21, textAlign: 'center', flexShrink: 1 }]}>{label}</Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

/**
 * Selectable row for single and multi choice: a full-width hairline row (no box around it). It tints on press instead
 * of scaling and settles on `surface` when selected, with the rubric mark springing in.
 */
export function Choice({ label, body, selected, onPress, multi }: { label: string; body?: string; selected: boolean; onPress: () => void; multi?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ selected, checked: selected }}
      onPress={() => { haptic.tap(); onPress(); }}
      style={({ pressed }) => [s.choice, { backgroundColor: pressed ? c.sunk : selected ? c.surface : 'transparent', borderBottomColor: c.line }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[type.bodyStrong, { color: c.ink }]}>{label}</Text>
        {body ? <Text style={[type.small, { color: c.inkSoft, marginTop: 2 }]}>{body}</Text> : null}
      </View>
      <Mark on={selected} square={multi} />
    </Pressable>
  );
}

/** The selection mark: outline when off; a rubric fill that springs in (scale 0.6 -> 1) when on. */
export function Mark({ on, square, color }: { on: boolean; square?: boolean; color?: string }) {
  const { c } = useTheme();
  const fill = color ?? c.rubric;
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = on ? withSpring(1, spring.pop) : withTiming(0, { duration: duration.micro, easing: easing.out });
  }, [on, v]);
  const inner = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 1.4), transform: [{ scale: 0.6 + 0.4 * v.value }] }));
  return (
    <View style={[s.mark, { borderColor: on ? fill : c.inkFaint, borderRadius: square ? 7 : 12 }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { margin: -1.5, borderRadius: square ? 7 : 12, backgroundColor: fill, alignItems: 'center', justifyContent: 'center' }, inner]}>
        <Check strokeWidth={1.75} size={14} color={c.onRubric} />
      </Animated.View>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Divider() {
  const { c } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.line }} />;
}

export function useBottomPad() {
  return Math.max(useSafeAreaInsets().bottom, space.lg);
}

const s = StyleSheet.create({
  btn: { minHeight: 56, borderRadius: radius.pill, paddingHorizontal: space.xl, paddingVertical: space.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, borderWidth: 1 },
  choice: { minHeight: 60, paddingVertical: space.md, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  mark: { width: 24, height: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});

export { fonts };
