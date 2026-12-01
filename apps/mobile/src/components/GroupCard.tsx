import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatVnd, type GroupCategory, type GroupSummaryDto } from '@chiane/shared';
import IconChevron from '../../assets/figma/icon-chevron.svg';
import IconFood from '../../assets/figma/icon-food.svg';
import IconHome from '../../assets/figma/icon-home.svg';
import IconReceipt from '../../assets/figma/icon-receipt.svg';
import IconTrip from '../../assets/figma/icon-trip.svg';
import { colors, fonts, radii, shadows, tabularNums } from '../theme/tokens';
import { ScalePressable } from './motion/ScalePressable';

export const GROUP_CATEGORY_META: Record<
  GroupCategory,
  {
    label: string;
    badgeBg: string;
    Icon: React.FC<{ width?: number; height?: number }>;
  }
> = {
  TRAVEL: { label: 'Chuyến đi', badgeBg: colors.lavender, Icon: IconTrip },
  FOOD: { label: 'Ăn uống', badgeBg: colors.peach, Icon: IconFood },
  HOUSEHOLD: { label: 'Nhà chung', badgeBg: colors.lime, Icon: IconHome },
  OTHER: { label: 'Nhóm khác', badgeBg: colors.surfaceSubtle, Icon: IconReceipt },
};

export interface GroupCardProps {
  group: GroupSummaryDto;
  subtitleMode?: 'counts' | 'category';
  onPress: () => void;
}

export function GroupCard({
  group,
  subtitleMode = 'counts',
  onPress,
}: GroupCardProps) {
  const meta = GROUP_CATEGORY_META[group.category] ?? GROUP_CATEGORY_META.OTHER;
  const { Icon } = meta;

  const subtitle =
    subtitleMode === 'category'
      ? `${meta.label} · ${group.memberCount} thành viên`
      : `${group.memberCount} thành viên · ${group.expenseCount} khoản chi`;

  let balanceText = 'Cân bằng';
  let balanceHint: string | null = null;
  let pillBg: string = colors.surfaceSubtle;
  let balanceColor: string = colors.muted;

  if (group.myBalanceVnd < 0) {
    balanceText = `-${formatVnd(Math.abs(group.myBalanceVnd))}`;
    balanceHint = 'Cần trả';
    pillBg = colors.oweSurface;
    balanceColor = colors.coral;
  } else if (group.myBalanceVnd > 0) {
    balanceText = `+${formatVnd(group.myBalanceVnd)}`;
    balanceHint = 'Được nhận';
    pillBg = colors.positiveSurface;
    balanceColor = colors.positive;
  }

  return (
    <ScalePressable
      accessibilityRole="button"
      onPress={onPress}
      scaleTo={0.98}
      style={styles.card}
    >
      <View style={[styles.badge, { backgroundColor: meta.badgeBg }]}>
        <Icon width={22} height={22} />
      </View>

      <View style={styles.contentCol}>
        <Text style={styles.title} numberOfLines={1}>
          {group.name}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>

      <View style={styles.rightCol}>
        <View style={[styles.balancePill, { backgroundColor: pillBg }]}>
          <Text
            style={[styles.balanceText, tabularNums, { color: balanceColor }]}
            numberOfLines={1}
          >
            {balanceText}
          </Text>
        </View>
        {balanceHint ? (
          <Text style={[styles.balanceHint, { color: balanceColor }]} numberOfLines={1}>
            {balanceHint}
          </Text>
        ) : null}
      </View>

      <IconChevron width={16} height={16} />
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 84,
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadows.card,
  },
  badge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  rightCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    flexShrink: 0,
    gap: 2,
  },
  balancePill: {
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  balanceText: {
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 16,
  },
  balanceHint: {
    fontFamily: fonts.medium,
    fontSize: 10,
    lineHeight: 13,
    paddingRight: 2,
  },
});
