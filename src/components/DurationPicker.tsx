import { Pressable, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { Txt, Row } from './ui';
import { radius, space, useTheme } from '@/theme';
import { useT } from '@/i18n/useT';
import { haptic } from '@/services/haptics';

const CHIPS = [1, 3, 5, 10, 15];

/** Minutes picker: chips for the common cases plus +/- for anything up to 60 ("10+"). */
export function DurationPicker({ value, onChange, suggested }: { value: number; onChange: (m: number) => void; suggested?: number }) {
  const { c } = useTheme();
  const { t } = useT();
  return (
    <View style={{ alignItems: 'center', gap: space.xl }}>
      <View style={{ alignItems: 'center' }}>
        <Txt variant="numeral" style={{ fontVariant: ['tabular-nums'] }}>{value}</Txt>
        <Txt variant="label" color={c.inkSoft}>{t('common.minUnit')}</Txt>
      </View>
      <Row style={{ gap: space.sm, flexWrap: 'wrap', justifyContent: 'center' }}>
        {CHIPS.map((m) => {
          const sel = value === m;
          return (
            <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected: sel }} onPress={() => { haptic.tap(); onChange(m); }}
              style={{ minWidth: 56, minHeight: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderWidth: sel ? 1.5 : 1, borderColor: sel ? c.ink : c.inkFaint, backgroundColor: sel ? c.surface : 'transparent' }}>
              <Txt variant="heading">{m === 15 ? '10+' : m}</Txt>
            </Pressable>
          );
        })}
      </Row>
      <Row style={{ gap: space.lg }}>
        {[-1, 1].map((d) => (
          <Pressable key={d} accessibilityRole="button" accessibilityLabel={t(d < 0 ? 'common.minuteLess' : 'common.minuteMore')} onPress={() => { haptic.tap(); onChange(Math.min(60, Math.max(1, value + d))); }}
            style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
            {d < 0 ? <Minus strokeWidth={1.75} size={22} color={c.ink} /> : <Plus strokeWidth={1.75} size={22} color={c.ink} />}
          </Pressable>
        ))}
      </Row>
      {suggested ? <Txt variant="small" color={c.inkSoft}>{t('quiz.duration.suggest', { count: suggested })}</Txt> : null}
    </View>
  );
}
