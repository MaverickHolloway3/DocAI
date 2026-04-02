import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Alert, Platform } from 'react-native';

import type { SavedScan } from '@/services/scansStorage';
import { resolveScanHtml, resolveScanPlain } from '@/services/scansStorage';
import { htmlToPlainText, wrapHtmlDocument } from '@/utils/documentHtml';

export type ExportFormatId =
  | 'pdf'
  | 'html'
  | 'txt'
  | 'rtf'
  | 'doc'
  | 'md'
  | 'json'
  | 'image';

export type ExportSource =
  | { kind: 'saved'; scan: SavedScan }
  | {
      kind: 'draft';
      scan: SavedScan;
      documentHtml: string;
      rawTranscription: string;
    };

export type ExportFormatMeta = {
  id: ExportFormatId;
  label: string;
  extension: string;
  description: string;
  /** Shown only when scan has an image */
  requiresImage?: boolean;
};

export const EXPORT_FORMATS: ExportFormatMeta[] = [
  { id: 'pdf', label: 'PDF', extension: 'pdf', description: 'Print-ready document' },
  { id: 'html', label: 'HTML', extension: 'html', description: 'Open in any browser' },
  { id: 'txt', label: 'Plain text', extension: 'txt', description: 'UTF-8 .txt' },
  { id: 'rtf', label: 'Rich Text (RTF)', extension: 'rtf', description: 'Opens in Word, Pages, etc.' },
  { id: 'doc', label: 'Word (.doc)', extension: 'doc', description: 'HTML Word can open' },
  { id: 'md', label: 'Markdown', extension: 'md', description: 'For notes & repos' },
  { id: 'json', label: 'JSON', extension: 'json', description: 'Full data backup' },
  {
    id: 'image',
    label: 'Scan image',
    extension: 'jpg',
    description: 'Original photo from the scan',
    requiresImage: true,
  },
];

export function sanitizeFileBase(name: string): string {
  const s = name.replace(/[<>:"/\\|?*\x00-\x1f]+/g, '_').replace(/^\.+/, '').trim();
  return s.slice(0, 80) || 'DocAI_export';
}

function resolveContent(source: ExportSource): {
  html: string;
  plain: string;
  raw: string;
  scan: SavedScan;
} {
  const scan = source.scan;
  if (source.kind === 'draft') {
    return {
      html: source.documentHtml,
      plain: htmlToPlainText(source.documentHtml),
      raw: source.rawTranscription,
      scan,
    };
  }
  return {
    html: resolveScanHtml(scan),
    plain: resolveScanPlain(scan),
    raw: scan.result.rawTranscription || '',
    scan,
  };
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeRtf(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/{/g, '\\{')
    .replace(/}/g, '\\}')
    .replace(/\r\n|\n|\r/g, '\\par\n');
}

function buildRtf(plain: string): string {
  return `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Calibri;}}\\f0\\fs24 ${escapeRtf(plain)}}`;
}

function buildWordDocHtml(innerBodyHtml: string, title: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head>
<meta charset="utf-8"/>
<title>${escapeXml(title)}</title>
</head>
<body>${innerBodyHtml}</body>
</html>`;
}

function buildMarkdown(scan: SavedScan, plain: string, raw: string): string {
  const title = scan.summary || scan.documentType;
  const when = new Date(scan.createdAt).toISOString();
  return `# ${title}

**Document type:** ${scan.documentType}  
**Layout:** ${scan.layout}  
**Saved:** ${when}

---

## Formatted content

${plain}

---

## Raw transcript

\`\`\`text
${raw}
\`\`\`
`;
}

function buildJson(scan: SavedScan, plain: string, html: string, raw: string): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      id: scan.id,
      createdAt: scan.createdAt,
      summary: scan.summary,
      documentType: scan.documentType,
      layout: scan.layout,
      formattedPlain: plain,
      rawTranscription: raw,
      documentHtml: html,
      imageUri: scan.imageUri,
    },
    null,
    2,
  );
}

function printFriendlyHtml(bodyInner: string): string {
  return wrapHtmlDocument(bodyInner, '#111827', '#ffffff');
}

function downloadOnWeb(filename: string, content: string, mime: string) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return false;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
}

function openWebPrint(html: string) {
  if (typeof window === 'undefined') return;
  const w = window.open('', '_blank');
  if (!w) {
    Alert.alert('Pop-up blocked', 'Allow pop-ups to print or save as PDF from the print dialog.');
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => {
    try {
      w.print();
    } catch {
      /* ignore */
    }
  }, 250);
}

async function shareOrAlert(uri: string, options: Sharing.SharingOptions) {
  const ok = await Sharing.isAvailableAsync();
  if (!ok) {
    Alert.alert('Sharing unavailable', `File saved at:\n${uri}`);
    return;
  }
  await Sharing.shareAsync(uri, {
    mimeType: options.mimeType,
    UTI: options.UTI,
    dialogTitle: options.dialogTitle ?? 'Export document',
  });
}

export function getFormatsForSource(source: ExportSource): ExportFormatMeta[] {
  const hasImage = !!source.scan.imageUri;
  return EXPORT_FORMATS.filter((f) => !f.requiresImage || hasImage);
}

export async function exportDocument(format: ExportFormatId, source: ExportSource): Promise<void> {
  const { html, plain, raw, scan } = resolveContent(source);
  const base = sanitizeFileBase(scan.summary || scan.documentType || 'document');

  if (format === 'image') {
    const uri = scan.imageUri;
    if (!uri) {
      Alert.alert('No image', 'This scan has no stored photo to export.');
      return;
    }
    if (Platform.OS === 'web') {
      try {
        const res = await fetch(uri);
        const blob = await res.blob();
        const ext = uri.toLowerCase().includes('.png') ? 'png' : 'jpg';
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${base}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } catch {
        Alert.alert('Export failed', 'Could not download the image on web.');
      }
      return;
    }
    const ext = uri.toLowerCase().split('.').pop()?.split('?')[0];
    const safeExt = ext && /^[a-z0-9]+$/i.test(ext) ? ext : 'jpg';
    await shareOrAlert(uri, {
      mimeType: safeExt === 'png' ? 'image/png' : 'image/jpeg',
      UTI: safeExt === 'png' ? 'public.png' : 'public.jpeg',
      dialogTitle: 'Export scan image',
    });
    return;
  }

  if (format === 'pdf') {
    const docHtml = printFriendlyHtml(html);
    if (Platform.OS === 'web') {
      openWebPrint(docHtml);
      return;
    }
    const { uri } = await Print.printToFileAsync({
      html: docHtml,
      width: 612,
      height: 792,
      margins: { left: 48, right: 48, top: 48, bottom: 48 },
    });
    await shareOrAlert(uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: 'Export PDF',
    });
    return;
  }

  let content: string;
  let ext: string;
  let mime: string;
  let uti: string | undefined;

  switch (format) {
    case 'html':
      content = wrapHtmlDocument(html, '#0f172a', '#f8fafc');
      ext = 'html';
      mime = 'text/html';
      uti = 'public.html';
      break;
    case 'txt':
      content = plain;
      ext = 'txt';
      mime = 'text/plain';
      uti = 'public.plain-text';
      break;
    case 'rtf':
      content = buildRtf(plain);
      ext = 'rtf';
      mime = 'application/rtf';
      break;
    case 'doc':
      content = buildWordDocHtml(html, scan.summary || scan.documentType);
      ext = 'doc';
      mime = 'application/msword';
      break;
    case 'md':
      content = buildMarkdown(scan, plain, raw);
      ext = 'md';
      mime = 'text/markdown';
      break;
    case 'json':
      content = buildJson(scan, plain, html, raw);
      ext = 'json';
      mime = 'application/json';
      uti = 'public.json';
      break;
    default:
      throw new Error(`Unknown format: ${format}`);
  }

  const filename = `${base}.${ext}`;

  if (Platform.OS === 'web') {
    if (downloadOnWeb(filename, content, mime)) return;
    Alert.alert('Export failed', 'Downloads are not supported in this environment.');
    return;
  }

  const cache = FileSystem.cacheDirectory;
  if (!cache) {
    Alert.alert('Export failed', 'No cache directory available.');
    return;
  }
  const path = `${cache}docai_${Date.now()}_${filename}`;
  await FileSystem.writeAsStringAsync(path, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  await shareOrAlert(path, {
    mimeType: mime,
    UTI: uti,
    dialogTitle: `Export ${filename}`,
  });
}
