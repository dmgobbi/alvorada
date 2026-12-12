import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme';

function Piece({ x, delay, color, drift, spin, w, h, height }: { x: number; delay: number; color: string; drift: number; spin: number; w: number; h: number; height: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) })); }, [p, delay]);
  const st = useAnimatedStyle(() => ({
    opacity: p.value < 0.8 ? 1 : (1 - p.value) * 5,
    transform: [{ translateX: drift * p.value }, { translateY: -40 + p.value * height * 0.9 }, { rotate: `${spin * p.value}deg` }],
  }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: 0, width: w, height: h, borderRadius: 2, backgroundColor: color }, st]} />;
}

/** Paper-confetti in the palette: rubric, gold, ink. One burst, then gone. */
export function Celebration({ count = 36 }: { count?: number }) {
  const { c } = useTheme();
  const { width, height } = useWindowDimensions();
  const [pieces] = useState(() => Array.from({ length: count }, (_, i) => ({
    x: Math.random() * width, delay: Math.random() * 500, color: [c.rubric, c.gold, c.ink, c.goldSoft][i % 4],
    drift: (Math.random() - 0.5) * 120, spin: (Math.random() - 0.5) * 720, w: 6 + Math.random() * 6, h: 10 + Math.random() * 10,
  })));
  // Falling confetti is pure decoration: with reduce motion on, the celebration is the numeral and the words alone.
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <Animated.View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => <Piece key={i} {...p} height={height} />)}
    </Animated.View>
  );
}
