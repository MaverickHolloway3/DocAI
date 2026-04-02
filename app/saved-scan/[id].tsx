import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Stack, useLocalSearchParams, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExportDocumentModal } from '@/components/export/ExportDocumentModal';
import { PinUnlockGate } from '@/components/pin/PinUnlockGate';
import { DocumentScanOutput } from '@/components/scan/DocumentScanOutput';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { usePinUnlock } from '@/contexts/PinUnlockContext';
import { scanIsPinProtected } from '@/services/scanPin';
import { getScan, resolveScanHtml, resolveScanPlain, type SavedScan } from '@/services/scansStorage';
import { wrapHtmlDocument } from '@/utils/documentHtml';

function formatWhen(ts: number) {
  try {
    const d = new Date(ts);
    return d.toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return '';
  }
}

export default function SavedScanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scheme = useColorScheme() ?? 'light';
  const c = Colors[scheme];
  const insets = useSafeAreaInsets();
  const { isUnlocked, markUnlocked } = usePinUnlock();
  const [scan, setScan] = useState<SavedScan | null | undefined>(undefined);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!id) {
        setScan(null);
        return;
      }
      const s = await getScan(id);
      if (alive) setScan(s ?? null);
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  const openReanalyze = useCallback(() => {
    if (!scan) return;
    router.push({
      pathname: '/scan-preview',
      params: { uri: scan.imageUri ? encodeURIComponent(scan.imageUri) : '' },
    });
  }, [scan]);

  const openDocumentEditor = useCallback(() => {
    if (!scan) return;
    router.push({ pathname: '/document-edit/[id]', params: { id: scan.id } });
  }, [scan]);

  if (scan === undefined) {
    return (
      <View style={[styles.center, { backgroundColor: c.background }]}>
        <Stack.Screen options={{ title: 'Scan' }} />
        <ActivityIndicator color={c.tint} size="large" />
      </View>
    );
  }

  if (scan === null) {
    return (
      <View style={[styles.center, { backgroundColor: c.background, padding: 24 }]}>
        <Stack.Screen options={{ title: 'Scan' }} />
        <Text style={[styles.title, { color: c.text }]}>Not found</Text>
        <Pressable onPress={() => router.back()} style={[styles.backBtn, { borderColor: c.tint }]}>
          <Text style={{ color: c.tint, fontWeight: '700' }}>Back</Text>
        </Pressable>
      </View>
    );
  }

  const needsPin = scanIsPinProtected(scan) && !isUnlocked(scan.id);
  if (needsPin) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <Stack.Screen options={{ title: 'Locked' }} />
        <PinUnlockGate
          scan={scan}
          colors={c}
          onUnlocked={() => markUnlocked(scan.id)}
        />
      </View>
    );
  }

  const displayResult = {
    ...scan.result,
    formattedText: resolveScanPlain(scan),
  };

  const readerHtml = wrapHtmlDocument(resolveScanHtml(scan), c.text, c.surface);
  const webBg = scheme === 'dark' ? c.surface : '#ffffff';

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ title: 'Saved scan' }} />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 24 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}>
        <Text style={[styles.meta, { color: c.textMuted }]}>{formatWhen(scan.createdAt)}</Text>

        {scan.imageUri ? (
          <Image source={{ uri: scan.imageUri }} style={styles.hero} resizeMode="cover" />
        ) : (
          <View style={[styles.heroPlaceholder, { backgroundColor: c.thumbnailBg }]}>
            <FontAwesome name="file-o" size={40} color={c.textMuted} />
          </View>
        )}

        <View style={[styles.readOnlyBanner, { backgroundColor: c.chipBg, borderColor: c.border }]}>
          <FontAwesome name="pencil" size={14} color={c.textSecondary} />
          <Text style={[styles.readOnlyText, { color: c.textSecondary }]}>
            Open the document editor for full Word-style formatting. Below is a read-only preview.
          </Text>
        </View>

        <DocumentScanOutput
          result={displayResult}
          colors={c}
          isDark={scheme === 'dark'}
          compact={false}
        />

        <Text style={[styles.blockTitle, { color: c.text }]}>Formatted document</Text>
        {Platform.OS === 'web' ? (
          <View style={[styles.preBlock, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.preText, { color: c.text }]} selectable>
              {resolveScanPlain(scan) || '—'}
            </Text>
          </View>
        ) : (
          <View style={[styles.webViewWrap, { borderColor: c.border, backgroundColor: webBg }]}>
            <WebView
              originWhitelist={['*']}
              source={{ html: readerHtml }}
              style={[styles.webView, { backgroundColor: 'transparent' }]}
              scrollEnabled
              nestedScrollEnabled
            />
          </View>
        )}

        <Text style={[styles.blockTitle, { color: c.text }]}>Full transcript</Text>
        <View style={[styles.preBlock, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.preTextRaw, { color: c.textSecondary }]} selectable>
            {displayResult.rawTranscription || '—'}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            onPress={openDocumentEditor}
            style={({ pressed }) => [
              styles.actionBtn,
              styles.actionPrimary,
              { backgroundColor: c.tint, opacity: pressed ? 0.9 : 1 },
            ]}>
            <FontAwesome name="edit" size={16} color={c.primaryButtonText} />
            <Text style={{ color: c.primaryButtonText, fontWeight: '700' }}>Edit document</Text>
          </Pressable>
          <Pressable
            onPress={() => setExportOpen(true)}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                borderColor: c.border,
                backgroundColor: c.surface,
                opacity: pressed ? 0.88 : 1,
              },
            ]}>
            <FontAwesome name="download" size={16} color={c.tint} />
            <Text style={{ color: c.tint, fontWeight: '700' }}>Export</Text>
          </Pressable>
          {scan.imageUri ? (
            <Pressable
              onPress={openReanalyze}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  borderColor: c.border,
                  backgroundColor: c.surface,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}>
              <FontAwesome name="refresh" size={16} color={c.tint} />
              <Text style={{ color: c.tint, fontWeight: '700' }}>Run AI again</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
      <ExportDocumentModal
        visible={exportOpen}
        onClose={() => setExportOpen(false)}
        source={scan ? { kind: 'saved', scan } : null}
        colors={c}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { paddingHorizontal: 20, paddingTop: 12 },
  title: { fontSize: 18, fontWeight: '800' },
  backBtn: { marginTop: 16, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1 },
  meta: { fontSize: 13, marginBottom: 12 },
  hero: { width: '100%', height: 200, borderRadius: 16, marginBottom: 12 },
  heroPlaceholder: {
    width: '100%',
    height: 200,
    borderRadius: 16,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readOnlyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 16,
  },
  readOnlyText: { flex: 1, fontSize: 12, lineHeight: 17 },
  blockTitle: { fontSize: 15, fontWeight: '800', marginBottom: 8, marginTop: 8 },
  preBlock: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 16 },
  preText: { fontSize: 14, lineHeight: 22 },
  preTextRaw: { fontSize: 12, lineHeight: 18, fontFamily: 'monospace' },
  webViewWrap: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    height: 420,
  },
  webView: { flex: 1, backgroundColor: 'transparent' },
  actionsRow: { gap: 10, marginTop: 8 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  actionPrimary: { borderWidth: 0 },
});
