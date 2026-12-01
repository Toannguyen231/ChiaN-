import React from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import type { GroupCategory } from '@chiane/shared';
import IconCopy from '../../assets/figma/icon-copy.svg';
import IconShare from '../../assets/figma/icon-link.svg';
import { colors, fonts, radii, shadows } from '../theme/tokens';
import { ChiaNeButton } from './ChiaNeButton';
import { GROUP_CATEGORY_META } from './GroupCard';
import { BottomSheetModal, ScalePressable, showToast } from './motion';
import { VietQrMatrix } from './VietQrMatrix';

export interface GroupQrSheetProps {
  visible: boolean;
  onClose: () => void;
  groupName: string;
  category: GroupCategory;
  memberCount: number;
  inviteCode: string;
  inviteLink: string;
  onOpenFullInvite?: () => void;
}

/** Boarding-Pass style bottom sheet presenting the group's scannable QR invite pass. */
export function GroupQrSheet({
  visible,
  onClose,
  groupName,
  category,
  memberCount,
  inviteCode,
  inviteLink,
  onOpenFullInvite,
}: GroupQrSheetProps) {
  const meta = GROUP_CATEGORY_META[category] ?? GROUP_CATEGORY_META.OTHER;
  const CategoryIcon = meta.Icon;

  const handleCopyCode = async () => {
    await Clipboard.setStringAsync(inviteCode);
    showToast('Đã sao chép mã mời nhóm!');
  };

  const handleCopyLink = async () => {
    await Clipboard.setStringAsync(inviteLink);
    showToast('Đã sao chép liên kết mời!');
  };

  const handleShare = async () => {
    await Share.share({
      message: `Quét mã QR hoặc mở link để vào nhóm "${groupName}" trên ChiaNè nè:\n${inviteLink}`,
      url: inviteLink,
    });
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      scrollable
      sheetStyle={styles.sheetBg}
      footer={
        <View style={styles.footerActions}>
          <View style={styles.footerSplitRow}>
            <ScalePressable
              accessibilityRole="button"
              onPress={() => void handleCopyLink()}
              scaleTo={0.97}
              style={styles.secondaryActionBtn}
            >
              <IconCopy width={16} height={16} />
              <Text style={styles.secondaryActionText}>Sao chép link</Text>
            </ScalePressable>
            <ScalePressable
              accessibilityRole="button"
              onPress={() => void handleShare()}
              scaleTo={0.97}
              style={styles.primaryActionBtn}
            >
              <IconShare width={16} height={16} />
              <Text style={styles.primaryActionText}>Chia sẻ nhóm</Text>
            </ScalePressable>
          </View>
          {onOpenFullInvite ? (
            <Pressable
              accessibilityRole="button"
              onPress={onOpenFullInvite}
              hitSlop={8}
              style={styles.fullInviteLinkWrap}
            >
              <Text style={styles.fullInviteLink}>
                Tùy chỉnh tin nhắn & đổi mã QR mới ›
              </Text>
            </Pressable>
          ) : null}
          <ChiaNeButton label="Đóng" variant="quiet" onPress={onClose} />
        </View>
      }
    >
      <View style={styles.ticketCard}>
        <View style={styles.ticketTop}>
          <View style={styles.ticketHeaderRow}>
            <View style={[styles.catBadge, { backgroundColor: meta.badgeBg }]}>
              <CategoryIcon width={20} height={20} />
            </View>
            <View style={styles.ticketHeaderCol}>
              <Text style={styles.ticketEyebrow}>CHIANÈ · MÃ QR VÀO NHÓM</Text>
              <Text style={styles.ticketTitle} numberOfLines={1}>
                {groupName}
              </Text>
            </View>
            <View style={styles.memberPill}>
              <Text style={styles.memberPillText}>{`${memberCount} TV`}</Text>
            </View>
          </View>
          <Text style={styles.ticketSub}>
            Đưa mã này cho bạn bè quét trực tiếp từ app ChiaNè hoặc Camera điện thoại.
          </Text>
        </View>

        <View style={styles.perforationRow}>
          <View style={[styles.notchCircle, styles.notchLeft]} />
          <View style={styles.dashedLine} />
          <View style={[styles.notchCircle, styles.notchRight]} />
        </View>

        <View style={styles.ticketBottom}>
          <View style={styles.qrFrame}>
            <VietQrMatrix payload={inviteLink} size={216} fgColor={colors.forest} />
          </View>

          <ScalePressable
            accessibilityRole="button"
            onPress={() => void handleCopyCode()}
            scaleTo={0.97}
            style={styles.codePill}
          >
            <Text style={styles.codePillLabel}>Mã mời:</Text>
            <Text selectable style={styles.codePillValue}>
              {inviteCode}
            </Text>
            <IconCopy width={14} height={14} />
          </ScalePressable>
        </View>
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  sheetBg: {
    backgroundColor: colors.paper,
  },
  ticketCard: {
    backgroundColor: colors.white,
    borderRadius: radii.heroCard,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
    ...shadows.elevated,
  },
  ticketTop: {
    backgroundColor: colors.forest,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
    gap: 10,
  },
  ticketHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  catBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticketHeaderCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  ticketEyebrow: {
    fontFamily: fonts.semiBold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.lime,
  },
  ticketTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.white,
  },
  memberPill: {
    backgroundColor: colors.forestElevated,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  memberPillText: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    color: colors.lime,
  },
  ticketSub: {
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
    position: 'relative',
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
  ticketBottom: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
    alignItems: 'center',
    gap: 14,
  },
  qrFrame: {
    padding: 12,
    borderRadius: radii.card,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.line,
  },
  codePillLabel: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
  },
  codePillValue: {
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.forest,
  },
  footerActions: {
    gap: 10,
  },
  footerSplitRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryActionBtn: {
    flex: 1,
    height: 48,
    borderRadius: radii.button,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryActionText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.forest,
  },
  primaryActionBtn: {
    flex: 1,
    height: 48,
    borderRadius: radii.button,
    backgroundColor: colors.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.forest,
  },
  fullInviteLinkWrap: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  fullInviteLink: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.forest,
  },
});
