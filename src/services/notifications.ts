import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { t } from '@/i18n';
import { createReminders, type ReminderApi, type ReminderState } from './reminders';

const supported = Platform.OS !== 'web';

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

/** expo-notifications adapter for the reminder service. */
const expoApi: ReminderApi = {
  cancelAll: () => Notifications.cancelAllScheduledNotificationsAsync(),
  getPermission: async () => {
    const p = await Notifications.getPermissionsAsync();
    return { granted: p.granted, canAskAgain: p.canAskAgain };
  },
  requestPermission: async () => (await Notifications.requestPermissionsAsync()).granted,
  ensureChannel: async () => {
    await Notifications.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: AndroidImportance.DEFAULT });
  },
  schedule: async ({ title, body, url, date }) => {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { url } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: 'reminders' },
    });
  },
};

const reminders = createReminders(expoApi, { android: Platform.OS === 'android', translate: (k) => t(k) });

export async function ensureNotificationPermission(): Promise<boolean> {
  return supported ? reminders.permitted() : false;
}

/** See createReminders().sync: replaces all scheduled reminders with the next 14 dated ones. No-op on web. */
export async function syncReminder(state: Omit<ReminderState, 'now'>): Promise<void> {
  if (supported) await reminders.sync(state);
}
