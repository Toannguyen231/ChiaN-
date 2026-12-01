import React, { useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  formatVnSubscriberInput,
  normalizeVnPhone,
} from '@chiane/shared';
import IconShield from '../../../assets/figma/icon-shield.svg';
import {
  AppHeader,
  ChiaNeButton,
  ChiaNeChip,
  ChiaNeInput,
  IconQrScan,
  InviteLinkModal,
  ScreenContainer,
} from '../../components';
import type { AuthStackParamList } from '../../navigation/types';
import { ApiClientError, getPublicWebUrl } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { colors, fonts, radii, shadows, typography } from '../../theme/tokens';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const requestOtp = useAuthStore((s) => s.requestOtp);
  const [phoneInput, setPhoneInput] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [inviteModalVisible, setInviteModalVisible] = useState(false);

  const normalized = normalizeVnPhone(phoneInput);

  const handleChangePhone = (text: string) => {
    setErrorText(null);
    setPhoneInput(formatVnSubscriberInput(text));
  };

  const navigateAfterModal = (target: () => void) => {
    setInviteModalVisible(false);
    if (Platform.OS === 'ios') {
      setTimeout(target, 220);
    } else {
      target();
    }
  };

  const handleRequestOtp = async () => {
    if (!normalized) {
      setErrorText('Số điện thoại Việt Nam chưa đúng (ví dụ 912 345 678).');
      return;
    }

    setLoading(true);
    setErrorText(null);
    try {
      const response = await requestOtp(normalized);
      navigation.navigate('OtpVerify', { phone: response.phone });
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === 'OTP_COOLDOWN') {
          navigation.navigate('OtpVerify', { phone: normalized });
          return;
        }
        setErrorText(err.message);
      } else {
        setErrorText('Không thể gửi mã xác thực. Vui lòng thử lại.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      backgroundColor={colors.paper}
      header={
        <AppHeader
          title="Đăng nhập"
          onBack={() => navigation.goBack()}
        />
      }
      footer={
        <ChiaNeButton
          label="Nhận mã xác thực"
          variant={normalized ? 'primary' : 'disabled'}
          disabled={!normalized}
          loading={loading}
          onPress={handleRequestOtp}
          testID="login-request-otp-btn"
        />
      }
      contentStyle={styles.content}
    >
      <StatusBar style="dark" />

      <Text style={styles.headline}>{'Hội bạn đang\nchờ bạn đó.'}</Text>

      <Text style={styles.subtitle}>
        {'Nhập số điện thoại để bắt đầu.\nKhông mật khẩu, không phiền phức.'}
      </Text>

      <View style={styles.fieldGroup}>
        <ChiaNeInput
          label="SỐ ĐIỆN THOẠI"
          prefixText="+84"
          placeholder="912 345 678"
          value={phoneInput}
          onChangeText={handleChangePhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          maxLength={14}
          errorText={errorText}
          returnKeyType="done"
          onSubmitEditing={handleRequestOtp}
        />

        <View style={styles.countryChipWrap}>
          <ChiaNeChip label="Việt Nam (+84)" active />
        </View>
      </View>

      <View style={styles.privacyCard}>
        <View style={styles.privacyBadge}>
          <IconShield width={20} height={20} />
        </View>
        <View style={styles.privacyTextCol}>
          <Text style={styles.privacyTitle}>Riêng tư & chỉ dành cho hội bạn</Text>
          <Text style={styles.privacyBody}>
            Số điện thoại chỉ dùng để đồng bộ nhóm của bạn, không hiển thị công khai và không quảng cáo.
          </Text>
        </View>
      </View>

      <Text style={styles.termsText}>
        {'Tiếp tục nghĩa là bạn đồng ý với '}
        <Text
          accessibilityRole="link"
          style={styles.termsLink}
          onPress={() => void Linking.openURL(getPublicWebUrl('/legal/terms'))}
        >
          Điều khoản sử dụng
        </Text>
        {' và '}
        <Text
          accessibilityRole="link"
          style={styles.termsLink}
          onPress={() => void Linking.openURL(getPublicWebUrl('/legal/privacy'))}
        >
          Chính sách riêng tư
        </Text>
        {'.'}
      </Text>

      <View style={styles.joinLinksRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('ScanJoinQr')}
          style={({ pressed }) => [styles.inviteActionBtn, pressed && styles.pressed]}
        >
          <IconQrScan width={16} height={16} color={colors.forest} />
          <Text style={styles.inviteLinkText}>Quét mã QR nhóm</Text>
        </Pressable>

        <View style={styles.dotSep} />

        <Pressable
          accessibilityRole="button"
          onPress={() => setInviteModalVisible(true)}
          style={({ pressed }) => [styles.inviteActionBtn, pressed && styles.pressed]}
        >
          <Text style={styles.inviteLinkText}>Nhập mã mời</Text>
        </Pressable>
      </View>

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
  headline: {
    ...typography.heading,
    color: colors.forest,
    marginBottom: 12,
  },
  subtitle: {
    ...typography.body,
    color: colors.muted,
    marginBottom: 24,
  },
  fieldGroup: {
    marginBottom: 24,
  },
  countryChipWrap: {
    marginTop: 12,
  },
  privacyCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 22,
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
  privacyTextCol: {
    flex: 1,
    gap: 3,
  },
  privacyTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    lineHeight: 19,
    color: colors.ink,
  },
  privacyBody: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  termsText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
  termsLink: {
    fontFamily: fonts.semiBold,
    color: colors.forest,
    textDecorationLine: 'underline',
  },
  joinLinksRow: {
    marginTop: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  inviteActionBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  dotSep: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
  },
  inviteLinkText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.forest,
  },
  pressed: {
    opacity: 0.72,
  },
});
