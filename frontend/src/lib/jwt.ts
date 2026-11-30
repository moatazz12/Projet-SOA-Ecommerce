import type { DecodedJwt } from '../types/soa';

function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function decodeJwt(token: string): DecodedJwt | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const header = JSON.parse(decodeBase64Url(parts[0])) as Record<string, unknown>;
    const payload = JSON.parse(decodeBase64Url(parts[1])) as DecodedJwt['payload'];
    return {
      header,
      payload,
      signature: parts[2],
    };
  } catch {
    return null;
  }
}

export function formatRemainingTime(expEpochSec?: number): {
  label: string;
  expired: boolean;
  percentRemaining: number;
} {
  if (!expEpochSec) {
    return { label: '—', expired: false, percentRemaining: 100 };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const diff = expEpochSec - nowSec;
  if (diff <= 0) {
    return { label: 'Expiré', expired: true, percentRemaining: 0 };
  }
  const hours = Math.floor(diff / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  const seconds = diff % 60;
  const label =
    hours > 0
      ? `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`
      : `${minutes}m ${String(seconds).padStart(2, '0')}s`;
  const percentRemaining = Math.min(100, Math.max(0, (diff / 86400) * 100));
  return { label, expired: false, percentRemaining };
}
