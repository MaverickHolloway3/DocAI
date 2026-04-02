import FontAwesome from '@expo/vector-icons/FontAwesome';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import Colors from '@/constants/Colors';
import type { DocumentScanResult, ScanRow } from '@/types/documentScan';

type Props = {
  result: DocumentScanResult;
  colors: (typeof Colors)['light'];
  isDark: boolean;
  /** When false, structured section grows with content (e.g. saved scan detail). */
  compact?: boolean;
};

function tagStyle(tag: string, c: (typeof Colors)['light'], dark: boolean) {
  const t = tag.toLowerCase();
  if (t.includes('mismatch') || t.includes('not_a_passport') || t.includes('uncertain')) {
    return { bg: dark ? '#422006' : '#fef3c7', fg: dark ? '#fcd34d' : '#92400e', border: dark ? '#78350f' : '#f59e0b' };
  }
  if (t.includes('low_legibility') || t.includes('blurry')) {
    return { bg: dark ? '#3b0764' : '#f3e8ff', fg: dark ? '#e9d5ff' : '#6b21a8', border: dark ? '#6b21a8' : '#a855f7' };
  }
  if (t.includes('multilingual') || t.includes('handwritten')) {
    return { bg: dark ? '#134e4a' : c.accentSoft, fg: dark ? '#5eead4' : c.tint, border: c.accentBorder };
  }
  return { bg: c.chipBg, fg: c.textSecondary, border: c.border };
}

function RowItem({ row, c, passport }: { row: ScanRow; c: (typeof Colors)['light']; passport: boolean }) {
  const tagLower = row.tag?.toLowerCase() ?? '';
  const showTag = row.tag && row.tag.length > 0;
  return (
    <View style={[styles.rowLine, passport && styles.rowLinePassport]}>
      <View style={styles.rowLabelCol}>
        <Text style={[styles.rowLabel, { color: c.textSecondary }]}>{row.label}</Text>
        {showTag ? (
          <View style={[styles.rowTag, { backgroundColor: c.chipBgActive, borderColor: c.tint }]}>
            <Text style={[styles.rowTagText, { color: c.tint }]}>{row.tag}</Text>
          </View>
        ) : null}
      </View>
      <Text
        style={[
          styles.rowValue,
          { color: c.text },
          tagLower.includes('uncertain') && { fontStyle: 'italic', opacity: 0.9 },
        ]}
        selectable>
        {row.value || '—'}
      </Text>
    </View>
  );
}

export function DocumentScanOutput({ result, colors: c, isDark, compact = true }: Props) {
  const passport = result.layout === 'passport';
  const idStyle = result.layout === 'national_id' || result.layout === 'drivers_license';

  return (
    <ScrollView style={compact ? styles.scroll : undefined} showsVerticalScrollIndicator={false}>
      <View style={styles.langRow}>
        <FontAwesome name="language" size={14} color={c.textMuted} />
        <Text style={[styles.langTitle, { color: c.textMuted }]}>Languages</Text>
      </View>
      <View style={styles.langChips}>
        {result.detectedLanguages.map((lang) => (
          <View key={lang.code + lang.label} style={[styles.langChip, { borderColor: c.border, backgroundColor: c.surface }]}>
            <Text style={[styles.langChipText, { color: c.text }]}>
              {lang.label} ({lang.code})
            </Text>
          </View>
        ))}
      </View>

      {result.tags.length > 0 ? (
        <>
          <Text style={[styles.sectionTitle, { color: c.textMuted }]}>Tags</Text>
          <View style={styles.tagsWrap}>
            {result.tags.map((tag) => {
              const s = tagStyle(tag, c, isDark);
              return (
                <View
                  key={tag}
                  style={[styles.tagChip, { backgroundColor: s.bg, borderColor: s.border }]}>
                  <Text style={[styles.tagChipText, { color: s.fg }]}>{tag}</Text>
                </View>
              );
            })}
          </View>
        </>
      ) : null}

      <View style={styles.confidenceRow}>
        <Text style={[styles.typeLabel, { color: c.text }]}>
          {result.documentType.replace(/_/g, ' ')}
        </Text>
        <View
          style={[
            styles.confidencePill,
            {
              backgroundColor:
                result.documentTypeConfidence === 'high'
                  ? isDark
                    ? '#14532d'
                    : '#dcfce7'
                  : result.documentTypeConfidence === 'low'
                    ? isDark
                      ? '#422006'
                      : '#fef3c7'
                    : c.chipBg,
              borderColor: c.border,
            },
          ]}>
          <Text
            style={[
              styles.confidenceText,
              {
                color:
                  result.documentTypeConfidence === 'high'
                    ? isDark
                      ? '#86efac'
                      : '#166534'
                    : result.documentTypeConfidence === 'low'
                      ? isDark
                        ? '#fcd34d'
                        : '#92400e'
                      : c.textSecondary,
              },
            ]}>
            {result.documentTypeConfidence} confidence
          </Text>
        </View>
      </View>

      <Text style={[styles.summary, { color: c.textSecondary }]} selectable>
        {result.summary}
      </Text>

      {result.rows.length > 0 ? (
        <View
          style={[
            styles.card,
            {
              backgroundColor: c.surface,
              borderColor: passport ? c.tint : c.border,
              borderWidth: passport ? 2 : 1,
            },
          ]}>
          {passport ? (
            <View style={[styles.passportHeader, { borderBottomColor: c.border }]}>
              <FontAwesome name="book" size={16} color={c.tint} />
              <Text style={[styles.passportHeaderText, { color: c.tint }]}>PASSPORT</Text>
              <Text style={[styles.passportSub, { color: c.textMuted }]}>Structured data page</Text>
            </View>
          ) : idStyle ? (
            <View style={[styles.passportHeader, { borderBottomColor: c.border }]}>
              <FontAwesome name="user" size={16} color={c.tint} />
              <Text style={[styles.passportHeaderText, { color: c.tint }]}>
                {result.layout.replace(/_/g, ' ').toUpperCase()}
              </Text>
            </View>
          ) : null}
          {result.rows.map((row, i) => (
            <RowItem key={`${row.label}-${i}`} row={row} c={c} passport={passport} />
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 320 },
  langRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  langTitle: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  langChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  langChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  langChipText: { fontSize: 12, fontWeight: '600' },
  sectionTitle: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 },
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  tagChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1 },
  tagChipText: { fontSize: 11, fontWeight: '700' },
  confidenceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 8 },
  typeLabel: { fontSize: 18, fontWeight: '800', flex: 1, textTransform: 'capitalize' },
  confidencePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  confidenceText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  summary: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  card: { borderRadius: 14, padding: 14, marginBottom: 12 },
  passportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 12,
    marginBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  passportHeaderText: { fontSize: 14, fontWeight: '800', letterSpacing: 2 },
  passportSub: { fontSize: 11, marginLeft: 'auto' },
  rowLine: { marginBottom: 12 },
  rowLinePassport: { borderLeftWidth: 3, borderLeftColor: '#0d9488', paddingLeft: 10, marginLeft: -2 },
  rowLabelCol: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  rowLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  rowTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  rowTagText: { fontSize: 9, fontWeight: '800', textTransform: 'uppercase' },
  rowValue: { fontSize: 15, lineHeight: 22, fontWeight: '500' },
});
