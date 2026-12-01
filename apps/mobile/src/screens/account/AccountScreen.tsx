import React, { useState } from 'react';
import { Linking, Modal, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import {
  useNavigation,
  type CompositeNavigationProp,
} from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { maskBankAccount } from '@chiane/shared';
import IconBank from '../../../assets/figma/icon-bank.svg';
import IconBell from '../../../assets/figma/icon-bell.svg';
import IconChevron from '../../../assets/figma/icon-chevron.svg';
import IconPlus from '../../../assets/figma/icon-plus.svg';
import IconShield from '../../../assets/figma/icon-shield.svg';
import {
  AvatarBadge,
  ChiaNeButton,
  ChiaNeInput,
  ConfirmDialog,
  IconEdit,
  IconGear,
  IconHelp,
  IconOffline,
  IconShare,
  ScalePressable,
  ScreenContainer,
  showToast,
} from '../../components';
import type { AppStackParamList, MainTabParamList } from '../../navigation/types';
import { ApiClientError, getPublicWebUrl } from '../../services/apiClient';
import { authApi } from '../../services/authApi';
import { useAuthStore } from '../../store/authStore';
import { useGroupsStore } from '../../store/groupsStore';
import { useOfflineQueueStore } from '../../store/offlineQueueStore';
import { colors, fonts, radii, shadows, sizes, tabularNums, typography } from '../../theme/tokens';

type AccountNav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'AccountTab'>,
  NativeStackNavigationProp<AppStackParamList>
>;

export function AccountScreen() {
  const navigation = useNavigation<AccountNav>();
  const user = useAuthStore((s) => s.user);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const logout = useAuthStore((s) => s.logout);
  const deleteAccount = useAuthStore((s) => s.deleteAccount);
  const clearGroupsStore = useGroupsStore((s) => s.clearStore);
  const offlineCount = useOfflineQueueStore((s) => s.items.length);

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [nameInput, setNameInput] = useState(user?.displayName ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

  const [helpOpen, setHelpOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const hasBank = Boolean(user?.bankBin && user?.bankAccountNumber);

  const handleOpenEditName = () => {
    setNameInput(user?.displayName ?? '');
    setNameError(null);
    setEditProfileOpen(true);
  };

  const handleSaveName = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameError('Tên hiển thị không được để trống.');
      return;
    }
    setSavingName(true);
    setNameError(null);
    try {
      await authApi.updateMe({ displayName: trimmed });
      await refreshProfile();
      setEditProfileOpen(false);
    } catch (err) {
      setNameError(
        err instanceof ApiClientError
          ? err.message
          : 'Không thể cập nhật tên hiển thị.'
      );
    } finally {
      setSavingName(false);
    }
  };

  const handleShareApp = async () => {
    await Share.share({
      message:
        'Dùng ChiaNè chia tiền nhóm cực gọn với hội bạn nè — chia lẻ từng đồng, tạo mã VietQR rõ ràng! https://chiane.app',
    });
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      clearGroupsStore();
      await logout();
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await deleteAccount();
      clearGroupsStore();
      setDeleteOpen(false);
      showToast('Đã xóa vĩnh viễn tài khoản của bạn.');
    } catch (err) {
      setDeleteOpen(false);
      showToast({
        message:
          err instanceof ApiClientError
            ? err.message
            : 'Không thể xóa tài khoản lúc này. Vui lòng thử lại.',
        tone: 'error',
        durationMs: 4000,
      });
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <ScreenContainer backgroundColor={colors.paper} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Tài khoản</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cài đặt thông báo"
          hitSlop={8}
          onPress={() => navigation.navigate('NotificationPreferences')}
          style={({ pressed }) => [styles.gearBtn, pressed && styles.pressed]}
        >
          <IconGear width={22} height={22} />
        </Pressable>
      </View>

      <View style={styles.content}>
        {/* Editorial Profile Hero Card */}
        <View style={styles.profileCard}>
          <AvatarBadge name={user?.displayName} size={58} highlight />
          <View style={styles.profileInfoCol}>
            <Text style={styles.profileName} numberOfLines={1}>
              {user?.displayName?.trim() || 'Thành viên ChiaNè'}
            </Text>
            <Text style={[styles.profilePhone, tabularNums]}>
              {user?.maskedPhone ?? ''}
            </Text>
            <ScalePressable
              accessibilityRole="button"
              onPress={handleOpenEditName}
              scaleTo={0.96}
              style={styles.editProfilePill}
            >
              <Text style={styles.editProfileLink}>Sửa hồ sơ</Text>
            </ScalePressable>
          </View>
        </View>

        {/* VietQR Bank Account Card */}
        <ScalePressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('BankAccount')}
          scaleTo={0.985}
          style={styles.bankCard}
        >
          <View style={styles.bankTopRow}>
            <View style={styles.bankTitleRow}>
              <View style={styles.bankIconWrap}>
                <IconBank width={22} height={22} />
              </View>
              <View style={styles.bankTitleCol}>
                <Text style={styles.bankTitle}>Ngân hàng nhận VietQR</Text>
                <View
                  style={[
                    styles.bankStatusPill,
                    {
                      backgroundColor: hasBank
                        ? colors.positiveSurface
                        : colors.butter,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.bankStatusText,
                      {
                        color: hasBank ? colors.positive : colors.butterInk,
                      },
                    ]}
                  >
                    {hasBank ? 'Đã bật VietQR' : 'Chưa liên kết'}
                  </Text>
                </View>
              </View>
            </View>
            {hasBank ? (
              <IconEdit width={19} height={19} color={colors.forest} />
            ) : (
              <IconPlus width={20} height={20} />
            )}
          </View>
          {hasBank ? (
            <Text style={[styles.bankSavedText, tabularNums]}>
              {`${user?.bankName ?? 'Ngân hàng'} · ${maskBankAccount(user?.bankAccountNumber) ?? ''}\n${(user?.bankAccountHolder || user?.displayName || '').toUpperCase()}`}
            </Text>
          ) : (
            <Text style={styles.bankEmptyText}>
              Thêm tài khoản để bạn bè quét VietQR chuyển khoản đúng số tiền.
            </Text>
          )}
        </ScalePressable>

        {/* Clean Settings List Card */}
        <View style={styles.settingsCard}>
          <Pressable
            onPress={() => navigation.navigate('NotificationPreferences')}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={styles.menuIconWrap}>
              <IconBell width={19} height={19} />
            </View>
            <Text style={styles.menuLabel}>Thông báo & nhắc nhẹ</Text>
            <IconChevron width={17} height={17} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => navigation.navigate('PhoneChange')}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={styles.menuIconWrap}>
              <IconShield width={19} height={19} />
            </View>
            <Text style={styles.menuLabel}>Quyền riêng tư & đổi SĐT</Text>
            <IconChevron width={17} height={17} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => navigation.navigate('OfflineSaved', {})}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={styles.menuIconWrap}>
              <IconOffline width={19} height={19} color={colors.ink} />
            </View>
            <Text style={styles.menuLabel}>Đã lưu trên máy</Text>
            {offlineCount > 0 ? (
              <View style={styles.countBadge}>
                <Text style={[styles.countBadgeText, tabularNums]}>{offlineCount}</Text>
              </View>
            ) : null}
            <IconChevron width={17} height={17} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => void handleShareApp()}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={styles.menuIconWrap}>
              <IconShare width={19} height={19} color={colors.ink} />
            </View>
            <Text style={styles.menuLabel}>Mời bạn dùng ChiaNè</Text>
            <IconChevron width={17} height={17} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => void Linking.openURL(getPublicWebUrl('/legal/privacy'))}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={styles.menuIconWrap}>
              <IconShield width={19} height={19} />
            </View>
            <Text style={styles.menuLabel}>Điều khoản & Chính sách riêng tư</Text>
            <IconChevron width={17} height={17} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => setHelpOpen(true)}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={styles.menuIconWrap}>
              <IconHelp width={19} height={19} color={colors.ink} />
            </View>
            <Text style={styles.menuLabel}>Trợ giúp & minh bạch</Text>
            <IconChevron width={17} height={17} />
          </Pressable>
        </View>

        <ChiaNeButton
          label="Đăng xuất"
          variant="quiet"
          onPress={() => setLogoutOpen(true)}
        />

        <Pressable
          accessibilityRole="button"
          onPress={() => setDeleteOpen(true)}
          style={({ pressed }) => [styles.deleteAccountBtn, pressed && styles.pressed]}
        >
          <Text style={styles.deleteAccountText}>Xóa tài khoản vĩnh viễn</Text>
        </Pressable>

        <View style={styles.footerWrap}>
          <Text style={styles.versionText}>ChiaNè 1.0.0</Text>
          <Text style={styles.taglineText}>
            Làm bằng sự tử tế, dành cho hội bạn.
          </Text>
        </View>
      </View>

      <Modal
        visible={editProfileOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setEditProfileOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={savingName ? undefined : () => setEditProfileOpen(false)}
        >
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Chỉnh sửa hồ sơ</Text>
            <ChiaNeInput
              label="Tên hiển thị"
              value={nameInput}
              onChangeText={(t) => {
                setNameInput(t);
                if (nameError) setNameError(null);
              }}
              placeholder="Ví dụ: Nguyễn An"
              maxLength={60}
              errorText={nameError}
            />
            <View style={styles.modalActions}>
              <ChiaNeButton
                label="Lưu thay đổi"
                variant="primary"
                loading={savingName}
                onPress={() => void handleSaveName()}
              />
              <ChiaNeButton
                label="Đóng"
                variant="quiet"
                disabled={savingName}
                onPress={() => setEditProfileOpen(false)}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={helpOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHelpOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setHelpOpen(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Trợ giúp & Minh bạch</Text>
            <Text style={styles.helpBody}>
              {
                '• Mọi khoản chia đều làm tròn đến từng đồng (+1 ₫) để tổng luôn khớp 100%.\n• Mã VietQR chỉ được tạo từ số tài khoản bạn lưu.\n• Số dư nhóm chỉ cập nhật sau khi người nhận tiền bấm xác nhận.\n• Nếu mất mạng khi thêm khoản chi, ChiaNè tự động lưu trên máy để bạn không bị mất dữ liệu.'
              }
            </Text>
            <View style={styles.legalLinksRow}>
              <Pressable
                accessibilityRole="link"
                onPress={() => void Linking.openURL(getPublicWebUrl('/legal/privacy'))}
              >
                <Text style={styles.legalLinkText}>Chính sách riêng tư</Text>
              </Pressable>
              <Text style={styles.legalDot}>·</Text>
              <Pressable
                accessibilityRole="link"
                onPress={() => void Linking.openURL(getPublicWebUrl('/legal/terms'))}
              >
                <Text style={styles.legalLinkText}>Điều khoản</Text>
              </Pressable>
              <Text style={styles.legalDot}>·</Text>
              <Pressable
                accessibilityRole="link"
                onPress={() => void Linking.openURL(getPublicWebUrl('/legal/delete-account'))}
              >
                <Text style={styles.legalLinkText}>Xóa tài khoản</Text>
              </Pressable>
            </View>
            <ChiaNeButton
              label="Đã hiểu"
              variant="primary"
              onPress={() => setHelpOpen(false)}
            />
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={logoutOpen}
        title="Đăng xuất khỏi ChiaNè?"
        description="Bạn có thể đăng nhập lại bất kỳ lúc nào bằng số điện thoại để đồng bộ đầy đủ dữ liệu nhóm."
        confirmLabel="Đăng xuất"
        destructive
        loading={loggingOut}
        onConfirm={() => void handleConfirmLogout()}
        onCancel={() => setLogoutOpen(false)}
      />

      <ConfirmDialog
        visible={deleteOpen}
        title="Xóa vĩnh viễn tài khoản?"
        description="Hồ sơ cá nhân, số điện thoại và tài khoản ngân hàng VietQR của bạn sẽ bị xóa vĩnh viễn và không thể khôi phục. Bạn cần tất toán hết số dư trong các nhóm đang hoạt động trước khi xóa."
        confirmLabel="Xóa vĩnh viễn"
        destructive
        loading={deletingAccount}
        onConfirm={() => void handleConfirmDeleteAccount()}
        onCancel={() => setDeleteOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    paddingBottom: 14,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 24,
    lineHeight: 34,
    color: colors.ink,
  },
  gearBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  pressed: {
    opacity: 0.85,
  },
  content: {
    gap: 14,
  },
  profileCard: {
    backgroundColor: colors.forest,
    borderRadius: radii.heroCard,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    ...shadows.hero,
  },
  profileInfoCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  profileName: {
    fontFamily: fonts.bold,
    fontSize: 21,
    lineHeight: 28,
    color: colors.white,
  },
  profilePhone: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.onForestMuted,
  },
  editProfilePill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: colors.forestElevated,
    borderWidth: 1,
    borderColor: 'rgba(208, 244, 119, 0.24)',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  editProfileLink: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.lime,
  },
  bankCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 10,
    ...shadows.card,
  },
  bankTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  bankTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  bankIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bankTitleCol: {
    flex: 1,
    gap: 4,
  },
  bankTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.ink,
  },
  bankStatusPill: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  bankStatusText: {
    fontFamily: fonts.semiBold,
    fontSize: 10,
  },
  bankSavedText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 18,
    color: colors.forest,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bankEmptyText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  settingsCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 2,
    ...shadows.card,
  },
  menuRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink,
  },
  countBadge: {
    backgroundColor: colors.lime,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countBadgeText: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    color: colors.forest,
  },
  divider: {
    height: 1,
    backgroundColor: colors.divider,
  },
  footerWrap: {
    alignItems: 'center',
    gap: 4,
    paddingTop: 2,
  },
  versionText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.muted,
  },
  taglineText: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.muted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 62, 50, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.white,
    borderRadius: radii.heroCard,
    padding: 22,
    gap: 14,
  },
  modalTitle: {
    ...typography.title,
    color: colors.ink,
  },
  helpBody: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
  modalActions: {
    gap: 10,
  },
  deleteAccountBtn: {
    minHeight: sizes.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteAccountText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.coral,
  },
  legalLinksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  legalLinkText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.forest,
    textDecorationLine: 'underline',
  },
  legalDot: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
  },
});
