import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import IconBell from '../../../assets/figma/icon-bell.svg';
import {
  AppHeader,
  ChiaNeButton,
  InfoCard,
  ScalePressable,
  ScreenContainer,
  showToast,
} from '../../components';
import type { AppStackParamList } from '../../navigation/types';
import { ApiClientError } from '../../services/apiClient';
import { authApi } from '../../services/authApi';
import {
  sendLockScreenTestNotification,
  syncDevicePushToken,
  type PushRegistrationState,
} from '../../services/pushNotifications';
import { useAuthStore } from '../../store/authStore';
import { colors, fonts, radii, shadows } from '../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'NotificationPreferences'>;

export function NotificationPreferencesScreen({ navigation }: Props) {
  const user = useAuthStore((s) => s.user);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);

  const [notifyReminders, setNotifyReminders] = useState(
    user?.notifyReminders ?? true
  );
  const [notifyExpenses, setNotifyExpenses] = useState(
    user?.notifyExpenses ?? true
  );
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [hasPushToken, setHasPushToken] = useState<boolean | null>(null);
  const [pushState, setPushState] = useState<PushRegistrationState | null>(null);
  const [pushDetail, setPushDetail] = useState<string | null>(null);
  const [pushActionBusy, setPushActionBusy] = useState(false);
  const [testingLockScreen, setTestingLockScreen] = useState(false);

  useEffect(() => {
    let active = true;
    authApi
      .getPushTokenStatus()
      .then((res) => {
        if (active) {
          setHasPushToken(res.registered);
          if (res.registered) {
            setPushState('registered');
          }
        }
      })
      .catch(() => {
        if (active) setHasPushToken(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSyncPushToken = async () => {
    setPushActionBusy(true);
    setErrorText(null);
    try {
      const res = await syncDevicePushToken({ promptPermission: true });
      setPushState(res.state);
      setPushDetail(res.detail ?? null);
      if (res.state === 'registered') {
        setHasPushToken(true);
        showToast('Đã kết nối thông báo đẩy cho thiết bị này!');
      } else if (res.detail) {
        showToast({ message: res.detail, tone: 'info', durationMs: 3600 });
      }
    } finally {
      setPushActionBusy(false);
    }
  };

  const handleSendLockScreenTest = async () => {
    setTestingLockScreen(true);
    setErrorText(null);
    try {
      const res = await sendLockScreenTestNotification();
      showToast({
        message: res.message,
        tone: res.ok ? 'success' : 'warning',
        durationMs: 4000,
      });
    } finally {
      setTestingLockScreen(false);
    }
  };

  const handleClearPushToken = async () => {
    setPushActionBusy(true);
    try {
      await authApi.registerPushToken(null);
      setHasPushToken(false);
      setPushState(null);
      setPushDetail(null);
    } catch (err) {
      setErrorText(
        err instanceof ApiClientError
          ? err.message
          : 'Không thể cập nhật trạng thái Push Notification.'
      );
    } finally {
      setPushActionBusy(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorText(null);
    setSavedNotice(false);
    try {
      await authApi.updateMe({ notifyReminders, notifyExpenses });
      await refreshProfile();
      setSavedNotice(true);
    } catch (err) {
      setErrorText(
        err instanceof ApiClientError
          ? err.message
          : 'Không thể lưu tùy chọn thông báo.'
      );
    } finally {
      setSaving(false);
    }
  };

  const badgeMeta =
    hasPushToken || pushState === 'registered'
      ? {
          text: 'Đã kết nối thiết bị',
          bg: colors.positiveSurface,
          fg: colors.positive,
        }
      : pushState === 'denied'
        ? {
            text: 'Chưa cấp quyền OS',
            bg: colors.oweSurface,
            fg: colors.coral,
          }
        : pushState === 'expo_go_limited' || pushState === 'fcm_pending'
          ? {
              text: 'Thông báo cục bộ OK',
              bg: colors.butter,
              fg: colors.butterInk,
            }
          : {
              text: hasPushToken === null ? 'Đang kiểm tra...' : 'Chưa kết nối',
              bg: colors.surfaceSubtle,
              fg: colors.muted,
            };

  return (
    <ScreenContainer
      backgroundColor={colors.paper}
      header={
        <AppHeader
          title="Thông báo & nhắc nhẹ"
          onBack={() => navigation.goBack()}
        />
      }
      footer={
        <ChiaNeButton
          label="Lưu tùy chọn"
          variant="primary"
          loading={saving}
          onPress={() => void handleSave()}
        />
      }
    >
      <View style={styles.content}>
        {savedNotice ? (
          <InfoCard tone="lime">
            <Text style={styles.savedText}>Đã lưu cài đặt thông báo của bạn.</Text>
          </InfoCard>
        ) : null}

        {errorText ? (
          <InfoCard tone="peach">
            <Text style={styles.errorText}>{errorText}</Text>
          </InfoCard>
        ) : null}

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.textCol}>
              <Text style={styles.rowTitle}>Nhắc nhẹ thanh toán</Text>
              <Text style={styles.rowSub}>
                Nhận thông báo khi bạn bè gửi lời nhắc nhẹ hoặc xác nhận đã nhận tiền.
              </Text>
            </View>
            <Switch
              value={notifyReminders}
              onValueChange={(v) => {
                setNotifyReminders(v);
                setSavedNotice(false);
              }}
              trackColor={{ false: colors.line, true: colors.lime }}
              thumbColor={notifyReminders ? colors.forest : colors.white}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.textCol}>
              <Text style={styles.rowTitle}>Khoản chi & cập nhật nhóm</Text>
              <Text style={styles.rowSub}>
                Cập nhật khi có khoản chi mới, chỉnh sửa hoặc thành viên mới tham gia.
              </Text>
            </View>
            <Switch
              value={notifyExpenses}
              onValueChange={(v) => {
                setNotifyExpenses(v);
                setSavedNotice(false);
              }}
              trackColor={{ false: colors.line, true: colors.lime }}
              thumbColor={notifyExpenses ? colors.forest : colors.white}
            />
          </View>
        </View>

        <View style={styles.pushCard}>
          <View style={styles.pushHeaderRow}>
            <View style={styles.pushTitleRow}>
              <View style={styles.pushIconBox}>
                <IconBell width={18} height={18} />
              </View>
              <Text style={styles.rowTitle}>Thông báo màn hình khóa</Text>
            </View>
            <View style={[styles.pushBadge, { backgroundColor: badgeMeta.bg }]}>
              <Text style={[styles.pushBadgeText, { color: badgeMeta.fg }]}>
                {badgeMeta.text}
              </Text>
            </View>
          </View>

          <Text style={styles.rowSub}>
            {pushDetail ??
              'ChiaNè hỗ trợ đổ chuông và hiện thông báo ngay ngoài màn hình khóa khi có chi tiêu mới, xác nhận chuyển khoản hoặc lời nhắc nhẹ.'}
          </Text>

          <View style={styles.pushActionsCol}>
            <ScalePressable
              accessibilityRole="button"
              disabled={pushActionBusy}
              onPress={() => void handleSyncPushToken()}
              scaleTo={0.98}
              style={styles.syncPushBtn}
            >
              <Text style={styles.syncPushBtnText}>
                {pushActionBusy
                  ? 'Đang kết nối thiết bị...'
                  : 'Đồng bộ thông báo trên máy này'}
              </Text>
            </ScalePressable>

            <ScalePressable
              accessibilityRole="button"
              disabled={testingLockScreen}
              onPress={() => void handleSendLockScreenTest()}
              scaleTo={0.98}
              style={styles.testNotifBtn}
            >
              <Text style={styles.testNotifBtnText}>
                {testingLockScreen
                  ? 'Đang gửi thử...'
                  : 'Gửi thử thông báo màn hình khóa (3 giây)'}
              </Text>
            </ScalePressable>
          </View>

          {hasPushToken ? (
            <Pressable
              accessibilityRole="button"
              disabled={pushActionBusy}
              onPress={() => void handleClearPushToken()}
              style={styles.clearPushBtn}
            >
              <Text style={styles.clearPushBtnText}>
                {pushActionBusy ? 'Đang gỡ...' : 'Hủy đăng ký thiết bị này'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.noteCard}>
          <Text style={styles.noteText}>
            ChiaNè luôn giữ giới hạn tối đa 1 lời nhắc / người / 24 giờ để không làm phiền bạn bè.
          </Text>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
    paddingTop: 8,
  },
  savedText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.forest,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.coral,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    paddingVertical: 4,
    ...shadows.card,
  },
  row: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 12,
  },
  textCol: {
    flex: 1,
    gap: 4,
  },
  rowTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.ink,
  },
  rowSub: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.divider,
  },
  pushCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 12,
    ...shadows.card,
  },
  pushHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  pushTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pushIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pushBadge: {
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pushBadgeText: {
    fontFamily: fonts.bold,
    fontSize: 10,
  },
  pushActionsCol: {
    gap: 8,
  },
  syncPushBtn: {
    minHeight: 44,
    borderRadius: radii.button,
    backgroundColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  syncPushBtnText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.lime,
  },
  testNotifBtn: {
    minHeight: 44,
    borderRadius: radii.button,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  testNotifBtnText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.forest,
  },
  clearPushBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  clearPushBtnText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.coral,
  },
  noteCard: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  noteText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
});
