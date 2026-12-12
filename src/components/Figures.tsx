import { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Line, Rect } from 'react-native-svg';
import { Txt } from '@/components/ui';
import { bibleSpines, lifeLine } from '@/lib/figures';
import { duration, easing, useTheme } from '@/theme';

/**
 * The onboarding data figures. Every mark is a true value already on the screen;
 * hairline strokes, flat token fills, no faces, gradients or shadows. Hidden from screen readers because the sentence
 * under each figure says the same thing. Each draws once; with Reduce Motion it starts in its final state.
 */

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const HAIR = 1;

/** Measures its own width so the geometry is exact on every screen size. */
function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

/** 0 to 1 once, after `delayMs`, over `ms`. Final from the first frame with Reduce Motion. */
function useDrawOn(ms: number, delayMs: number) {
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) { p.value = 1; return; }
    p.value = withDelay(delayMs, withTiming(1, { duration: ms, easing: easing.out }));
  }, [reduce, ms, delayMs, p]);
  return p;
}

/**
 * The rest of a life as a ruler: one tick per year from today's age to `life`, a taller tick each decade, the two
 * ends labelled. The share of those years spent on the phone fills in rubric from the right end, drawn as the
 * numeral's count-up lands.
 */
export function LifeLine({ yearsAhead, life, hoursPerDay, delayMs = 0 }: { yearsAhead: number; life: number; hoursPerDay: number; delayMs?: number }) {
  const { c } = useTheme();
  const [w, onLayout] = useWidth();
  const H = 40;
  const base = 28;
  const g = lifeLine({ yearsAhead, life, hoursPerDay, width: Math.max(0, w - HAIR) });
  const p = useDrawOn(duration.count, delayMs);
  const fill = useAnimatedStyle(() => ({ width: g.fillWidth * p.value + (p.value > 0 ? HAIR : 0) }));
  // minor ticks in the hairline colour, decades in inkFaint; inside the fill they are cut out in the background
  const ticks = (minor: string, major: string) => g.ticks.map((t) => (
    <Line key={t.age} x1={t.x + HAIR / 2} x2={t.x + HAIR / 2} y1={base - (t.major ? 14 : 7)} y2={base} stroke={t.major ? major : minor} strokeWidth={HAIR} />
  ));
  return (
    <View {...hidden} style={{ width: '100%', gap: 6 }}>
      <View onLayout={onLayout} style={{ height: H }}>
        {w > 0 ? (
          <>
            <Svg width={w} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
              <Line x1={0} x2={w} y1={base} y2={base} stroke={c.inkFaint} strokeWidth={HAIR} />
              {ticks(c.line, c.inkFaint)}
            </Svg>
            <Animated.View style={[{ position: 'absolute', right: 0, top: 0, height: H, overflow: 'hidden' }, fill]}>
              <Svg width={w} height={H} style={{ position: 'absolute', right: 0, top: 0 }}>
                <Rect x={g.fillX} y={base - 14} width={g.fillWidth + HAIR} height={14} fill={c.rubric} />
                {ticks(c.bg, c.bg)}
                <Line x1={0} x2={w} y1={base} y2={base} stroke={c.rubric} strokeWidth={HAIR} />
              </Svg>
            </Animated.View>
          </>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: -6 }}>
        <Txt variant="small" color={c.inkSoft} style={{ fontVariant: ['tabular-nums'] }}>{String(g.startAge)}</Txt>
        <Txt variant="small" color={c.inkSoft} style={{ fontVariant: ['tabular-nums'] }}>{String(g.endAge)}</Txt>
      </View>
    </View>
  );
}

/**
 * The 66 books as spines on a shelf, in canonical order, each as tall as its chapter count (Psalms tallest), with a gap
 * between the testaments. They fill left to right in gold, the give-back colour, over about 900 ms, once.
 */
export function SixtySixSpines({ height = 64, delayMs = 0 }: { height?: number; delayMs?: number }) {
  const { c } = useTheme();
  const [w, onLayout] = useWidth();
  const spines = w > 0 ? bibleSpines(w, height - HAIR, { spineWidth: 2, testamentGap: 8 }) : [];
  const p = useDrawOn(duration.count, delayMs);
  const fill = useAnimatedStyle(() => ({ width: w * p.value }));
  const draw = (color: string) => (
    <Svg width={w} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
      {spines.map((s) => <Rect key={s.id} x={s.x} y={height - HAIR - s.height} width={2} height={s.height} fill={color} />)}
      <Line x1={0} x2={w} y1={height - HAIR / 2} y2={height - HAIR / 2} stroke={c.inkFaint} strokeWidth={HAIR} />
    </Svg>
  );
  return (
    <View {...hidden} onLayout={onLayout} style={{ width: '100%', height }}>
      {w > 0 ? (
        <>
          {draw(c.line)}
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, height, overflow: 'hidden' }, fill]}>{draw(c.gold)}</Animated.View>
        </>
      ) : null}
    </View>
  );
}
