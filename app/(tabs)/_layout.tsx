import { Platform } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookOpen, CalendarDays, SlidersHorizontal } from 'lucide-react-native';
import { fonts, useTheme } from '@/theme';
import { useT } from '@/i18n/useT';
import { haptic } from '@/services/haptics';
import { useAppStore } from '@/store/useAppStore';
import { entryRoute } from '@/lib/entry';

export default function TabsLayout() {
  const { c } = useTheme();
  const { t } = useT();
  // Edge-to-edge on Android (gesture bar / 3-button nav) and the iOS home indicator both live in the bottom inset.
  // We size the bar explicitly so label + icon never get squeezed by it.
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, Platform.OS === 'android' ? 12 : 8);
  const onboarded = useAppStore((s) => s.onboarded);
  const paywallSeen = useAppStore((s) => s.paywallSeen);
  // Guard deep links and restored navigation state: the tabs only exist once onboarding and the paywall choice are done.
  const route = entryRoute({ onboarded, paywallSeen });
  if (route !== '/(tabs)') return <Redirect href={route} />;
  return (
    <Tabs
      screenListeners={{ tabPress: () => haptic.tap() }}
      screenOptions={{
        headerShown: false,
        // tabs are peers: a quick crossfade, never a slide
        animation: 'fade',
        tabBarActiveTintColor: c.rubric,
        tabBarInactiveTintColor: c.inkFaint,
        // Tab labels stay at their size like the system tab bar (iOS shows them in the Large Content Viewer
        // instead); scaled they were clipped by the bar. Screen content scales freely.
        tabBarAllowFontScaling: false,
        tabBarLabelStyle: { fontFamily: fonts.uiMedium, fontSize: 12, lineHeight: 16, marginTop: 2, paddingBottom: 2 },
        tabBarIconStyle: { marginTop: 2 },
        tabBarItemStyle: { paddingTop: 4, minHeight: 52 },
        tabBarStyle: {
          backgroundColor: c.bg,
          borderTopColor: c.line,
          borderTopWidth: 1,
          height: 60 + 8 + bottom,
          paddingBottom: bottom,
          paddingTop: 4,
          elevation: 0,
        },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.today'), tabBarIcon: ({ color, size }) => <BookOpen color={color} strokeWidth={1.75} size={size} /> }} />
      <Tabs.Screen name="journey" options={{ title: t('tabs.journey'), tabBarIcon: ({ color, size }) => <CalendarDays color={color} strokeWidth={1.75} size={size} /> }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings'), tabBarIcon: ({ color, size }) => <SlidersHorizontal color={color} strokeWidth={1.75} size={size} /> }} />
    </Tabs>
  );
}
