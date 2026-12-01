import React, { useEffect, useState } from 'react';
import {
  NavigationContainer,
  useNavigationContainerRef,
  type LinkingOptions,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  ActivityIndicator,
  AppState,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BankAccountScreen } from '../screens/account/BankAccountScreen';
import { NotificationPreferencesScreen } from '../screens/account/NotificationPreferencesScreen';
import { PhoneChangeScreen } from '../screens/account/PhoneChangeScreen';
import { FriendlyReminderScreen } from '../screens/activity/FriendlyReminderScreen';
import { PaymentCompletedScreen } from '../screens/activity/PaymentCompletedScreen';
import { DisplayNameSetupScreen } from '../screens/auth/DisplayNameSetupScreen';
import { ConfirmPaymentReceivedScreen } from '../screens/debt/ConfirmPaymentReceivedScreen';
import { GroupBalancesScreen } from '../screens/debt/GroupBalancesScreen';
import { PaymentHistoryScreen } from '../screens/debt/PaymentHistoryScreen';
import { PaymentScreen } from '../screens/debt/PaymentScreen';
import { WaitingConfirmationScreen } from '../screens/debt/WaitingConfirmationScreen';
import { AddExpenseScreen } from '../screens/expenses/AddExpenseScreen';
import { ExpenseDetailsScreen } from '../screens/expenses/ExpenseDetailsScreen';
import { SplitMethodScreen } from '../screens/expenses/SplitMethodScreen';
import { CreateGroupScreen } from '../screens/groups/CreateGroupScreen';
import { GroupDetailsScreen } from '../screens/groups/GroupDetailsScreen';
import { GroupSettingsScreen } from '../screens/groups/GroupSettingsScreen';
import { InviteFriendsScreen } from '../screens/groups/InviteFriendsScreen';
import { MemberDetailsScreen } from '../screens/groups/MemberDetailsScreen';
import { ScanJoinQrScreen } from '../screens/groups/ScanJoinQrScreen';
import { GuestJoinScreen } from '../screens/guest/GuestJoinScreen';
import { OfflineSavedScreen } from '../screens/offline/OfflineSavedScreen';
import {
  subscribeServerWakeState,
  warmUpApiServer,
} from '../services/apiClient';
import {
  configureForegroundNotifications,
  subscribeNotificationNavigation,
  syncDevicePushToken,
} from '../services/pushNotifications';
import { useAuthStore } from '../store/authStore';
import { useOfflineQueueStore } from '../store/offlineQueueStore';
import { colors, fonts, radii, shadows } from '../theme/tokens';
import { AuthNavigator } from './AuthNavigator';
import { MainTabNavigator } from './MainTabNavigator';
import type { AppStackParamList } from './types';

const AppStack = createNativeStackNavigator<AppStackParamList>();

const linking: LinkingOptions<AppStackParamList> = {
  prefixes: [
    'chiane://',
    'https://chiane.app',
    ...(process.env.EXPO_PUBLIC_API_URL
      ? [process.env.EXPO_PUBLIC_API_URL.trim().replace(/\/+$/, '')]
      : []),
  ],
  config: {
    screens: {
      MainTabs: {
        path: '',
        screens: {
          DashboardTab: 'home',
          GroupsTab: 'groups',
          ActivityTab: 'activity',
          AccountTab: 'account',
        },
      },
      GuestJoin: 'moi/:inviteCode',
    },
  },
};

export function RootNavigator() {
  const status = useAuthStore((s) => s.status);
  const guestSession = useAuthStore((s) => s.guestSession);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const navigationRef = useNavigationContainerRef<AppStackParamList>();
  const [wakingServer, setWakingServer] = useState(false);

  useEffect(() => {
    configureForegroundNotifications();
    void warmUpApiServer();
    void bootstrap();
    void useOfflineQueueStore.getState().hydrate();
  }, [bootstrap]);

  useEffect(() => {
    return subscribeServerWakeState(setWakingServer);
  }, []);

  useEffect(() => {
    if (status === 'authenticated') {
      void syncDevicePushToken({ promptPermission: true });
    }
  }, [status]);

  useEffect(() => {
    return subscribeNotificationNavigation((payload) => {
      if (!navigationRef.isReady() || status !== 'authenticated') {
        return;
      }
      if (payload.screen === 'ConfirmPaymentReceived' && payload.settlementId) {
        navigationRef.navigate('ConfirmPaymentReceived', {
          settlementId: payload.settlementId,
        });
        return;
      }
      if (payload.expenseId) {
        navigationRef.navigate('ExpenseDetails', {
          expenseId: payload.expenseId,
        });
        return;
      }
      if (payload.groupId) {
        navigationRef.navigate('GroupDetails', { groupId: payload.groupId });
      }
    });
  }, [navigationRef, status]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        return;
      }
      void warmUpApiServer();
      const authStatus = useAuthStore.getState().status;
      if (
        (authStatus === 'authenticated' || authStatus === 'guest') &&
        useOfflineQueueStore.getState().items.length > 0
      ) {
        void useOfflineQueueStore.getState().syncAll().catch(() => {});
      }
    });
    return () => {
      subscription.remove();
    };
  }, []);

  if (status === 'bootstrapping') {
    return (
      <View style={styles.splash}>
        <Text style={styles.brand}>ChiaNè</Text>
        <ActivityIndicator size="small" color={colors.lime} />
        {wakingServer ? (
          <Text style={styles.wakeSplashText}>
            Đang đánh thức máy chủ (~20 giây lần đầu)...
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <NavigationContainer ref={navigationRef} linking={linking}>
        {status === 'unauthenticated' ? (
          <AuthNavigator />
        ) : status === 'guest' && guestSession ? (
          <AppStack.Navigator
            key={guestSession.memberId}
            screenOptions={{ headerShown: false }}
            initialRouteName="GroupDetails"
          >
            <AppStack.Screen
              name="GroupDetails"
              component={GroupDetailsScreen}
              initialParams={{ groupId: guestSession.groupId }}
            />
            <AppStack.Screen name="MemberDetails" component={MemberDetailsScreen} />
            <AppStack.Screen name="AddExpense" component={AddExpenseScreen} />
            <AppStack.Screen name="SplitMethod" component={SplitMethodScreen} />
            <AppStack.Screen name="ExpenseDetails" component={ExpenseDetailsScreen} />
            <AppStack.Screen name="GroupBalances" component={GroupBalancesScreen} />
            <AppStack.Screen name="Payment" component={PaymentScreen} />
            <AppStack.Screen name="BankTransferQr" component={PaymentScreen} />
            <AppStack.Screen name="WaitingConfirmation" component={WaitingConfirmationScreen} />
            <AppStack.Screen name="ConfirmPaymentReceived" component={ConfirmPaymentReceivedScreen} />
            <AppStack.Screen name="PaymentHistory" component={PaymentHistoryScreen} />
            <AppStack.Screen name="PaymentCompleted" component={PaymentCompletedScreen} />
            <AppStack.Screen name="OfflineSaved" component={OfflineSavedScreen} />
            <AppStack.Screen
              name="GuestJoin"
              getId={({ params }) => params.inviteCode}
              component={GuestJoinScreen}
            />
            <AppStack.Screen name="ScanJoinQr" component={ScanJoinQrScreen} />
          </AppStack.Navigator>
        ) : (
          <AppStack.Navigator
            UNSTABLE_routeNamesChangeBehavior="lastUnhandled"
            screenOptions={{ headerShown: false }}
          >
            {status === 'needs_profile' ? (
              <AppStack.Screen
                name="DisplayNameSetup"
                component={DisplayNameSetupScreen}
              />
            ) : (
              <>
                <AppStack.Screen name="MainTabs" component={MainTabNavigator} />
                <AppStack.Screen name="CreateGroup" component={CreateGroupScreen} />
                <AppStack.Screen name="GroupDetails" component={GroupDetailsScreen} />
                <AppStack.Screen name="GroupSettings" component={GroupSettingsScreen} />
                <AppStack.Screen name="MemberDetails" component={MemberDetailsScreen} />
                <AppStack.Screen name="InviteFriends" component={InviteFriendsScreen} />
                <AppStack.Screen name="AddExpense" component={AddExpenseScreen} />
                <AppStack.Screen name="SplitMethod" component={SplitMethodScreen} />
                <AppStack.Screen name="ExpenseDetails" component={ExpenseDetailsScreen} />
                <AppStack.Screen name="GroupBalances" component={GroupBalancesScreen} />
                <AppStack.Screen name="Payment" component={PaymentScreen} />
                <AppStack.Screen name="BankTransferQr" component={PaymentScreen} />
                <AppStack.Screen name="WaitingConfirmation" component={WaitingConfirmationScreen} />
                <AppStack.Screen name="ConfirmPaymentReceived" component={ConfirmPaymentReceivedScreen} />
                <AppStack.Screen name="PaymentHistory" component={PaymentHistoryScreen} />
                <AppStack.Screen name="FriendlyReminder" component={FriendlyReminderScreen} />
                <AppStack.Screen name="PaymentCompleted" component={PaymentCompletedScreen} />
                <AppStack.Screen name="BankAccount" component={BankAccountScreen} />
                <AppStack.Screen name="NotificationPreferences" component={NotificationPreferencesScreen} />
                <AppStack.Screen name="PhoneChange" component={PhoneChangeScreen} />
                <AppStack.Screen
                  name="GuestJoin"
                  getId={({ params }) => params.inviteCode}
                  component={GuestJoinScreen}
                />
                <AppStack.Screen name="ScanJoinQr" component={ScanJoinQrScreen} />
                <AppStack.Screen name="OfflineSaved" component={OfflineSavedScreen} />
              </>
            )}
          </AppStack.Navigator>
        )}
      </NavigationContainer>

      {wakingServer ? (
        <View pointerEvents="none" style={styles.wakePillOverlay}>
          <View style={styles.wakePill}>
            <ActivityIndicator size="small" color={colors.lime} />
            <Text style={styles.wakePillText}>Đang đánh thức máy chủ ChiaNè...</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  splash: {
    flex: 1,
    backgroundColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 24,
  },
  brand: {
    fontFamily: fonts.extraBold,
    fontSize: 32,
    color: colors.lime,
  },
  wakeSplashText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.onForestMuted,
    textAlign: 'center',
  },
  wakePillOverlay: {
    position: 'absolute',
    top: 48,
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  wakePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.forest,
    borderWidth: 1,
    borderColor: 'rgba(208, 244, 119, 0.35)',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...shadows.elevated,
  },
  wakePillText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.lime,
  },
});
