import type { GuestSessionDto, InvitePreviewDto } from '@chiane/shared';
import { apiRequest } from './apiClient';

export type ParseGroupInviteResult =
  | { ok: true; inviteCode: string }
  | {
      ok: false;
      reason: 'EMPTY' | 'VIETQR_PAYMENT' | 'INVALID_QR';
      message: string;
    };

/** Validates and extracts a ChiaNè invite code from scanned QR payloads, URLs, or bare codes. */
export function parseGroupInvitePayload(rawInput: string): ParseGroupInviteResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      reason: 'EMPTY',
      message: 'Vui lòng quét mã QR hoặc dán mã mời nhóm.',
    };
  }

  if (trimmed.startsWith('000201')) {
    return {
      ok: false,
      reason: 'VIETQR_PAYMENT',
      message:
        'Đây là mã chuyển khoản ngân hàng VietQR. Hãy dùng app ngân hàng để thanh toán nhé!',
    };
  }

  const urlMatch = trimmed.match(
    /(?:https?:\/\/[^/\s]+|chiane:\/\/)?\/?moi\/([a-zA-Z0-9_-]{3,80})(?:[/?#\s]|$)/i
  );
  if (urlMatch?.[1]) {
    return {
      ok: true,
      inviteCode: urlMatch[1].trim().toLowerCase(),
    };
  }

  if (trimmed.includes('://') || trimmed.includes('/') || /\s/.test(trimmed)) {
    return {
      ok: false,
      reason: 'INVALID_QR',
      message: 'Mã QR này không phải liên kết mời nhóm ChiaNè.',
    };
  }

  const cleanedCode = trimmed.replace(/^\/+|\/+$/g, '');
  if (/^[a-zA-Z0-9_-]{3,80}$/.test(cleanedCode)) {
    return {
      ok: true,
      inviteCode: cleanedCode.toLowerCase(),
    };
  }

  return {
    ok: false,
    reason: 'INVALID_QR',
    message:
      'Mã mời không đúng định dạng (ví dụ: dalat-26 hoặc chiane.app/moi/dalat-26).',
  };
}

/** Extracts the invite code from either a full chiane invite URL or bare code string. */
export function extractInviteCode(rawInput: string): string {
  const parsed = parseGroupInvitePayload(rawInput);
  return parsed.ok ? parsed.inviteCode : '';
}

export const invitesApi = {
  getInvitePreview(inviteCode: string): Promise<InvitePreviewDto> {
    return apiRequest<InvitePreviewDto>(
      `/api/v1/invites/${encodeURIComponent(inviteCode)}`,
      { authenticated: false }
    );
  },

  joinAsGuest(inviteCode: string, displayName?: string, claimMemberId?: string): Promise<GuestSessionDto> {
    return apiRequest<GuestSessionDto>(
      `/api/v1/invites/${encodeURIComponent(inviteCode)}/join-guest`,
      {
        method: 'POST',
        body: { displayName, claimMemberId },
        authenticated: false,
      }
    );
  },

  claimGuest(guestToken: string): Promise<{ groupId: string; memberId: string }> {
    return apiRequest('/api/v1/invites/claim-guest', {
      method: 'POST',
      body: { guestToken },
      authenticated: true,
    });
  },
};
