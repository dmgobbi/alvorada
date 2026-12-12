import { useColorScheme } from 'react-native';
import { dark, light, type Palette } from './tokens';

export * from './tokens';
export * from './motion';

export function useTheme(): { c: Palette; isDark: boolean } {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return { c: isDark ? dark : light, isDark };
}
