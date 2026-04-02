export type DocumentScanLayout =
  | 'passport'
  | 'national_id'
  | 'drivers_license'
  | 'receipt'
  | 'invoice'
  | 'letter'
  | 'form'
  | 'business_card'
  | 'handwritten'
  | 'generic';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type ScanLanguage = { code: string; label: string };

export type ScanRow = {
  label: string;
  value: string;
  tag?: string;
};

export type DocumentScanResult = {
  documentType: string;
  documentTypeConfidence: ConfidenceLevel;
  layout: DocumentScanLayout;
  detectedLanguages: ScanLanguage[];
  tags: string[];
  summary: string;
  rows: ScanRow[];
  rawTranscription: string;
  formattedText: string;
};

export const LAYOUTS: DocumentScanLayout[] = [
  'passport',
  'national_id',
  'drivers_license',
  'receipt',
  'invoice',
  'letter',
  'form',
  'business_card',
  'handwritten',
  'generic',
];

export function normalizeScanResult(raw: Record<string, unknown>): DocumentScanResult {
  const layoutRaw = String(raw.layout ?? 'generic').toLowerCase();
  const layout = (LAYOUTS.includes(layoutRaw as DocumentScanLayout)
    ? layoutRaw
    : 'generic') as DocumentScanLayout;

  const conf = String(raw.documentTypeConfidence ?? 'medium').toLowerCase();
  const documentTypeConfidence: ConfidenceLevel =
    conf === 'high' || conf === 'low' ? conf : 'medium';

  const langs = Array.isArray(raw.detectedLanguages)
    ? (raw.detectedLanguages as unknown[])
        .map((l) => {
          if (l && typeof l === 'object' && 'code' in l) {
            const o = l as { code?: string; label?: string };
            return {
              code: String(o.code ?? 'und'),
              label: String(o.label ?? o.code ?? 'Unknown'),
            };
          }
          return null;
        })
        .filter(Boolean)
    : [];
  const detectedLanguages = (langs as ScanLanguage[]).length
    ? (langs as ScanLanguage[])
    : [{ code: 'und', label: 'Undetermined' }];

  const tags = Array.isArray(raw.tags)
    ? (raw.tags as unknown[]).map((t) => String(t)).filter(Boolean)
    : [];

  const rows: ScanRow[] = Array.isArray(raw.rows)
    ? (raw.rows as unknown[])
        .map((r): ScanRow | null => {
          if (r && typeof r === 'object' && 'label' in r && 'value' in r) {
            const o = r as { label: string; value: string; tag?: string };
            return {
              label: String(o.label ?? ''),
              value: String(o.value ?? ''),
              tag: o.tag ? String(o.tag) : undefined,
            };
          }
          return null;
        })
        .filter((r): r is ScanRow => r !== null)
    : [];

  return {
    documentType: String(raw.documentType ?? 'other'),
    documentTypeConfidence,
    layout,
    detectedLanguages,
    tags,
    summary: String(raw.summary ?? ''),
    rows,
    rawTranscription: String(raw.rawTranscription ?? ''),
    formattedText: String(
      raw.formattedText ?? raw.rawTranscription ?? '',
    ),
  };
}
