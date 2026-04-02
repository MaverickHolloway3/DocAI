import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

import type { DocumentScanResult } from '@/types/documentScan';
import { generatePinSalt, hashPin, verifyScanPin } from '@/services/scanPin';
import { htmlToPlainText, plainTextToEditorHtml } from '@/utils/documentHtml';

const STORAGE_KEY = '@docai/v1/scans';

export type SavedScan = {
  id: string;
  createdAt: number;
  summary: string;
  documentType: string;
  layout: string;
  imageUri: string | null;
  result: DocumentScanResult;
  editedFormattedText: string;
  /** Rich HTML from the Word-style editor (preferred for display / re-edit). */
  documentHtml?: string;
  /** Per-scan salt for PIN verification (stored with hash only). */
  pinSalt?: string;
  /** SHA-256 of salted PIN; presence implies document is PIN-locked. */
  pinHash?: string;
};

async function readAll(): Promise<SavedScan[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed as SavedScan[];
  } catch {
    return [];
  }
}

async function writeAll(items: SavedScan[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export async function listScans(): Promise<SavedScan[]> {
  const items = await readAll();
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getScan(id: string): Promise<SavedScan | null> {
  const items = await readAll();
  return items.find((s) => s.id === id) ?? null;
}

async function persistImage(sourceUri: string, id: string): Promise<string | null> {
  try {
    const base = FileSystem.documentDirectory;
    if (!base) return null;
    const dir = `${base}scans/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
    const path = sourceUri.split('?')[0];
    const ext = path.split('.').pop()?.toLowerCase() || 'jpg';
    const safe = ['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? ext : 'jpg';
    const dest = `${dir}${id}.${safe}`;
    await FileSystem.copyAsync({ from: sourceUri, to: dest });
    return dest;
  } catch {
    return null;
  }
}

export async function saveScan(input: {
  sourceImageUri: string | null;
  result: DocumentScanResult;
  editedFormattedText: string;
  documentHtml: string;
}): Promise<SavedScan> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;

  let imageUri: string | null = null;
  if (input.sourceImageUri) {
    imageUri = await persistImage(input.sourceImageUri, id);
  }

  const entry: SavedScan = {
    id,
    createdAt: Date.now(),
    summary: input.result.summary || input.result.documentType,
    documentType: input.result.documentType,
    layout: input.result.layout,
    imageUri,
    result: input.result,
    editedFormattedText: input.editedFormattedText,
    documentHtml: input.documentHtml,
  };

  const items = await readAll();
  items.unshift(entry);
  await writeAll(items);
  return entry;
}

export function resolveScanHtml(scan: SavedScan): string {
  if (scan.documentHtml?.trim()) return scan.documentHtml;
  return plainTextToEditorHtml(scan.editedFormattedText || scan.result.formattedText || '');
}

export function resolveScanPlain(scan: SavedScan): string {
  if (scan.documentHtml?.trim()) return htmlToPlainText(scan.documentHtml);
  return scan.editedFormattedText || scan.result.formattedText || '';
}

export async function updateScanDocument(
  id: string,
  patch: {
    documentHtml: string;
    editedFormattedText: string;
    result: DocumentScanResult;
  },
): Promise<boolean> {
  const items = await readAll();
  const i = items.findIndex((s) => s.id === id);
  if (i < 0) return false;
  const cur = items[i];
  items[i] = {
    ...cur,
    documentHtml: patch.documentHtml,
    editedFormattedText: patch.editedFormattedText,
    result: patch.result,
    summary: patch.result.summary || patch.result.documentType,
  };
  await writeAll(items);
  return true;
}

export async function setPinsForScanIds(ids: string[], pin: string): Promise<boolean> {
  const items = await readAll();
  let changed = false;
  for (const id of ids) {
    const i = items.findIndex((s) => s.id === id);
    if (i < 0) continue;
    const salt = await generatePinSalt();
    const pinHash = await hashPin(pin, salt);
    items[i] = { ...items[i], pinSalt: salt, pinHash };
    changed = true;
  }
  if (changed) await writeAll(items);
  return changed;
}

export async function clearPinForScanIfPinMatches(id: string, pin: string): Promise<boolean> {
  const items = await readAll();
  const i = items.findIndex((s) => s.id === id);
  if (i < 0) return false;
  const cur = items[i];
  if (!cur.pinHash || !cur.pinSalt) return false;
  const ok = await verifyScanPin(cur, pin);
  if (!ok) return false;
  const { pinSalt: _s, pinHash: _h, ...rest } = cur;
  items[i] = rest as SavedScan;
  await writeAll(items);
  return true;
}

/** Clears PIN on every id in the list where the given PIN verifies. Returns ids that were cleared. */
export async function clearPinsForScanIdsWithPin(ids: string[], pin: string): Promise<string[]> {
  const cleared: string[] = [];
  for (const id of ids) {
    if (await clearPinForScanIfPinMatches(id, pin)) cleared.push(id);
  }
  return cleared;
}
