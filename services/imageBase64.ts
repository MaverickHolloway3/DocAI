import * as FileSystem from 'expo-file-system/legacy';

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
};

export function guessMimeType(uri: string): string {
  const path = uri.split('?')[0].toLowerCase();
  const ext = path.split('.').pop() ?? '';
  return MIME_BY_EXT[ext] ?? 'image/jpeg';
}

export async function readImageAsBase64(uri: string): Promise<{ base64: string; mimeType: string }> {
  const mimeType = guessMimeType(uri);
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return { base64, mimeType };
}
