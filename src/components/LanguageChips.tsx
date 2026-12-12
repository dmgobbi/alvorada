import { Pressable } from 'react-native';
import { Row, Txt } from './ui';
import { LANGUAGES, LANGUAGE_META, type Lang } from '@/i18n/languages';
import { haptic } from '@/services/haptics';
import { radius, space, useTheme } from '@/theme';

/** Compact three-way language switcher (PT / EN / ES). Names are always written in their own language. */
export function LanguageChips({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  const { c } = useTheme();
  return (
    <Row style={{ gap: space.xs }}>
      {LANGUAGES.map((l) => {
        const on = l === value;
        return (
          <Pressable key={l} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={LANGUAGE_META[l].nativeName}
            onPress={() => { haptic.tap(); onChange(l); }} hitSlop={4}
            style={{ minWidth: 48, minHeight: 44, paddingHorizontal: space.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: on ? 1.5 : 1, borderColor: on ? c.ink : c.line, backgroundColor: on ? c.surface : 'transparent' }}>
            <Txt variant="label" color={on ? c.ink : c.inkSoft}>{LANGUAGE_META[l].short}</Txt>
          </Pressable>
        );
      })}
    </Row>
  );
}
