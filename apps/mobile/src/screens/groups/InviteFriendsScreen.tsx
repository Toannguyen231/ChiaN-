import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { GroupCategory } from '@chiane/shared';
import * as Clipboard from 'expo-clipboard';
import IconCopy from '../../../assets/figma/icon-copy.svg';
import IconLink from '../../../assets/figma/icon-link.svg';
import {
  AppHeader,
  AvatarBadge,
  ChiaNeButton,
  ChiaNeChip,
  GROUP_CATEGORY_META,
  GroupQrSheet,
  IconExpand,
  ScalePressable,
  ScreenContainer,
  showToast,
  StateView,
  VietQrMatrix,
} from '../../components';
import type { AppStackParamList } from '../../navigation/types';
import { ApiClientError } from '../../services/apiClient';
import { groupsApi } from '../../services/groupsApi';
import { useGroupsStore } from '../../store/groupsStore';
import { colors, fonts, radii, shadows } from '../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'InviteFriends'>;

type InviteTone = 'FRIENDLY' | 'TRAVEL' | 'OFFICE';

const INVITE_TONE_OPTIONS: Array<{ key: InviteTone; label: string }> = [
  { key: 'FRIENDLY', label: 'Hội bạn thân' },
  { key: 'TRAVEL', label: 'Chuyến đi' },
  { key: 'OFFICE', label: 'Nhà chung / Team' },
];

function defaultToneForCategory(category?: GroupCategory): InviteTone {
  if (category === 'TRAVEL') return 'TRAVEL';
  if (category === 'HOUSEHOLD') return 'OFFICE';
  return 'FRIENDLY';
}

function buildInviteMessage(
  groupName: string,
  inviteLink: string,
  tone: InviteTone
): string {
  if (tone === 'TRAVEL') {
    return `Cả nhà ơi, mình vừa tạo nhóm "${groupName}" trên ChiaNè để gom chung quỹ đi chơi & quét hóa đơn tự động!\nMở liên kết này để vào nhóm xem chi tiêu & chia tiền (khách vẫn xem được luôn):\n${inviteLink}`;
  }
  if (tone === 'OFFICE') {
    return `Chào mọi người, mình lập nhóm "${groupName}" trên ChiaNè để tổng kết các khoản chi chung minh bạch và theo dõi thanh toán.\nTham gia nhóm qua liên kết này nhé:\n${inviteLink}`;
  }
  return `Mọi người ơi! Mình lập nhóm "${groupName}" trên ChiaNè để chia tiền ăn chơi sòng phẳng, khỏi sợ tính nhầm hay quên nợ.\nBấm vào liên kết này để vào nhóm cùng mình:\n${inviteLink}`;
}

export function InviteFriendsScreen({ navigation, route }: Props) {
  const { groupId, fromCreate } = route.params;
  const cachedGroup = useGroupsStore((s) => s.groupDetailsById[groupId]);
  const fetchGroupDetail = useGroupsStore((s) => s.fetchGroupDetail);
  const setGroupDetail = useGroupsStore((s) => s.setGroupDetail);

  const [group, setGroup] = useState(cachedGroup ?? null);
  const [loading, setLoading] = useState(!cachedGroup);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [copiedZaloNotice, setCopiedZaloNotice] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [fullscreenQrOpen, setFullscreenQrOpen] = useState(false);
  const [inviteTone, setInviteTone] = useState<InviteTone>(() =>
    defaultToneForCategory(cachedGroup?.category)
  );
  const [toneOverridden, setToneOverridden] = useState(false);

  const activeInviteMessage = group
    ? buildInviteMessage(group.name, group.inviteLink, inviteTone)
    : '';

  const handleCopyZaloMessage = async () => {
    if (!activeInviteMessage) return;
    await Clipboard.setStringAsync(activeInviteMessage);
    setCopiedZaloNotice(true);
    showToast('Đã sao chép mẫu tin nhắn mời!');
    setTimeout(() => setCopiedZaloNotice(false), 2500);
  };

  const loadGroup = useCallback(async () => {
    if (!useGroupsStore.getState().groupDetailsById[groupId]) setLoading(true);
    setErrorText(null);
    try {
      const detail = await fetchGroupDetail(groupId);
      setGroup(detail);
      if (!toneOverridden) {
        setInviteTone(defaultToneForCategory(detail.category));
      }
    } catch (err) {
      setErrorText(
        err instanceof ApiClientError
          ? err.message
          : 'Không thể tải thông tin mời nhóm.'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchGroupDetail, groupId, toneOverridden]);

  useFocusEffect(
    useCallback(() => {
      void loadGroup();
    }, [loadGroup])
  );

  const handleCopyLink = async () => {
    if (!group) return;
    await Clipboard.setStringAsync(group.inviteLink);
    setCopiedNotice(true);
    showToast('Đã sao chép liên kết mời!');
    setTimeout(() => setCopiedNotice(false), 2500);
  };

  const handleCopyCode = async () => {
    if (!group) return;
    await Clipboard.setStringAsync(group.inviteCode);
    showToast('Đã sao chép mã mời!');
  };

  const handleRegenerate = async () => {
    if (!group || regenerating) return;
    setRegenerating(true);
    try {
      const res = await groupsApi.regenerateInviteLink(group.id);
      const next = {
        ...group,
        inviteCode: res.inviteCode,
        inviteLink: res.inviteLink,
      };
      setGroup(next);
      setGroupDetail(next);
      showToast('Đã tạo mã QR & liên kết mới!');
    } catch (err) {
      setErrorText(
        err instanceof ApiClientError ? err.message : 'Không thể tạo liên kết mới.'
      );
    } finally {
      setRegenerating(false);
    }
  };

  const handleShare = async () => {
    if (!group) return;
    await Share.share({
      message: activeInviteMessage,
      url: group.inviteLink,
    });
  };

  const meta = group ? GROUP_CATEGORY_META[group.category] : GROUP_CATEGORY_META.TRAVEL;
  const CategoryIcon = meta.Icon;

  return (
    <ScreenContainer
      backgroundColor={colors.paper}
      header={<AppHeader title="Mời bạn vào nhóm" onBack={() => navigation.goBack()} />}
      footer={
        group ? (
          <View style={styles.footerStack}>
            <ChiaNeButton
              label="Chia sẻ qua Zalo / Messenger"
              variant="primary"
              onPress={() => void handleShare()}
            />
            {fromCreate ? (
              <ChiaNeButton
                label="Vào chi tiết nhóm"
                variant="quiet"
                onPress={() => navigation.replace('GroupDetails', { groupId: group.id })}
              />
            ) : null}
          </View>
        ) : undefined
      }
    >
      {loading && !group ? (
        <StateView kind="loading" title="Đang tải mã QR và liên kết mời..." />
      ) : errorText && !group ? (
        <StateView
          kind="error"
          title="Không tải được lời mời"
          description={errorText}
          actionLabel="Thử lại"
          onAction={() => void loadGroup()}
        />
      ) : group ? (
        <View style={styles.content}>
          {/* Boarding-Pass Group QR Invite Ticket */}
          <View style={styles.boardingCard}>
            <View style={styles.boardingTop}>
              <View style={styles.boardingTopHeader}>
                <View style={[styles.categoryBadge, { backgroundColor: meta.badgeBg }]}>
                  <CategoryIcon width={22} height={22} />
                </View>
                <View style={styles.boardingTitleCol}>
                  <Text style={styles.boardingEyebrow}>MÃ QR THAM GIA NHÓM</Text>
                  <Text style={styles.boardingTitle} numberOfLines={1}>
                    {group.name}
                  </Text>
                </View>
              </View>
              <Text style={styles.boardingSubtitle}>
                Bạn bè mở ChiaNè quét mã QR này là vào thẳng nhóm ngay, không cần nhập tay.
              </Text>
            </View>

            <View style={styles.perforationRow}>
              <View style={[styles.notchCircle, styles.notchLeft]} />
              <View style={styles.dashedLine} />
              <View style={[styles.notchCircle, styles.notchRight]} />
            </View>

            <View style={styles.boardingBottom}>
              <View style={styles.qrFrame}>
                <VietQrMatrix payload={group.inviteLink} size={208} fgColor={colors.forest} />
              </View>

              <ScalePressable
                accessibilityRole="button"
                onPress={() => void handleCopyCode()}
                scaleTo={0.97}
                style={styles.inviteCodeBadge}
              >
                <Text style={styles.inviteCodeLabel}>Mã mời:</Text>
                <Text selectable style={styles.inviteCodeText}>
                  {group.inviteCode}
                </Text>
                <IconCopy width={14} height={14} />
              </ScalePressable>

              <View style={styles.qrUtilityRow}>
                <ScalePressable
                  accessibilityRole="button"
                  onPress={() => setFullscreenQrOpen(true)}
                  scaleTo={0.97}
                  style={styles.qrUtilityBtn}
                >
                  <IconExpand width={15} height={15} color={colors.forest} />
                  <Text style={styles.qrUtilityText}>Phóng to tại bàn</Text>
                </ScalePressable>
                <ScalePressable
                  accessibilityRole="button"
                  onPress={() => void handleCopyLink()}
                  scaleTo={0.97}
                  style={styles.qrUtilityBtn}
                >
                  <IconCopy width={15} height={15} />
                  <Text style={styles.qrUtilityText}>
                    {copiedNotice ? 'Đã sao chép!' : 'Chép liên kết'}
                  </Text>
                </ScalePressable>
              </View>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Hoặc gửi liên kết mời</Text>

          <Pressable
            accessibilityRole="button"
            onPress={() => void handleCopyLink()}
            style={({ pressed }) => [styles.linkBox, pressed && styles.pressed]}
          >
            <IconLink width={20} height={20} />
            <Text style={styles.linkText} numberOfLines={1}>
              {group.inviteLink.replace(/^https?:\/\//, '')}
            </Text>
            <IconCopy width={18} height={18} />
          </Pressable>

          <View style={styles.linkActionsRow}>
            <Pressable onPress={() => void handleCopyLink()} hitSlop={8}>
              <Text style={styles.linkActionText}>
                {copiedNotice ? 'Đã sao chép liên kết!' : 'Sao chép liên kết'}
              </Text>
            </Pressable>
            {group.myRole === 'ADMIN' && !group.isArchived ? (
              <Pressable
                onPress={() => void handleRegenerate()}
                disabled={regenerating}
                hitSlop={8}
              >
                <Text style={styles.regenText}>
                  {regenerating ? 'Đang tạo mã...' : 'Đổi mã QR & liên kết mới'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.zaloCard}>
            <View style={styles.zaloHeader}>
              <Text style={styles.zaloTitle}>Mẫu tin nhắn gửi Zalo / Messenger</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void handleCopyZaloMessage()}
                hitSlop={8}
                style={styles.zaloCopyBtn}
              >
                <IconCopy width={14} height={14} />
                <Text style={styles.zaloCopyText}>
                  {copiedZaloNotice ? 'Đã chép!' : 'Sao chép'}
                </Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.zaloToneRow}
            >
              {INVITE_TONE_OPTIONS.map((opt) => (
                <ChiaNeChip
                  key={opt.key}
                  label={opt.label}
                  active={inviteTone === opt.key}
                  onPress={() => {
                    setInviteTone(opt.key);
                    setToneOverridden(true);
                  }}
                />
              ))}
            </ScrollView>
            <Text style={styles.zaloPreviewText}>{activeInviteMessage}</Text>
          </View>

          <Text style={styles.membersHeading}>
            {`THÀNH VIÊN HIỆN TẠI · ${group.memberCount}`}
          </Text>

          <View style={styles.membersCard}>
            {group.members.map((member, index) => (
              <React.Fragment key={member.id}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.memberRow}>
                  <View style={styles.memberLeft}>
                    <AvatarBadge
                      name={member.displayName}
                      size={32}
                      highlight={member.isMe}
                    />
                    <Text style={styles.memberName}>
                      {member.displayName}
                      {member.isMe ? ' (bạn)' : ''}
                    </Text>
                  </View>
                  <Text style={styles.memberRole}>
                    {member.role === 'ADMIN'
                      ? 'Trưởng nhóm'
                      : member.role === 'GUEST'
                        ? 'Khách'
                        : 'Đã tham gia'}
                  </Text>
                </View>
              </React.Fragment>
            ))}
          </View>

          <Text style={styles.caption}>
            Mỗi mã QR hoặc liên kết đều gắn riêng với nhóm này; trưởng nhóm có thể làm mới bất kỳ lúc nào.
          </Text>

          <GroupQrSheet
            visible={fullscreenQrOpen}
            onClose={() => setFullscreenQrOpen(false)}
            groupName={group.name}
            category={group.category}
            memberCount={group.memberCount}
            inviteCode={group.inviteCode}
            inviteLink={group.inviteLink}
          />
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
  },
  boardingCard: {
    backgroundColor: colors.white,
    borderRadius: radii.heroCard,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
    ...shadows.elevated,
  },
  boardingTop: {
    backgroundColor: colors.forest,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
    gap: 10,
  },
  boardingTopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  categoryBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardingTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  boardingEyebrow: {
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.lime,
  },
  boardingTitle: {
    fontFamily: fonts.bold,
    fontSize: 21,
    lineHeight: 28,
    color: colors.white,
  },
  boardingSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.onForestMuted,
  },
  perforationRow: {
    height: 20,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notchCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.paper,
  },
  notchLeft: {
    marginLeft: -10,
  },
  notchRight: {
    marginRight: -10,
  },
  dashedLine: {
    flex: 1,
    height: 1,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line,
    marginHorizontal: 8,
  },
  boardingBottom: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
    alignItems: 'center',
    gap: 12,
  },
  qrFrame: {
    padding: 12,
    borderRadius: 18,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  inviteCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.line,
  },
  inviteCodeLabel: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
  },
  inviteCodeText: {
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.forest,
  },
  qrUtilityRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  qrUtilityBtn: {
    flex: 1,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  qrUtilityText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.forest,
  },
  sectionTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
    marginTop: 4,
  },
  linkBox: {
    height: 56,
    backgroundColor: colors.white,
    borderRadius: radii.row,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadows.card,
  },
  pressed: {
    opacity: 0.85,
  },
  linkText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink,
  },
  linkActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  zaloCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadows.card,
  },
  zaloHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  zaloTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.ink,
    flex: 1,
  },
  zaloToneRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  zaloCopyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  zaloCopyText: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    color: colors.forest,
  },
  zaloPreviewText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
    backgroundColor: colors.paper,
    padding: 12,
    borderRadius: 12,
  },
  linkActionText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.forest,
  },
  regenText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.coral,
  },
  membersHeading: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    letterSpacing: 0.4,
    color: colors.muted,
    marginTop: 6,
  },
  membersCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    paddingVertical: 4,
    ...shadows.card,
  },
  memberRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  memberLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  memberName: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.ink,
  },
  memberRole: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.muted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.divider,
  },
  caption: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.muted,
    marginTop: 2,
  },
  footerStack: {
    gap: 10,
  },
});
