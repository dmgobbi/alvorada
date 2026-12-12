import { useEffect } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Fraunces_400Regular, Fraunces_400Regular_Italic, Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { Literata_400Regular, Literata_400Regular_Italic, Literata_600SemiBold } from '@expo-google-fonts/literata';
import { InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAppStore } from '@/store/useAppStore';
import { useSideEffects } from '@/features/useSideEffects';
import { useLang } from '@/i18n/useT';
import { useTheme } from '@/theme';
import { purchases } from '@/services/purchases';
import { canUseApp } from '@/lib/entry';
import { routeForLink } from '@/lib/links';
import { refreshSupporter } from '@/features/support/refreshSupporter';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fraunces_400Regular, Fraunces_400Regular_Italic, Fraunces_600SemiBold,
    Literata_400Regular, Literata_400Regular_Italic, Literata_600SemiBold,
    InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold,
  });
  const hydrated = useAppStore((s) => s.hydrated);
  const { c, isDark } = useTheme();
  useLang();
  useSideEffects();
  const router = useRouter();
  const reduce = useReducedMotion();

  // Tapping the morning reminder opens the reading screen (cold start and warm).
  useEffect(() => {
    if (!hydrated) return;
    const open = (r: Notifications.NotificationResponse | null) => {
      const route = routeForLink(r?.notification.request.content.data?.url);
      if (route && canUseApp(useAppStore.getState())) router.push(route);
    };
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [router, hydrated]);

  useEffect(() => {
    refreshSupporter(purchases, useAppStore.getState().setSupporter);
  }, []);

  useEffect(() => {
    if (fontsLoaded && hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, hydrated]);

  if (!fontsLoaded || !hydrated) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <SafeAreaProvider>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        {/* Native stack transitions: the platform's own push, sheets rise; entry points (onboarding, paywall, tabs) fade.
            With reduce motion everything crossfades. */}
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: reduce ? 'fade' : 'default' }}>
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="paywall" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="read" options={{ presentation: 'fullScreenModal', animation: reduce ? 'fade' : 'slide_from_bottom', gestureEnabled: false }} />
          <Stack.Screen name="reask" options={{ presentation: 'modal', animation: reduce ? 'fade' : 'slide_from_bottom' }} />
          <Stack.Screen name="support" options={{ animation: reduce ? 'fade' : 'slide_from_right' }} />
          <Stack.Screen name="blocking" options={{ presentation: 'modal', animation: reduce ? 'fade' : 'slide_from_bottom' }} />
          <Stack.Screen name="reliability" options={{ presentation: 'modal', animation: reduce ? 'fade' : 'slide_from_bottom' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
