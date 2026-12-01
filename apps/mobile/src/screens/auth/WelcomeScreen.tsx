import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import IconFoodDark from '../../../assets/figma/icon-food-dark.svg';
import {
  ChiaNeButton,
  FriendshipMark,
  IconQrScan,
  InviteLinkModal,
  ScalePressable,
  ScreenContainer,
} from '../../components';
import type { AuthStackParamList } from '../../navigation/types';
import { colors, fonts, radii, tabularNums, typography } from '../../theme/tokens';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  const [inviteModalVisible, setInviteModalVisible] = useState(false);

  const navigateAfterModal = (target: () => void) => {
    setInviteModalVisible(false);
    if (Platform.OS === 'ios') {
      setTimeout(target, 220);
    } else {
      target();
    }
  };

  return (
    <ScreenContainer
      backgroundColor={colors.forest}
      footer={
        <View style={styles.footerStack}>
          <ChiaNeButton
            label="Bắt đầu thôi"
            variant="secondary"
            onPress={() => navigation.navigate('Login')}
            testID="welcome-start-btn"
          />
          <View style={styles.joinRow}>
            <ScalePressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('ScanJoinQr')}
              scaleTo={0.97}
              style={styles.joinPillPrimary}
            >
              <IconQrScan width={16} height={16} color={colors.lime} />
              <Text style={styles.joinPillPrimaryText}>Quét QR nhóm</Text>
            </ScalePressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setInviteModalVisible(true)}
              style={({ pressed }) => [styles.joinPillGhost, pressed && styles.pressed]}
            >
              <Text style={styles.joinPillGhostText}>Nhập mã mời</Text>
            </Pressable>
          </View>
        </View>
      }
      contentStyle={styles.content}
    >
      <StatusBar style="light" />

      <View style={styles.brandHeader}>
        <View style={styles.brandBadge}>
          <Text style={styles.brandBadgeText}>CHIANÈ · CHIA TIỀN NHÓM</Text>
        </View>
      </View>

      <View style={styles.markSection}>
        <FriendshipMark size={124} />
      </View>

      <Text style={styles.headline}>{'Chia tiền gọn,\ntình bạn vui.'}</Text>

      <Text style={styles.subtitle}>
        {'Bữa ăn chung, chuyến đi xa.\nGhi nhanh 10 giây, tạo mã VietQR sòng phẳng.'}
      </Text>

      <View style={styles.previewCard}>
        <View style={styles.previewIcon}>
          <IconFoodDark width={24} height={24} />
        </View>
        <View style={styles.previewTextCol}>
          <Text style={styles.previewTitle} numberOfLines={1}>
            Bún bò hội bạn
          </Text>
          <Text style={[styles.previewAmount, tabularNums]} numberOfLines={1}>
            240.000 ₫ · 4 người
          </Text>
        </View>
        <View style={styles.previewSplitPill}>
          <Text style={[styles.previewSplitText, tabularNums]}>
            60.000 ₫/người
          </Text>
        </View>
      </View>

      <Text style={styles.taglineNote}>
        Tối ưu công nợ • Minh bạch từng đồng • Quét hóa đơn AI
      </Text>

      <InviteLinkModal
        visible={inviteModalVisible}
        onClose={() => setInviteModalVisible(false)}
        onPressScanQr={() =>
          navigateAfterModal(() => navigation.navigate('ScanJoinQr'))
        }
        onSubmitCode={(inviteCode) =>
          navigateAfterModal(() => navigation.navigate('GuestJoin', { inviteCode }))
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 12,
  },
  brandHeader: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  brandBadge: {
    backgroundColor: colors.forestElevated,
    borderWidth: 1,
    borderColor: 'rgba(208, 244, 119, 0.24)',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  brandBadgeText: {
    fontFamily: fonts.bold,
    fontSize: 11,
    letterSpacing: 0.7,
    color: colors.lime,
  },
  markSection: {
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 28,
  },
  headline: {
    ...typography.heroDisplay,
    color: colors.white,
    marginBottom: 14,
  },
  subtitle: {
    ...typography.bodyLarge,
    color: colors.onForestMuted,
    marginBottom: 28,
  },
  previewCard: {
    minHeight: 84,
    backgroundColor: colors.forestElevated,
    borderRadius: radii.featureCard,
    borderWidth: 1,
    borderColor: 'rgba(208, 244, 119, 0.22)',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  previewTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.white,
  },
  previewAmount: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.onForestMuted,
  },
  previewSplitPill: {
    backgroundColor: colors.lime,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  previewSplitText: {
    fontFamily: fonts.bold,
    fontSize: 11,
    color: colors.forest,
  },
  taglineNote: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 16,
    color: colors.onForestLabel,
    marginTop: 20,
  },
  footerStack: {
    gap: 10,
  },
  joinRow: {
    flexDirection: 'row',
    gap: 10,
  },
  joinPillPrimary: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.button,
    backgroundColor: colors.forestElevated,
    borderWidth: 1,
    borderColor: 'rgba(208, 244, 119, 0.25)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  joinPillPrimaryText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.lime,
  },
  joinPillGhost: {
    minHeight: 44,
    borderRadius: radii.button,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinPillGhostText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.onForestMuted,
  },
  pressed: {
    opacity: 0.75,
  },
});
