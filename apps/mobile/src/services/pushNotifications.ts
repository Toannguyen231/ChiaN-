import { Platform } from 'react-native';
import type * as ConstantsTypes from 'expo-constants';
import type * as DeviceTypes from 'expo-device';
import type * as NotificationsTypes from 'expo-notifications';
import { authApi } from './authApi';

export const CHIANE_NOTIFICATION_CHANNEL_ID = 'chiane-default';
const EAS_PROJECT_ID = '39de7ce0-7b13-4564-a5ef-75d8cc912eed';

export type PushRegistrationState =
  | 'registered'
  | 'denied'
  | 'expo_go_limited'
  | 'fcm_pending'
  | 'unavailable';

export interface SyncPushTokenResult {
  state: PushRegistrationState;
  token: string | null;
  detail?: string;
}

export interface NotificationRoutePayload {
  screen?: string;
  groupId?: string;
  expenseId?: string;
  settlementId?: string;
}

function getSafeNotifications(): typeof NotificationsTypes | null {
  if (Platform.OS === 'web') {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as typeof NotificationsTypes;
  } catch {
    return null;
  }
}

function getSafeConstants(): typeof ConstantsTypes.default | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-constants') as { default?: typeof ConstantsTypes.default };
    return mod.default ?? (mod as unknown as typeof ConstantsTypes.default);
  } catch {
    return null;
  }
}

function getSafeDevice(): typeof DeviceTypes | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-device') as typeof DeviceTypes;
  } catch {
    return null;
  }
}

let handlerConfigured = false;
let channelConfigured = false;

async function ensureAndroidChannel(
  Notifications: typeof NotificationsTypes
): Promise<void> {
  if (Platform.OS !== 'android' || channelConfigured) {
    return;
  }
  try {
    await Notifications.setNotificationChannelAsync(CHIANE_NOTIFICATION_CHANNEL_ID, {
      name: 'Thông báo nhóm & Nhắc nhẹ',
      importance: Notifications.AndroidImportance.MAX,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      vibrationPattern: [0, 220, 140, 220],
      lightColor: '#D0F477',
      enableLights: true,
      enableVibrate: true,
      showBadge: true,
      sound: 'default',
    });
    channelConfigured = true;
  } catch {
    // Ignore channel setup errors on unsupported runtimes
  }
}

/**
 * Configures foreground notification banners and Android lock-screen high-importance channel.
 */
export function configureForegroundNotifications(): void {
  const Notifications = getSafeNotifications();
  if (!Notifications) {
    return;
  }

  if (!handlerConfigured) {
    try {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });
      handlerConfigured = true;
    } catch {
      // Ignore if native module is unavailable
    }
  }

  void ensureAndroidChannel(Notifications);
}

function isRunningInAndroidExpoGo(): boolean {
  if (Platform.OS !== 'android') {
    return false;
  }
  const Constants = getSafeConstants();
  if (!Constants) {
    return false;
  }
  return Constants.executionEnvironment === 'storeClient';
}

function resolveProjectId(): string {
  const Constants = getSafeConstants();
  const easProjectId = Constants?.expoConfig?.extra?.eas?.projectId;
  if (typeof easProjectId === 'string' && easProjectId.trim()) {
    return easProjectId.trim();
  }
  return EAS_PROJECT_ID;
}

async function ensureNotificationPermission(
  Notifications: typeof NotificationsTypes,
  promptPermission: boolean
): Promise<boolean> {
  await ensureAndroidChannel(Notifications);

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    return true;
  }
  if (!promptPermission || current.canAskAgain === false) {
    return false;
  }
  const requested = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: true,
      allowSound: true,
    },
  });
  return Boolean(requested.granted);
}

/**
 * Requests OS notification permission, obtains the Expo push token on supported builds,
 * and syncs it with ChiaNè API (`POST /api/v1/auth/me/push-token`).
 */
export async function syncDevicePushToken(options?: {
  promptPermission?: boolean;
}): Promise<SyncPushTokenResult> {
  const promptPermission = options?.promptPermission ?? true;
  const Notifications = getSafeNotifications();
  if (!Notifications) {
    return {
      state: 'unavailable',
      token: null,
      detail: 'Nền tảng hiện tại chưa hỗ trợ thông báo hệ thống.',
    };
  }

  configureForegroundNotifications();

  try {
    const granted = await ensureNotificationPermission(Notifications, promptPermission);
    if (!granted) {
      return {
        state: 'denied',
        token: null,
        detail: 'Bạn chưa cấp quyền Thông báo cho ChiaNè trong Cài đặt máy.',
      };
    }

    if (isRunningInAndroidExpoGo()) {
      return {
        state: 'expo_go_limited',
        token: null,
        detail:
          'Expo Go Android không cấp Push Token từ xa (tính năng này chạy trên file cài .apk / Google Play), nhưng thông báo cục bộ vẫn hoạt động.',
      };
    }

    const Device = getSafeDevice();
    if (Device && Device.isDevice === false && Platform.OS === 'ios') {
      return {
        state: 'unavailable',
        token: null,
        detail: 'iOS Simulator không hỗ trợ nhận Apple Push Token; hãy dùng máy thật.',
      };
    }

    const tokenRes = await Notifications.getExpoPushTokenAsync({
      projectId: resolveProjectId(),
    });
    const token = tokenRes?.data?.trim();
    if (!token) {
      return {
        state: 'unavailable',
        token: null,
        detail: 'Chưa nhận được mã thiết bị Expo Push Token.',
      };
    }

    await authApi.registerPushToken(token);
    return {
      state: 'registered',
      token,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err ?? '');
    if (
      /FirebaseApp|Default FirebaseApp is not initialized|FIS_AUTH_ERROR|MISSING_INSTANCEID_SERVICE/i.test(
        message
      )
    ) {
      return {
        state: 'fcm_pending',
        token: null,
        detail:
          'Bản .apk hiện tại chưa gắn khóa Firebase FCM (google-services.json), nhưng thông báo cục bộ và màn hình khóa vẫn hoạt động bình thường.',
      };
    }

    return {
      state: 'unavailable',
      token: null,
      detail: 'Không thể đồng bộ token thông báo lúc này. Vui lòng thử lại sau.',
    };
  }
}

/**
 * Schedules a real OS lock-screen notification in 3 seconds so testers can verify
 * banner, sound, and lock-screen display on their phone immediately.
 */
export async function sendLockScreenTestNotification(): Promise<{
  ok: boolean;
  message: string;
}> {
  const Notifications = getSafeNotifications();
  if (!Notifications) {
    return {
      ok: false,
      message: 'Thiết bị hoặc trình duyệt này chưa hỗ trợ thông báo OS.',
    };
  }

  configureForegroundNotifications();

  try {
    const granted = await ensureNotificationPermission(Notifications, true);
    if (!granted) {
      return {
        ok: false,
        message: 'Hãy bật quyền Thông báo trong Cài đặt điện thoại trước khi thử nhé.',
      };
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'ChiaNè · Kiểm tra màn hình khóa',
        body: 'Thông báo, chuông và hiển thị ngoài màn hình khóa đã sẵn sàng!',
        sound: 'default',
        color: '#173E32',
        data: { screen: 'MainTabs' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 3,
        channelId:
          Platform.OS === 'android' ? CHIANE_NOTIFICATION_CHANNEL_ID : undefined,
      },
    });

    return {
      ok: true,
      message: 'Sẽ gửi thông báo sau 3 giây — bạn có thể khóa màn hình ngay để xem thử!',
    };
  } catch {
    return {
      ok: false,
      message: 'Không thể lên lịch thông báo thử lúc này.',
    };
  }
}

function parseNotificationPayload(
  response: NotificationsTypes.NotificationResponse | null | undefined
): NotificationRoutePayload | null {
  const data = response?.notification?.request?.content?.data;
  if (!data || typeof data !== 'object') {
    return null;
  }
  const record = data as Record<string, unknown>;
  const payload: NotificationRoutePayload = {};
  if (typeof record.screen === 'string') payload.screen = record.screen;
  if (typeof record.groupId === 'string') payload.groupId = record.groupId;
  if (typeof record.expenseId === 'string') payload.expenseId = record.expenseId;
  if (typeof record.settlementId === 'string') payload.settlementId = record.settlementId;
  return payload.screen || payload.groupId || payload.expenseId || payload.settlementId
    ? payload
    : null;
}

/**
 * Listens for taps on OS notifications (cold launch + background/foreground) and routes inside app.
 */
export function subscribeNotificationNavigation(
  onNavigate: (payload: NotificationRoutePayload) => void
): () => void {
  const Notifications = getSafeNotifications();
  if (!Notifications) {
    return () => {};
  }

  let cancelled = false;

  if (typeof Notifications.getLastNotificationResponseAsync === 'function') {
    void Notifications.getLastNotificationResponseAsync()
      .then((res) => {
        if (cancelled) return;
        const payload = parseNotificationPayload(res);
        if (payload) {
          onNavigate(payload);
        }
      })
      .catch(() => {});
  }

  const sub = Notifications.addNotificationResponseReceivedListener((res) => {
    const payload = parseNotificationPayload(res);
    if (payload) {
      onNavigate(payload);
    }
  });

  return () => {
    cancelled = true;
    sub.remove();
  };
}
