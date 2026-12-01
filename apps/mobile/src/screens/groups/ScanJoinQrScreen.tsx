import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import IconBackLight from '../../../assets/figma/icon-back.svg';
import IconCopy from '../../../assets/figma/icon-copy.svg';
import {
  ChiaNeButton,
  ChiaNeInput,
  IconCamera,
  IconFlash,
  IconImage,
  ScalePressable,
  ScreenContainer,
  showToast,
} from '../../components';
import type { AppStackParamList, AuthStackParamList } from '../../navigation/types';
import { parseGroupInvitePayload } from '../../services/invitesApi';
import { colors, fonts, radii, shadows, sizes } from '../../theme/tokens';
import { getSafeExpoCamera, scanQrFromImageUri } from '../../utils/safeCamera';

type Props =
  | NativeStackScreenProps<AppStackParamList, 'ScanJoinQr'>
  | NativeStackScreenProps<AuthStackParamList, 'ScanJoinQr'>;

type PermissionState = 'checking' | 'granted' | 'denied' | 'unavailable';

export function ScanJoinQrScreen({ navigation }: Props) {
  const expoCamera = getSafeExpoCamera();
  const CameraViewComponent = expoCamera?.CameraView;

  const [permissionState, setPermissionState] = useState<PermissionState>(
    expoCamera && CameraViewComponent ? 'checking' : 'unavailable'
  );
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [cameraMountError, setCameraMountError] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [scanLocked, setScanLocked] = useState(false);
  const [pickingImage, setPickingImage] = useState(false);
  const [scanBannerError, setScanBannerError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  const scanLockRef = useRef(false);
  const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scanLineAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 2100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 2100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
      if (unlockTimerRef.current) {
        clearTimeout(unlockTimerRef.current);
      }
    };
  }, [scanLineAnim]);

  const requestCameraAccess = useCallback(async () => {
    if (!expoCamera?.Camera?.getCameraPermissionsAsync) {
      setPermissionState('unavailable');
      return;
    }
    try {
      const current = await expoCamera.Camera.getCameraPermissionsAsync();
      if (current.granted) {
        setPermissionState('granted');
        setCanAskAgain(true);
        return;
      }
      if (current.canAskAgain === false) {
        setPermissionState('denied');
        setCanAskAgain(false);
        return;
      }
      const requested = await expoCamera.Camera.requestCameraPermissionsAsync();
      setPermissionState(requested.granted ? 'granted' : 'denied');
      setCanAskAgain(requested.canAskAgain ?? true);
    } catch {
      setPermissionState('unavailable');
    }
  }, [expoCamera]);

  useEffect(() => {
    if (expoCamera && CameraViewComponent) {
      void requestCameraAccess();
    }
  }, [CameraViewComponent, expoCamera, requestCameraAccess]);

  const navigateToInvite = useCallback(
    (inviteCode: string) => {
      showToast('Đã nhận diện mã QR nhóm!');
      (
        navigation as NativeStackScreenProps<AppStackParamList, 'ScanJoinQr'>['navigation']
      ).replace('GuestJoin', { inviteCode });
    },
    [navigation]
  );

  const handleResolvedPayload = useCallback(
    (rawData: string, source: 'CAMERA' | 'GALLERY' | 'CLIPBOARD' | 'MANUAL') => {
      const parsed = parseGroupInvitePayload(rawData);
      if (parsed.ok) {
        scanLockRef.current = true;
        setScanLocked(true);
        setScanBannerError(null);
        setManualError(null);
        navigateToInvite(parsed.inviteCode);
        return;
      }

      if (source === 'MANUAL') {
        setManualError(parsed.message);
        return;
      }

      setScanBannerError(parsed.message);
      if (source === 'CAMERA') {
        scanLockRef.current = true;
        setScanLocked(true);
        if (unlockTimerRef.current) {
          clearTimeout(unlockTimerRef.current);
        }
        unlockTimerRef.current = setTimeout(() => {
          scanLockRef.current = false;
          setScanLocked(false);
        }, 1800);
      }
    },
    [navigateToInvite]
  );

  const handleBarcodeScanned = useCallback(
    (result: { data?: string }) => {
      if (scanLockRef.current || !result?.data) {
        return;
      }
      scanLockRef.current = true;
      setScanLocked(true);
      handleResolvedPayload(result.data, 'CAMERA');
    },
    [handleResolvedPayload]
  );

  const handlePickQrImage = async () => {
    if (pickingImage) return;
    setPickingImage(true);
    Keyboard.dismiss();
    setScanBannerError(null);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
      });
      if (picked.canceled || !picked.assets?.[0]?.uri) {
        return;
      }
      const decoded = await scanQrFromImageUri(picked.assets[0].uri);
      if (!decoded) {
        setScanBannerError(
          'Chưa đọc được mã QR từ ảnh này. Hãy chọn ảnh rõ nét hơn hoặc dán mã mời bên dưới.'
        );
        return;
      }
      handleResolvedPayload(decoded, 'GALLERY');
    } catch {
      setScanBannerError('Không thể mở thư viện ảnh trên thiết bị này.');
    } finally {
      setPickingImage(false);
    }
  };

  const handlePasteClipboard = async () => {
    Keyboard.dismiss();
    setScanBannerError(null);
    setManualError(null);
    const clip = (await Clipboard.getStringAsync()).trim();
    if (!clip) {
      setScanBannerError('Bộ nhớ tạm hiện chưa có liên kết hay mã mời nào.');
      return;
    }
    setManualInput(clip);
    handleResolvedPayload(clip, 'CLIPBOARD');
  };

  const scanLineTranslateY = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [20, 232],
  });

  const liveCameraActive =
    permissionState === 'granted' && Boolean(CameraViewComponent) && !cameraMountError;

  return (
    <ScreenContainer
      backgroundColor={colors.forest}
      edges={['top', 'bottom']}
      contentStyle={styles.scrollContent}
      header={
        <View style={styles.darkHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            onPress={() => navigation.goBack()}
            hitSlop={8}
            style={({ pressed }) => [styles.headerIconBtn, pressed && styles.pressed]}
          >
            <IconBackLight width={22} height={22} />
          </Pressable>

          <Text style={styles.headerTitle} numberOfLines={1}>
            Quét mã QR nhóm
          </Text>

          {liveCameraActive && Platform.OS !== 'web' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={torchOn ? 'Tắt đèn flash' : 'Bật đèn flash'}
              onPress={() => setTorchOn((prev) => !prev)}
              hitSlop={8}
              style={({ pressed }) => [
                styles.headerIconBtn,
                torchOn && styles.headerIconBtnActive,
                pressed && styles.pressed,
              ]}
            >
              <IconFlash
                width={20}
                height={20}
                color={torchOn ? colors.forest : colors.lime}
              />
            </Pressable>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>
      }
    >
      <StatusBar style="light" />

      <View style={styles.scannerStage}>
        <Text style={styles.stageCaption}>
          Hướng khung vuông vào mã QR từ điện thoại của trưởng nhóm hoặc bạn bè.
        </Text>

        <View style={styles.viewfinderShell}>
          {liveCameraActive && CameraViewComponent ? (
            <CameraViewComponent
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchOn}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={scanLocked ? undefined : handleBarcodeScanned}
              onMountError={() => setCameraMountError(true)}
            />
          ) : (
            <View style={styles.fallbackFrame}>
              <View style={styles.fallbackIconCircle}>
                <IconCamera width={26} height={26} color={colors.lime} />
              </View>
              <Text style={styles.fallbackTitle}>
                {permissionState === 'checking'
                  ? 'Đang mở ống kính...'
                  : permissionState === 'denied'
                    ? 'Cần quyền truy cập Máy ảnh'
                    : 'Camera trực tiếp chưa khả dụng'}
              </Text>
              <Text style={styles.fallbackSub}>
                {permissionState === 'denied'
                  ? 'Cho phép ChiaNè dùng máy ảnh để quét mã QR mời nhóm chỉ trong 1 giây.'
                  : 'Bạn vẫn có thể chọn ảnh mã QR có sẵn trong máy hoặc dán liên kết bên dưới.'}
              </Text>
              {permissionState === 'denied' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    canAskAgain
                      ? void requestCameraAccess()
                      : void Linking.openSettings()
                  }
                  style={({ pressed }) => [styles.permBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.permBtnText}>
                    {canAskAgain ? 'Bật quyền Máy ảnh' : 'Mở Cài đặt thiết bị'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )}

          {/* Crisp Lime Corner Reticle & Animated Laser */}
          <View pointerEvents="none" style={styles.reticleOverlay}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
            {liveCameraActive ? (
              <Animated.View
                style={[
                  styles.scanLine,
                  { transform: [{ translateY: scanLineTranslateY }] },
                ]}
              />
            ) : null}
          </View>
        </View>

        {scanBannerError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{scanBannerError}</Text>
          </View>
        ) : null}

        <View style={styles.utilityPillsRow}>
          <ScalePressable
            accessibilityRole="button"
            disabled={pickingImage}
            onPress={() => void handlePickQrImage()}
            scaleTo={0.96}
            style={styles.utilityPill}
          >
            <IconImage width={17} height={17} color={colors.lime} />
            <Text style={styles.utilityPillText} numberOfLines={1}>
              {pickingImage ? 'Đang đọc ảnh...' : 'Chọn ảnh QR từ máy'}
            </Text>
          </ScalePressable>

          <ScalePressable
            accessibilityRole="button"
            onPress={() => void handlePasteClipboard()}
            scaleTo={0.96}
            style={styles.utilityPill}
          >
            <IconCopy width={16} height={16} />
            <Text style={styles.utilityPillText} numberOfLines={1}>
              Dán mã nhanh
            </Text>
          </ScalePressable>
        </View>
      </View>

      {/* Bottom Warm Paper Manual Entry Surface */}
      <View style={styles.manualSheet}>
        <Text style={styles.manualHeading}>Hoặc nhập mã mời thủ công</Text>
        <Text style={styles.manualSub}>
          Dán liên kết mời (ví dụ chiane.app/moi/dalat-26) hoặc nhập mã mời để xem trước thông tin nhóm.
        </Text>

        <ChiaNeInput
          value={manualInput}
          onChangeText={(text) => {
            setManualInput(text);
            if (manualError) setManualError(null);
            if (scanBannerError) setScanBannerError(null);
          }}
          placeholder="Nhập mã mời hoặc chiane.app/moi/..."
          autoCapitalize="none"
          autoCorrect={false}
          errorText={manualError}
          returnKeyType="go"
          onSubmitEditing={() => handleResolvedPayload(manualInput, 'MANUAL')}
        />

        <ChiaNeButton
          label="Xem lời mời tham gia"
          variant={manualInput.trim() ? 'primary' : 'disabled'}
          disabled={!manualInput.trim()}
          onPress={() => handleResolvedPayload(manualInput, 'MANUAL')}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 0,
    paddingBottom: 0,
  },
  darkHeader: {
    height: 60,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.forest,
  },
  headerIconBtn: {
    width: sizes.minTouchTarget,
    height: sizes.minTouchTarget,
    borderRadius: 16,
    backgroundColor: colors.forestElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconBtnActive: {
    backgroundColor: colors.lime,
  },
  headerSpacer: {
    width: sizes.minTouchTarget,
    height: sizes.minTouchTarget,
  },
  headerTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 18,
    color: colors.white,
  },
  pressed: {
    opacity: 0.78,
  },
  scannerStage: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 24,
    alignItems: 'center',
    gap: 16,
  },
  stageCaption: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.onForestMuted,
    textAlign: 'center',
    maxWidth: 300,
  },
  viewfinderShell: {
    width: 260,
    height: 260,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#0E2920',
    borderWidth: 1,
    borderColor: 'rgba(208, 244, 119, 0.28)',
    position: 'relative',
    ...shadows.hero,
  },
  fallbackFrame: {
    flex: 1,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fallbackIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: colors.forestElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  fallbackTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.white,
    textAlign: 'center',
  },
  fallbackSub: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.onForestMuted,
    textAlign: 'center',
  },
  permBtn: {
    marginTop: 6,
    backgroundColor: colors.lime,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  permBtnText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.forest,
  },
  reticleOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: colors.lime,
  },
  cornerTL: {
    top: 14,
    left: 14,
    borderTopWidth: 3.5,
    borderLeftWidth: 3.5,
    borderTopLeftRadius: 12,
  },
  cornerTR: {
    top: 14,
    right: 14,
    borderTopWidth: 3.5,
    borderRightWidth: 3.5,
    borderTopRightRadius: 12,
  },
  cornerBL: {
    bottom: 14,
    left: 14,
    borderBottomWidth: 3.5,
    borderLeftWidth: 3.5,
    borderBottomLeftRadius: 12,
  },
  cornerBR: {
    bottom: 14,
    right: 14,
    borderBottomWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomRightRadius: 12,
  },
  scanLine: {
    position: 'absolute',
    left: 24,
    right: 24,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: colors.lime,
    opacity: 0.9,
  },
  errorBanner: {
    width: '100%',
    backgroundColor: colors.oweSurface,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorBannerText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.coral,
    textAlign: 'center',
  },
  utilityPillsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  utilityPill: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.forestElevated,
    borderWidth: 1,
    borderColor: 'rgba(208, 244, 119, 0.24)',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  utilityPillText: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    color: colors.white,
    flexShrink: 1,
  },
  manualSheet: {
    flex: 1,
    backgroundColor: colors.paper,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 24,
    gap: 12,
  },
  manualHeading: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.ink,
  },
  manualSub: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
    marginTop: -4,
  },
});
