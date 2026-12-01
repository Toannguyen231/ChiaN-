import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  useFocusEffect,
  useNavigation,
  type CompositeNavigationProp,
} from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import IconPlusLight from '../../../assets/figma/icon-plus-light.svg';
import IconSearch from '../../../assets/figma/icon-search.svg';
import {
  AnimatedSegmentedControl,
  CardListSkeleton,
  FadeSlideIn,
  GroupCard,
  IconQrCode,
  IconQrScan,
  InviteLinkModal,
  ScalePressable,
  ScreenContainer,
  StateView,
} from '../../components';
import type { AppStackParamList, MainTabParamList } from '../../navigation/types';
import { ApiClientError } from '../../services/apiClient';
import { extractInviteCode } from '../../services/invitesApi';
import { useGroupsStore } from '../../store/groupsStore';
import { colors, fonts, radii, shadows } from '../../theme/tokens';

export { extractInviteCode };

type GroupsNav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'GroupsTab'>,
  NativeStackNavigationProp<AppStackParamList>
>;

type GroupsTabMode = 'ACTIVE' | 'ARCHIVED';

export function GroupsScreen() {
  const navigation = useNavigation<GroupsNav>();
  const activeGroups = useGroupsStore((s) => s.activeGroups);
  const archivedGroups = useGroupsStore((s) => s.archivedGroups);
  const fetchGroups = useGroupsStore((s) => s.fetchGroups);

  const [showArchived, setShowArchived] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [groups, setGroups] = useState(activeGroups);
  const [loading, setLoading] = useState(activeGroups.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const [joinModalVisible, setJoinModalVisible] = useState(false);

  const navigateAfterModal = (target: () => void) => {
    setJoinModalVisible(false);
    if (Platform.OS === 'ios') {
      setTimeout(target, 220);
    } else {
      target();
    }
  };

  const loadGroups = useCallback(
    async (archivedFlag: boolean, search: string, isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else if (
        (!archivedFlag && activeGroups.length === 0) ||
        (archivedFlag && archivedGroups.length === 0)
      ) {
        setLoading(true);
      }
      setErrorText(null);
      try {
        const fetched = await fetchGroups(archivedFlag, search);
        setGroups(fetched);
      } catch (err) {
        setErrorText(
          err instanceof ApiClientError
            ? err.message
            : 'Không thể tải danh sách nhóm.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeGroups.length, archivedGroups.length, fetchGroups]
  );

  useFocusEffect(
    useCallback(() => {
      void loadGroups(showArchived, searchQuery, false);
    }, [loadGroups, showArchived, searchQuery])
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadGroups(showArchived, searchQuery, false);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, showArchived, loadGroups]);

  const handleSwitchArchived = (archivedFlag: boolean) => {
    setShowArchived(archivedFlag);
    if (!searchQuery.trim()) {
      setGroups(archivedFlag ? archivedGroups : activeGroups);
    }
  };

  return (
    <ScreenContainer
      backgroundColor={colors.paper}
      edges={['top']}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadGroups(showArchived, searchQuery, true)}
          tintColor={colors.forest}
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>Nhóm của bạn</Text>
        <View style={styles.headerActions}>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Quét mã QR tham gia nhóm"
            onPress={() => navigation.navigate('ScanJoinQr')}
            scaleTo={0.94}
            style={styles.scanHeaderBtn}
          >
            <IconQrScan width={20} height={20} color={colors.forest} />
          </ScalePressable>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Tạo nhóm mới"
            onPress={() => navigation.navigate('CreateGroup')}
            scaleTo={0.94}
            style={styles.createHeaderBtn}
          >
            <IconPlusLight width={20} height={20} />
          </ScalePressable>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <IconSearch width={19} height={19} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Tìm tên nhóm..."
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
          returnKeyType="search"
        />
      </View>

      <View style={styles.filterWrap}>
        <AnimatedSegmentedControl<GroupsTabMode>
          options={[
            { key: 'ACTIVE', label: 'Đang hoạt động' },
            { key: 'ARCHIVED', label: 'Đã lưu trữ' },
          ]}
          value={showArchived ? 'ARCHIVED' : 'ACTIVE'}
          onChange={(next) => handleSwitchArchived(next === 'ARCHIVED')}
        />
      </View>

      {loading ? (
        <View style={styles.stateWrap}>
          <CardListSkeleton count={3} cardHeight={88} />
        </View>
      ) : errorText ? (
        <View style={styles.stateWrap}>
          <StateView
            kind="error"
            title="Không tải được nhóm"
            description={errorText}
            actionLabel="Thử lại"
            onAction={() => void loadGroups(showArchived, searchQuery, false)}
          />
        </View>
      ) : groups.length === 0 ? (
        <View style={styles.stateWrap}>
          <StateView
            kind="empty"
            title={
              searchQuery.trim()
                ? 'Không tìm thấy nhóm phù hợp'
                : showArchived
                  ? 'Chưa có nhóm đã lưu trữ'
                  : 'Bạn chưa tham gia nhóm nào'
            }
            description={
              showArchived
                ? 'Các nhóm đã chốt sổ và lưu trữ sẽ hiển thị tại đây.'
                : 'Tạo nhóm mới, quét mã QR hoặc dán liên kết mời từ bạn bè.'
            }
            actionLabel={!showArchived && !searchQuery.trim() ? 'Tạo nhóm mới' : undefined}
            onAction={
              !showArchived && !searchQuery.trim()
                ? () => navigation.navigate('CreateGroup')
                : undefined
            }
          />
        </View>
      ) : (
        <View style={styles.list}>
          {groups.map((group, idx) => (
            <FadeSlideIn key={group.id} index={idx}>
              <GroupCard
                group={group}
                subtitleMode="category"
                onPress={() =>
                  navigation.navigate('GroupDetails', { groupId: group.id })
                }
              />
            </FadeSlideIn>
          ))}
        </View>
      )}

      <View style={styles.inviteCard}>
        <View style={styles.inviteTopRow}>
          <View style={styles.inviteIconWrap}>
            <IconQrCode width={22} height={22} color={colors.forest} />
          </View>
          <View style={styles.inviteTextCol}>
            <Text style={styles.inviteTitle}>Tham gia nhóm của bạn bè</Text>
            <Text style={styles.inviteSub}>
              Quét mã QR trực tiếp hoặc dán mã mời để vào nhóm ngay.
            </Text>
          </View>
        </View>
        <View style={styles.inviteActionsRow}>
          <ScalePressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('ScanJoinQr')}
            scaleTo={0.97}
            style={styles.inviteScanBtn}
          >
            <IconQrScan width={16} height={16} color={colors.lime} />
            <Text style={styles.inviteScanBtnText}>Quét mã QR</Text>
          </ScalePressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setJoinModalVisible(true)}
            style={({ pressed }) => [styles.inviteManualBtn, pressed && styles.pressed]}
          >
            <Text style={styles.inviteManualBtnText}>Nhập mã mời</Text>
          </Pressable>
        </View>
      </View>

      <InviteLinkModal
        visible={joinModalVisible}
        onClose={() => setJoinModalVisible(false)}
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  scanHeaderBtn: {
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
  createHeaderBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  pressed: {
    opacity: 0.78,
  },
  searchWrap: {
    height: 50,
    backgroundColor: colors.white,
    borderRadius: radii.input,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.ink,
    height: '100%',
  },
  filterWrap: {
    marginTop: 14,
    marginBottom: 16,
  },
  stateWrap: {
    marginBottom: 20,
  },
  list: {
    gap: 10,
    marginBottom: 18,
  },
  inviteCard: {
    backgroundColor: colors.white,
    borderRadius: radii.featureCard,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 14,
    marginTop: 4,
    ...shadows.card,
  },
  inviteTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inviteIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteTextCol: {
    flex: 1,
    gap: 2,
  },
  inviteTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
  },
  inviteSub: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  inviteActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inviteScanBtn: {
    flex: 1,
    height: 44,
    borderRadius: radii.button,
    backgroundColor: colors.forest,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  inviteScanBtnText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.lime,
  },
  inviteManualBtn: {
    height: 44,
    borderRadius: radii.button,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  inviteManualBtnText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.forest,
  },
});
