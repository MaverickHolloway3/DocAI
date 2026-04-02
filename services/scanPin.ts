import * as Crypto from 'expo-crypto';

import type { SavedScan } from '@/services/scansStorage';

export const PIN_MIN_LEN = 4;
export const PIN_MAX_LEN = 12;

export function scanIsPinProtected(scan: SavedScan): boolean {
  return Boolean(scan.pinHash && scan.pinSalt);
}

export function validatePinFormat(pin: string): string | null {
  const t = pin.trim();
  if (!/^\d+$/.test(t)) return 'PIN must contain only digits.';
  if (t.length < PIN_MIN_LEN) return `PIN must be at least ${PIN_MIN_LEN} digits.`;
  if (t.length > PIN_MAX_LEN) return `PIN must be at most ${PIN_MAX_LEN} digits.`;
  return null;
}

export async function generatePinSalt(): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(16);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const payload = `docai:v1:${salt}:${pin}`;
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, payload);
}

export async function verifyScanPin(scan: SavedScan, pin: string): Promise<boolean> {
  if (!scan.pinSalt || !scan.pinHash) return true;
  const h = await hashPin(pin, scan.pinSalt);
  return h === scan.pinHash;
}
