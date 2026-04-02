import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ExportFormatId, ExportSource } from '@/services/documentExport';
import { exportDocument, getFormatsForSource } from '@/services/documentExport';

type Theme = {
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  tint: string;
  primaryButtonText: string;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  source: ExportSource | null;
  colors: Theme;
};

export function ExportDocumentModal({ visible, onClose, source, colors }: Props) {
  const insets = useSafeAreaInsets();
  const [busyId, setBusyId] = useState<ExportFormatId | null>(null);

  const formats = useMemo(() => (source ? getFormatsForSource(source) : []), [source]);

  const runExport = useCallback(
    async (id: ExportFormatId) => {
      if (!source) return;
      setBusyId(id);
      try {
        await exportDocument(id, source);
        onClose();
      } catch (e) {
        console.warn('Export failed', e);
        Alert.alert(
          'Export failed',
          e instanceof Error ? e.message : 'Something went wrong. Try again.',
        );
      } finally {
        setBusyId(null);
      }
    },
    [source, onClose],
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingBottom: 16 + insets.bottom,
            },
          ]}
          onPress={(ev) => ev.stopPropagation()}>
          <View style={[styles.handleZone, { borderBottomColor: colors.border }]}>
            <View style={[styles.handle, { backgroundColor: colors.textMuted }]} />
            <View style={styles.headerRow}>
              <Text style={[styles.title, { color: colors.text }]}>Export document</Text>
              <Pressable
                onPress={onClose}
                hitSlop={12}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                <FontAwesome name="times" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>
            <Text style={[styles.sub, { color: colors.textMuted }]}>
              {Platform.OS === 'web'
                ? 'PDF opens the print dialog (choose Save as PDF). Other formats download as files.'
                : 'Choose a format, then pick an app to save or send the file.'}
            </Text>
          </View>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {formats.map((f) => {
              const busy = busyId === f.id;
              return (
                <Pressable
                  key={f.id}
                  disabled={busyId !== null}
                  onPress={() => runExport(f.id)}
                  style={({ pressed }) => [
                    styles.row,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.background,
                      opacity: pressed ? 0.92 : busyId !== null && !busy ? 0.5 : 1,
                    },
                  ]}>
                  <View style={styles.rowText}>
                    <Text style={[styles.rowLabel, { color: colors.text }]}>{f.label}</Text>
                    <Text style={[styles.rowDesc, { color: colors.textMuted }]}>{f.description}</Text>
                  </View>
                  {busy ? (
                    <ActivityIndicator color={colors.tint} size="small" />
                  ) : (
                    <FontAwesome name="chevron-right" size={14} color={colors.textMuted} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    maxHeight: '78%',
  },
  handleZone: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 12, lineHeight: 17, marginTop: 8 },
  list: { maxHeight: 420 },
  listContent: { padding: 16, gap: 10, paddingBottom: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 16, fontWeight: '700' },
  rowDesc: { fontSize: 12, marginTop: 2 },
});
