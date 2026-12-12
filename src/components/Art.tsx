import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { easing, useTheme } from '@/theme';

/** ProgressRing: a rubric ring that fills to `progress` (the calculating step and Today's reading ring). */
const ACircle = Animated.createAnimatedComponent(Circle);

export function ProgressRing({ progress, durationMs, size = 168, stroke = 14, children }: {
  progress: number; durationMs: number; size?: number; stroke?: number; children?: React.ReactNode;
}) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = reduce ? progress : withTiming(progress, { duration: durationMs, easing: easing.inOut });
  }, [progress, durationMs, reduce, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - p.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.sunk} strokeWidth={stroke} fill="none" />
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke={c.rubric} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${len} ${len}`} animatedProps={props} />
      </Svg>
      {children}
    </View>
  );
}
