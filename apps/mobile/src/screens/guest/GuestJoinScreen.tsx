import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { InvitePreviewDto } from '@chiane/shared';
import IconShield from '../../../assets/figma/icon-shield.svg';
import {
  AppHeader,
  ChiaNeButton,
  ChiaNeChip,
  ChiaNeInput,
  GROUP_CATEGORY_META,
  ScreenContainer,
  StateView,
} from '../../components';
import type { AppStackParamList, AuthStackParamList } from '../../navigation/types';
import { ApiClientError } from '../../services/apiClient';
import { groupsApi } from '../../services/groupsApi';
import { invitesApi } from '../../services/invitesApi';
import { useAuthStore } from '../../store/authStore';
import { colors, fonts, radii, shadows } from '../../theme/tokens';

type Props =
  | NativeStackScreenProps<AppStackParamList, 'GuestJoin'>
  | NativeStackScreenProps<AuthStackParamList, 'GuestJoin'>;

export function GuestJoinScreen({ navigation, route }: Props) {
  const { inviteCode } = route.params;
  const authStatus = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const enterGuestSession = useAuthStore((s) => s.enterGuestSession);

  const isAuthenticatedUser =
    authStatus === 'authenticated' || authStatus === 'needs_profile';

  const [claimMemberId, setClaimMemberId] = useState<string>();
  const [preview, setPreview] = useState<InvitePreviewDto | null>(null);
  const guestGroupId = useAuthStore((s) => s.guestSession?.groupId);
  const alreadyGuest = authStatus === 'guest' && !!preview && guestGroupId === preview.groupId;
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ title: string; message: string } | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const loadPreview = useCallback(async () => {
    setPreview(null);
    setLoading(true);
    setLoadError(null);
    try {
      const data = await invitesApi.getInvitePreview(inviteCode);
      setClaimMemberId(undefined);
      setPreview(data);
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError && err.code === 'INVITE_NOT_FOUND'
          ? {
              title: 'Liên kết mời không hợp lệ',
              message: 'Hãy xin người mời tạo mã QR hoặc liên kết mới.',
            }
          : {
              title: 'Chưa tải được thông tin nhóm',
              message: err instanceof ApiClientError ? err.message : 'Vui lòng thử lại.',
            }
      );
    } finally {
      setLoading(false);
    }
  }, [inviteCode]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  useEffect(() => {
    if (alreadyGuest && preview?.inviteCode === inviteCode.trim().toLowerCase()) {
      (
        navigation as NativeStackScreenProps<AppStackParamList, 'GuestJoin'>['navigation']
      ).replace('GroupDetails', { groupId: preview.groupId });
    }
  }, [alreadyGuest, inviteCode, navigation, preview]);

  const handleJoin = async () => {
    if (!preview || preview.inviteCode !== inviteCode.trim().toLowerCase()) return;
    setSubmitError(null);
    setJoining(true);
    try {
      if (isAuthenticatedUser) {
        const res = await groupsApi.joinByInviteCode(preview.inviteCode, claimMemberId);
        (
          navigation as NativeStackScreenProps<AppStackParamList, 'GuestJoin'>['navigation']
        ).replace('GroupDetails', { groupId: res.groupId });
      } else {
        const cleanName = displayName.trim();
        if (!cleanName && !claimMemberId) {
          setSubmitError('Vui lòng nhập tên hiển thị của bạn.');
          setJoining(false);
          return;
        }
        const session = await invitesApi.joinAsGuest(
          preview.inviteCode,
          cleanName || undefined,
          claimMemberId
        );
        await enterGuestSession(session);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'MEMBER_ALREADY_CLAIMED') {
        await loadPreview();
      }
      setSubmitError(
        err instanceof ApiClientError ? err.message : 'Không thể tham gia nhóm lúc này.'
      );
    } finally {
      setJoining(false);
    }
  };

  const categoryMeta = preview
    ? GROUP_CATEGORY_META[preview.category]
    : GROUP_CATEGORY_META.TRAVEL;
  const CategoryIcon = categoryMeta.Icon;

  return (
    <ScreenContainer
      backgroundColor={colors.paper}
      header={
        <AppHeader
          title="Tham gia nhóm"
          onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        />
      }
      footer={
        preview && !loading && !loadError && !preview.isArchived && !alreadyGuest ? (
          <ChiaNeButton
            label={isAuthenticatedUser ? 'Tham gia nhóm ngay' : 'Vào nhóm ngay'}
            variant="primary"
            loading={joining}
            disabled={!isAuthenticatedUser && !claimMemberId && !displayName.trim()}
            onPress={() => void handleJoin()}
          />
        ) : undefined
      }
    >
      {loading || alreadyGuest ? (
        <StateView kind="loading" title="Đang mở lời mời nhóm..." />
      ) : loadError || !preview ? (
        <StateView
          kind="error"
          title={loadError?.title ?? 'Chưa tải được thông tin nhóm'}
          description={loadError?.message}
          actionLabel="Thử lại"
          onAction={() => void loadPreview()}
        />
      ) : (
        <View style={styles.content}>
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={[styles.catBadge, { backgroundColor: categoryMeta.badgeBg }]}>
                <CategoryIcon width={26} height={26} />
              </View>
              <View style={styles.eyebrowPill}>
                <Text style={styles.eyebrowText}>LỜI MỜI NHÓM</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>{preview.name}</Text>
            <Text style={styles.heroSub}>
              {`${preview.inviterName} mời bạn tham gia (${preview.memberCount} thành viên).\nCùng ghi chi tiêu & chốt sổ sòng phẳng.`}
            </Text>
          </View>

          {!preview.isArchived && Boolean(preview.claimableMembers?.length) ? (
            <View style={styles.accountConfirmCard}>
              <Text style={styles.accountConfirmTitle}>Bạn đã có tên trong nhóm này chưa?</Text>
              <View style={styles.chipsWrap}>
                {preview.claimableMembers.map((member) => (
                  <ChiaNeChip
                    key={member.id}
                    label={member.displayName}
                    active={claimMemberId === member.id}
                    onPress={() => setClaimMemberId(member.id)}
                  />
                ))}
                <ChiaNeChip
                  label="Tạo thành viên mới"
                  active={!claimMemberId}
                  onPress={() => setClaimMemberId(undefined)}
                />
              </View>
            </View>
          ) : null}

          {preview.isArchived ? (
            <StateView
              kind="empty"
              title="Nhóm này đã lưu trữ"
              description="Trưởng nhóm đã đóng sổ và lưu trữ nhóm này."
            />
          ) : isAuthenticatedUser ? (
            <View style={styles.accountConfirmCard}>
              <Text style={styles.accountConfirmTitle}>
                {`Tham gia với tài khoản ${user?.displayName?.trim() || user?.maskedPhone || ''}`}
              </Text>
              <Text style={styles.accountConfirmSub}>
                Bạn sẽ có đầy đủ quyền thành viên để ghi khoản chi, xem số dư tối ưu và xác nhận thanh toán.
              </Text>
              {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}
            </View>
          ) : (
            <>
              <View style={styles.guestInputWrap}>
                <Text style={styles.question}>Bạn muốn hội bạn gọi là gì?</Text>
                <ChiaNeInput
                  value={displayName}
                  onChangeText={(t) => {
                    setDisplayName(t);
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder="Tên hiển thị của bạn"
                  maxLength={60}
                  errorText={submitError}
                />
              </View>

              <View style={styles.guestExplain}>
                <Text style={styles.guestExplainTitle}>
                  Chưa có tài khoản? Không sao cả.
                </Text>
                <Text style={styles.guestExplainBody}>
                  Bạn vẫn xem và ghi khoản chi bình thường. Đăng ký SĐT sau nếu muốn lưu lịch sử dài lâu.
                </Text>
              </View>

              <View style={styles.privacyCard}>
                <View style={styles.privacyBadge}>
                  <IconShield width={20} height={20} />
                </View>
                <Text style={styles.privacyText}>
                  Chỉ thành viên trong nhóm mới xem được khoản chi và số dư của nhóm.
                </Text>
              </View>
            </>
          )}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 16,
  },
  heroCard: {
    minHeight: 176,
    backgroundColor: colors.forest,
    borderRadius: radii.heroCard,
    padding: 20,
    justifyContent: 'space-between',
    gap: 10,
    ...shadows.hero,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  catBadge: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrowPill: {
    backgroundColor: colors.forestElevated,
    borderRadius: radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(208, 244, 119, 0.24)',
  },
  eyebrowText: {
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.lime,
  },
  heroTitle: {
    fontFamily: fonts.bold,
    fontSize: 25,
    lineHeight: 33,
    color: colors.white,
    marginTop: 6,
  },
  heroSub: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.onForestMuted,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  guestInputWrap: {
    gap: 8,
  },
  question: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.ink,
  },
  guestExplain: {
    gap: 4,
    paddingHorizontal: 2,
  },
  guestExplainTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.ink,
  },
  guestExplainBody: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
  privacyCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadows.card,
  },
  privacyBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacyText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
  accountConfirmCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 10,
    ...shadows.card,
  },
  accountConfirmTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.ink,
  },
  accountConfirmSub: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.coral,
  },
});
