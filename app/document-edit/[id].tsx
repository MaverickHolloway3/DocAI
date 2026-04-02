import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DocumentWordEditor } from '@/components/editor/DocumentWordEditor';
import { ExportDocumentModal } from '@/components/export/ExportDocumentModal';
import { PinUnlockGate } from '@/components/pin/PinUnlockGate';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { usePinUnlock } from '@/contexts/PinUnlockContext';
import { scanIsPinProtected } from '@/services/scanPin';
import {
  getScan,
  updateScanDocument,
  type SavedScan,
} from '@/services/scansStorage';
import { htmlToPlainText, plainTextToEditorHtml } from '@/utils/documentHtml';

export default function DocumentEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scheme = useColorScheme() ?? 'light';
  const c = Colors[scheme];
  const insets = useSafeAreaInsets();
  const { isUnlocked, markUnlocked } = usePinUnlock();
  const [scan, setScan] = useState<SavedScan | null | undefined>(undefined);
  const [documentHtml, setDocumentHtml] = useState('');
  const [rawDraft, setRawDraft] = useState('');
  const [resetToken, setResetToken] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!id) {
        setScan(null);
        return;
      }
      const s = await getScan(id);
      if (!alive) return;
      if (!s) {
        setScan(null);
        return;
      }
      setScan(s);
      const html =
        s.documentHtml?.trim() ||
        plainTextToEditorHtml(s.editedFormattedText || s.result.formattedText || '');
      setDocumentHtml(html);
      setRawDraft(s.result.rawTranscription);
      setResetToken((t) => t + 1);
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  const save = useCallback(async () => {
    if (!scan) return;
    const plain = htmlToPlainText(documentHtml);
    const merged = {
      ...scan.result,
      formattedText: plain,
      rawTranscription: rawDraft,
    };
    const ok = await updateScanDocument(scan.id, {
      documentHtml,
      editedFormattedText: plain,
      result: merged,
    });
    if (ok) {
      Alert.alert('Saved', 'Document updated.', [{ text: 'OK', onPress: () => router.back() }]);
    } else {
      Alert.alert('Save failed', 'Could not update this scan.');
    }
  }, [scan, documentHtml, rawDraft]);

  if (scan === undefined) {
    return (
      <View style={[styles.center, { backgroundColor: c.background }]}>
        <Stack.Screen options={{ title: 'Edit document' }} />
        <ActivityIndicator color={c.tint} size="large" />
      </View>
    );
  }

  if (scan === null) {
    return (
      <View style={[styles.center, { backgroundColor: c.background, padding: 24 }]}>
        <Stack.Screen options={{ title: 'Edit document' }} />
        <Text style={{ color: c.text, fontWeight: '700' }}>Not found</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: c.tint, fontWeight: '700' }}>Go back</Text>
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
          title="PIN required to edit"
          onUnlocked={() => markUnlocked(scan.id)}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={insets.top + 48}>
      <Stack.Screen options={{ title: 'Edit document' }} />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 24 + insets.bottom },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <Text style={[styles.hint, { color: c.textSecondary }]}>
          Use the toolbars for styles like in Word: headings, lists, alignment, bold, links, and images.
        </Text>
        <DocumentWordEditor
          scheme={scheme}
          initialHtml={documentHtml}
          onHtmlChange={setDocumentHtml}
          resetToken={resetToken}
          editorMinHeight={340}
        />
        <Text style={[styles.blockTitle, { color: c.text }]}>Full transcript</Text>
        <TextInput
          multiline
          value={rawDraft}
          onChangeText={setRawDraft}
          style={[
            styles.raw,
            {
              color: c.textSecondary,
              backgroundColor: c.surface,
              borderColor: c.border,
            },
          ]}
          placeholder="Raw transcription…"
          placeholderTextColor={c.textMuted}
        />
        <Pressable
          onPress={() => setExportOpen(true)}
          style={({ pressed }) => [
            styles.exportBtn,
            {
              borderColor: c.border,
              backgroundColor: c.surface,
              opacity: pressed ? 0.88 : 1,
            },
          ]}>
          <FontAwesome name="download" size={18} color={c.tint} />
          <Text style={{ color: c.tint, fontWeight: '800' }}>Export (unsaved changes included)</Text>
        </Pressable>
        <Pressable
          onPress={save}
          style={({ pressed }) => [
            styles.saveFooter,
            { backgroundColor: c.tint, opacity: pressed ? 0.9 : 1 },
          ]}>
          <FontAwesome name="save" size={18} color={c.primaryButtonText} />
          <Text style={{ color: c.primaryButtonText, fontWeight: '800' }}>Save changes</Text>
        </Pressable>
      </ScrollView>
      <ExportDocumentModal
        visible={exportOpen}
        onClose={() => setExportOpen(false)}
        source={
          scan
            ? {
                kind: 'draft',
                scan,
                documentHtml,
                rawTranscription: rawDraft,
              }
            : null
        }
        colors={c}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { paddingHorizontal: 16, paddingTop: 12 },
  hint: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
  blockTitle: { fontSize: 15, fontWeight: '800', marginBottom: 8 },
  raw: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    minHeight: 120,
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  saveFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 14,
  },
});
