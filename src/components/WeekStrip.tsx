import { View } from 'react-native';
import { Check } from 'lucide-react-native';
import { Txt } from './ui';
import { addDays, parseDayKey, type DayKey } from '@/lib/dates';
import type { History } from '@/lib/streak';
import { space, useTheme } from '@/theme';

/** Last seven days ending today: rubric = read, gold = kept by a streak pause, ring = today still open, faint = missed. */
export function WeekStrip({ history, frozen = [], today, labels, words }: {
  history: History; frozen?: DayKey[]; today: DayKey; labels: string[]; words?: { read: string; paused: string };
}) {
  const { c } = useTheme();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessible accessibilityLabel={days.map((d) => `${d}${history[d] ? `, ${words?.read ?? ''}` : frozen.includes(d) ? `, ${words?.paused ?? ''}` : ''}`).join('; ')}>
      {days.map((d) => {
        const done = !!history[d];
        const paused = !done && frozen.includes(d);
        const isToday = d === today;
        return (
          <View key={d} style={{ alignItems: 'center', gap: space.xs, flex: 1 }}>
            <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? c.rubric : paused ? c.goldSoft : 'transparent', borderWidth: done ? 0 : isToday || paused ? 1.5 : 1, borderColor: paused ? c.gold : isToday ? c.ink : c.line }}>
              {done ? <Check strokeWidth={1.75} size={16} color={c.onRubric} /> : null}
            </View>
            <Txt variant="small" color={isToday ? c.ink : c.inkFaint}>{labels[parseDayKey(d).getDay()]}</Txt>
          </View>
        );
      })}
    </View>
  );
}
