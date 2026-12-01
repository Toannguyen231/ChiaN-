import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { parseGroupInvitePayload } from '../services/invitesApi';
import { colors, fonts, radii } from '../theme/tokens';
import { ChiaNeButton } from './ChiaNeButton';
import { ChiaNeInput } from './ChiaNeInput';
import { IconQrScan } from './Icons';
import { BottomSheetModal } from './motion/BottomSheetModal';
import { ScalePressable } from './motion/ScalePressable';

export interface InviteLinkModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmitCode: (inviteCode: string) => void;
  onPressScanQr?: () => void;
}

/** Shared bottom sheet for scanning a group QR code or pasting a group invite link/code. */
export function InviteLinkModal({
  visible,
  onClose,
  onSubmitCode,
  onPressScanQr,
}: InviteLinkModalProps) {
  const [inviteInput, setInviteInput] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setInviteInput('');
      setErrorText(null);
    }
  }, [visible]);

  const handleSubmitWithText = (raw: string) => {
    const parsed = parseGroupInvitePayload(raw);
    if (!parsed.ok) {
      setErrorText(parsed.message);
      return;
    }
    setInviteInput('');
    setErrorText(null);
    onSubmitCode(parsed.inviteCode);
  };

  const handlePasteClipboard = async () => {
    const clip = (await Clipboard.getStringAsync()).trim();
    if (!clip) {
      setErrorText('Bộ nhớ tạm hiện chưa có liên kết hay mã mời nào.');
      return;
    }
    setInviteInput(clip);
    const parsed = parseGroupInvitePayload(clip);
    if (!parsed.ok) {
      setErrorText(parsed.message);
    } else {
      setErrorText(null);
    }
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title="Tham gia nhóm"
      subtitle="Quét mã QR từ bạn bè hoặc dán liên kết / mã mời ChiaNè."
      footer={
        <View style={styles.actions}>
          <ChiaNeButton
            label="Xem lời mời"
            variant="primary"
            onPress={() => handleSubmitWithText(inviteInput)}
          />
          <ChiaNeButton label="Đóng" variant="quiet" onPress={onClose} />
        </View>
      }
    >
      {onPressScanQr ? (
        <ScalePressable
          accessibilityRole="button"
          onPress={onPressScanQr}
          scaleTo={0.98}
          style={styles.qrBanner}
        >
          <View style={styles.qrIconWrap}>
            <IconQrScan width={20} height={20} color={colors.forest} />
          </View>
          <View style={styles.qrTextCol}>
            <Text style={styles.qrTitle}>Quét mã QR từ màn hình bạn bè</Text>
            <Text style={styles.qrSub}>Mở ống kính hoặc chọn ảnh QR trong máy</Text>
          </View>
          <Text style={styles.qrArrow}>›</Text>
        </ScalePressable>
      ) : null}

      <View style={styles.inputHeader}>
        <Text style={styles.inputLabel}>LIÊN KẾT HOẶC MÃ MỜI</Text>
        <Pressable onPress={() => void handlePasteClipboard()} hitSlop={8}>
          <Text style={styles.pasteText}>Dán nhanh</Text>
        </Pressable>
      </View>

      <ChiaNeInput
        value={inviteInput}
        onChangeText={(text) => {
          setInviteInput(text);
          if (errorText) setErrorText(null);
        }}
        placeholder="chiane.app/moi/dalat-26 hoặc dalat-26"
        autoCapitalize="none"
        autoCorrect={false}
        errorText={errorText}
        returnKeyType="done"
        onSubmitEditing={() => handleSubmitWithText(inviteInput)}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: 10,
  },
  qrBanner: {
    backgroundColor: colors.forest,
    borderRadius: radii.card,
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  qrIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrTextCol: {
    flex: 1,
    gap: 2,
  },
  qrTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.white,
  },
  qrSub: {
    fontFamily: fonts.regular,
    fontSize: 11,
    color: colors.onForestMuted,
  },
  qrArrow: {
    fontFamily: fonts.bold,
    fontSize: 20,
    color: colors.lime,
    paddingHorizontal: 4,
  },
  inputHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: -4,
  },
  inputLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    letterSpacing: 0.4,
    color: colors.muted,
  },
  pasteText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.forest,
  },
});
