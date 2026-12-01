import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import {
  buildVietQrPayload,
  formatVnd,
  type BankAccountPreviewDto,
  type GroupBalancesDto,
  type SettlementMethod,
} from '@chiane/shared';
import IconCopy from '../../../assets/figma/icon-copy.svg';
import IconReceipt from '../../../assets/figma/icon-receipt.svg';
import IconShield from '../../../assets/figma/icon-shield.svg';
import {
  AnimatedSegmentedControl,
  AppHeader,
  ChiaNeButton,
  InfoCard,
  ScalePressable,
  ScreenContainer,
  showToast,
  StateView,
  VietQrMatrix,
} from '../../components';
import type { AppStackParamList } from '../../navigation/types';
import { ApiClientError } from '../../services/apiClient';
import { settlementsApi } from '../../services/settlementsApi';
import { colors, fonts, radii, shadows, tabularNums } from '../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'Payment' | 'BankTransferQr'>;

function buildCleanMemo(fromName: string, groupName: string): string {
  const ascii = `${fromName} tra tien ${groupName}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
  return ascii || 'ChiaNe thanh toan';
}

export function PaymentScreen({ navigation, route }: Props) {
  const { groupId, toMemberId, amountVnd } = route.params;

  const [balances, setBalances] = useState<GroupBalancesDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [method, setMethod] = useState<SettlementMethod>('BANK_TRANSFER');
  const [submitting, setSubmitting] = useState(false);

  const idempotencyKeyRef = useRef(
    `chiane_stl_${groupId}_${toMemberId}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 8)}`
  );

  const loadBalances = useCallback(async () => {
    setLoading(true);
    setErrorText(null);
    try {
      const res = await settlementsApi.getBalances(groupId);
      setBalances(res);
    } catch (err) {
      setErrorText(
        err instanceof ApiClientError
          ? err.message
          : 'Không thể tải thông tin thanh toán.'
      );
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useFocusEffect(
    useCallback(() => {
      void loadBalances();
    }, [loadBalances])
  );

  const myMember = balances?.memberBalances.find((m) => m.isMe);
  const recipient = balances?.memberBalances.find((m) => m.memberId === toMemberId);
  const bankPreview: BankAccountPreviewDto | null = recipient?.bankPreview ?? null;

  const memo = useMemo(
    () =>
      buildCleanMemo(
        myMember?.displayName ?? 'Ban',
        balances?.groupName ?? 'nhom'
      ),
    [balances?.groupName, myMember?.displayName]
  );

  const vietQrPayload = useMemo(() => {
    if (!bankPreview?.hasRealBank) return null;
    return buildVietQrPayload({
      bankBin: bankPreview.bankBin,
      accountNumber: bankPreview.bankAccountNumber,
      amountVnd,
      memo,
    });
  }, [amountVnd, bankPreview, memo]);

  const handleCopyMemo = async () => {
    await Clipboard.setStringAsync(memo);
    showToast('Đã sao chép nội dung chuyển khoản');
  };

  const handleCopyAccount = async () => {
    if (!bankPreview?.bankAccountNumber) return;
    await Clipboard.setStringAsync(bankPreview.bankAccountNumber);
    showToast('Đã sao chép số tài khoản');
  };

  const handleShareInfo = async () => {
    if (!recipient) return;
    const bankLine = bankPreview?.hasRealBank
      ? `${bankPreview.bankName} · STK ${bankPreview.bankAccountNumber} (${bankPreview.bankAccountHolder || recipient.displayName})`
      : `${recipient.displayName} (chưa cập nhật STK)`;
    await Share.share({
      message: `Thanh toán ChiaNè ${formatVnd(amountVnd)} cho ${bankLine}. Nội dung: ${memo}`,
    });
  };

  const handleConfirmPaid = async () => {
    if (!balances || !recipient) return;

    setSubmitting(true);
    setErrorText(null);
    try {
      const { settlement } = await settlementsApi.reportSettlement(groupId, {
        fromMemberId: balances.myMemberId,
        toMemberId,
        amountVnd,
        method,
        memo: method === 'BANK_TRANSFER' ? memo : 'Thanh toán tiền mặt',
        autoConfirm: recipient.isPlaceholder,
        idempotencyKey: idempotencyKeyRef.current,
      });
      showToast(
        method === 'BANK_TRANSFER'
          ? 'Đã báo chuyển khoản thành công!'
          : 'Đã báo thanh toán tiền mặt!'
      );
      navigation.replace(
        settlement.status === 'CONFIRMED'
          ? 'PaymentCompleted'
          : 'WaitingConfirmation',
        { settlementId: settlement.id }
      );
    } catch (err) {
      setErrorText(
        err instanceof ApiClientError
          ? err.message
          : 'Không thể báo đã thanh toán. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer
      backgroundColor={colors.paper}
      header={<AppHeader title="Thanh toán" onBack={() => navigation.goBack()} />}
      footer={
        balances && recipient ? (
          <ChiaNeButton
            label={
              method === 'BANK_TRANSFER'
                ? vietQrPayload
                  ? 'Tôi đã chuyển khoản'
                  : 'Tôi đã chuyển khoản bằng cách khác'
                : 'Báo đã thanh toán tiền mặt'
            }
            variant="primary"
            loading={submitting}
            onPress={() => void handleConfirmPaid()}
          />
        ) : undefined
      }
    >
      {loading && !balances ? (
        <StateView kind="loading" title="Đang chuẩn bị phiếu thanh toán..." />
      ) : errorText && !balances ? (
        <StateView
          kind="error"
          title="Không tải được thanh toán"
          description={errorText}
          actionLabel="Thử lại"
          onAction={() => void loadBalances()}
        />
      ) : balances && recipient ? (
        <View style={styles.content}>
          {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

          <AnimatedSegmentedControl<SettlementMethod>
            options={[
              { key: 'BANK_TRANSFER', label: 'Chuyển khoản VietQR' },
              { key: 'CASH', label: 'Tiền mặt' },
            ]}
            value={method}
            onChange={setMethod}
          />

          {method === 'BANK_TRANSFER' && vietQrPayload ? (
            <>
              {/* Unified Boarding-Pass VietQR Slip */}
              <View style={styles.slipCard}>
                <View style={styles.slipTopHero}>
                  <Text style={styles.heroEyebrow}>
                    {`BẠN CHUYỂN CHO ${recipient.displayName.toUpperCase()}`}
                  </Text>
                  <Text style={[styles.heroAmount, tabularNums]}>
                    {formatVnd(amountVnd)}
                  </Text>
                  <Text style={styles.heroMeta}>
                    {`${balances.groupName} · Đã tối ưu số dư`}
                  </Text>
                </View>

                <View style={styles.perforationRow}>
                  <View style={[styles.notchCircle, styles.notchLeft]} />
                  <View style={styles.dashedLine} />
                  <View style={[styles.notchCircle, styles.notchRight]} />
                </View>

                <View style={styles.slipBottomQr}>
                  <View style={styles.napasPill}>
                    <Text style={styles.napasPillText}>NAPAS 24/7 · VIETQR</Text>
                  </View>

                  <View style={styles.qrFrame}>
                    <VietQrMatrix payload={vietQrPayload} size={198} />
                  </View>

                  <Text style={styles.holderName}>
                    {(bankPreview?.bankAccountHolder || recipient.displayName).toUpperCase()}
                  </Text>
                  <Text style={[styles.bankMeta, tabularNums]}>
                    {`${bankPreview?.bankName ?? 'Ngân hàng'} · ${bankPreview?.bankAccountNumber ?? ''}`}
                  </Text>

                  <View style={styles.copyRowsStack}>
                    {bankPreview?.bankAccountNumber ? (
                      <ScalePressable
                        accessibilityRole="button"
                        onPress={() => void handleCopyAccount()}
                        scaleTo={0.98}
                        style={styles.copyBoxRow}
                      >
                        <View style={styles.copyBoxTextCol}>
                          <Text style={styles.copyBoxLabel}>SỐ TÀI KHOẢN</Text>
                          <Text style={[styles.copyBoxValue, tabularNums]} numberOfLines={1}>
                            {bankPreview.bankAccountNumber}
                          </Text>
                        </View>
                        <View style={styles.copyBadge}>
                          <IconCopy width={14} height={14} />
                          <Text style={styles.copyBadgeText}>Chép</Text>
                        </View>
                      </ScalePressable>
                    ) : null}

                    <ScalePressable
                      accessibilityRole="button"
                      onPress={() => void handleCopyMemo()}
                      scaleTo={0.98}
                      style={styles.copyBoxRow}
                    >
                      <View style={styles.copyBoxTextCol}>
                        <Text style={styles.copyBoxLabel}>NỘI DUNG CHUYỂN KHOẢN</Text>
                        <Text style={styles.copyBoxValue} numberOfLines={1}>
                          {memo}
                        </Text>
                      </View>
                      <View style={styles.copyBadge}>
                        <IconCopy width={14} height={14} />
                        <Text style={styles.copyBadgeText}>Chép</Text>
                      </View>
                    </ScalePressable>
                  </View>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => void handleShareInfo()}
                hitSlop={8}
                style={styles.shareLinkBtn}
              >
                <Text style={styles.secondaryAction}>Chia sẻ thông tin chuyển khoản ›</Text>
              </Pressable>
            </>
          ) : (
            <>
              <View style={styles.forestHero}>
                <Text style={styles.heroEyebrow}>
                  {`BẠN CHUYỂN CHO ${recipient.displayName.toUpperCase()}`}
                </Text>
                <Text style={[styles.heroAmount, tabularNums]}>
                  {formatVnd(amountVnd)}
                </Text>
                <Text style={styles.heroMeta}>
                  {`${balances.groupName} · Đã tối ưu số dư`}
                </Text>
              </View>

              {method === 'BANK_TRANSFER' ? (
                <InfoCard tone="white" style={styles.cashCard}>
                  <Text style={styles.cashTitle}>
                    {bankPreview?.hasRealBank
                      ? 'Chưa tạo được mã VietQR'
                      : 'Người nhận chưa thêm tài khoản ngân hàng'}
                  </Text>
                  <Text style={styles.cashSub}>
                    Hỏi người nhận số tài khoản để chuyển bằng ứng dụng ngân hàng, hoặc chuyển sang Tiền mặt ở trên. Chỉ báo đã chuyển sau khi giao dịch thành công.
                  </Text>
                </InfoCard>
              ) : (
                <InfoCard tone="white" style={styles.cashCard}>
                  <View style={styles.cashTopRow}>
                    <View style={styles.cashBadge}>
                      <IconReceipt width={22} height={22} />
                    </View>
                    <View style={styles.cashTextCol}>
                      <Text style={styles.cashTitle}>
                        Thanh toán trực tiếp bằng tiền mặt
                      </Text>
                      <Text style={styles.cashSub}>
                        {`Gửi ${formatVnd(amountVnd)} cho ${recipient.displayName}, sau đó bấm nút bên dưới để ghi nhận.`}
                      </Text>
                    </View>
                  </View>
                </InfoCard>
              )}
            </>
          )}

          <View style={styles.safetyCard}>
            <View style={styles.safetyBadge}>
              <IconShield width={18} height={18} />
            </View>
            <Text style={styles.safetyText}>
              {recipient.isPlaceholder
                ? 'Thành viên này chưa dùng app — khoản thanh toán sẽ được ghi nhận hoàn tất ngay.'
                : method === 'BANK_TRANSFER'
                  ? 'Kiểm tra kỹ tên người nhận trước khi chuyển. Số dư chỉ gạch nợ sau khi người nhận xác nhận.'
                  : 'Số dư trong nhóm sẽ được gạch nợ ngay sau khi người nhận xác nhận đã nhận tiền.'}
            </Text>
          </View>
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.coral,
  },
  slipCard: {
    backgroundColor: colors.white,
    borderRadius: radii.heroCard,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
    ...shadows.elevated,
  },
  slipTopHero: {
    backgroundColor: colors.forest,
    padding: 20,
    gap: 6,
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
  slipBottomQr: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 18,
    alignItems: 'center',
    gap: 6,
  },
  napasPill: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 4,
  },
  napasPillText: {
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.forest,
  },
  qrFrame: {
    padding: 10,
    borderRadius: 16,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  forestHero: {
    minHeight: 138,
    backgroundColor: colors.forest,
    borderRadius: radii.heroCard,
    padding: 20,
    justifyContent: 'space-between',
    gap: 6,
    ...shadows.hero,
  },
  heroEyebrow: {
    fontFamily: fonts.semiBold,
    fontSize: 10,
    letterSpacing: 0.5,
    color: colors.lime,
  },
  heroAmount: {
    fontFamily: fonts.extraBold,
    fontSize: 34,
    lineHeight: 42,
    color: colors.white,
  },
  heroMeta: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.onForestLabel,
  },
  holderName: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.ink,
    marginTop: 6,
    textAlign: 'center',
  },
  bankMeta: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.muted,
    textAlign: 'center',
    marginBottom: 8,
  },
  copyRowsStack: {
    width: '100%',
    gap: 8,
  },
  copyBoxRow: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  copyBoxTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  copyBoxLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 10,
    letterSpacing: 0.4,
    color: colors.muted,
  },
  copyBoxValue: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.ink,
  },
  copyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.white,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  copyBadgeText: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    color: colors.forest,
  },
  shareLinkBtn: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
  secondaryAction: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.forest,
  },
  cashCard: {
    borderWidth: 1,
    borderColor: colors.line,
    ...shadows.card,
  },
  cashTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  cashBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashTextCol: {
    flex: 1,
    gap: 4,
  },
  cashTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: colors.ink,
  },
  cashSub: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
  },
  safetyCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadows.card,
  },
  safetyBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
});
