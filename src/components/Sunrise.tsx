import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useTheme } from '@/theme';

/** The Alvorada mark: a rubric sun cresting a horizon, with manuscript-style rays. */
export function Sunrise({ size = 120 }: { size?: number }) {
  const { c } = useTheme();
  const rays = Array.from({ length: 7 }, (_, i) => {
    const a = Math.PI + (Math.PI * (i + 1)) / 8;
    return { x1: 60 + Math.cos(a) * 34, y1: 78 + Math.sin(a) * 34, x2: 60 + Math.cos(a) * 46, y2: 78 + Math.sin(a) * 46 };
  });
  return (
    <Svg width={size} height={size * 0.75} viewBox="0 0 120 90">
      {rays.map((r, i) => (
        <Line key={i} {...r} stroke={c.gold} strokeWidth={2.5} strokeLinecap="round" />
      ))}
      <Path d="M28 78a32 32 0 0 1 64 0Z" fill={c.rubric} />
      <Circle cx={60} cy={78} r={0} />
      <Line x1={10} y1={78} x2={110} y2={78} stroke={c.ink} strokeWidth={2.5} strokeLinecap="round" />
      <Line x1={26} y1={86} x2={94} y2={86} stroke={c.ink} strokeWidth={2} strokeLinecap="round" opacity={0.45} />
    </Svg>
  );
}
