import { Pressable, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { Txt, Row } from './ui';
import { formatClock } from '@/lib/dates';
import { clampMinutes } from '@/lib/schedule';
import { radius, space, useTheme } from '@/theme';
import { haptic } from '@/services/haptics';

const PRESETS = [5 * 60, 5 * 60 + 30, 6 * 60, 6 * 60 + 30, 7 * 60, 8 * 60];

function StepBtn({ onPress, label, Icon }: { onPress: () => void; label: string; Icon: typeof Plus }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}
      style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
      <Icon strokeWidth={1.75} size={22} color={c.ink} />
    </Pressable>
  );
}

/** Big serif clock with 15-minute stepping and quick presets: no native date picker needed. */
export function TimeStepper({ value, onChange, hint }: { value: number; onChange: (m: number) => void; hint?: string }) {
  const { c } = useTheme();
  const step = (d: number) => { haptic.tap(); onChange(clampMinutes(value + d)); };
  return (
    <View style={{ alignItems: 'center', gap: space.xl }}>
      {hint ? <Txt variant="small" color={c.inkSoft}>{hint}</Txt> : null}
      <Row style={{ gap: space.xl }}>
        <StepBtn onPress={() => step(-15)} label="-15" Icon={Minus} />
        <Txt variant="numeral" accessibilityRole="header" style={{ minWidth: 190, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{formatClock(value)}</Txt>
        <StepBtn onPress={() => step(15)} label="+15" Icon={Plus} />
      </Row>
      <Row style={{ flexWrap: 'wrap', justifyContent: 'center', gap: space.sm }}>
        {PRESETS.map((p) => (
          <Pressable key={p} accessibilityRole="button" accessibilityState={{ selected: value === p }} onPress={() => { haptic.tap(); onChange(p); }}
            style={{ paddingHorizontal: space.lg, minHeight: 44, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: value === p ? c.ink : c.line, backgroundColor: value === p ? c.surface : 'transparent' }}>
            <Txt variant="label">{formatClock(p)}</Txt>
          </Pressable>
        ))}
      </Row>
    </View>
  );
}
