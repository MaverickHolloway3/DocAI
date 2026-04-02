import FontAwesome from '@expo/vector-icons/FontAwesome';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { DocumentScanOutput } from '@/components/scan/DocumentScanOutput';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { readImageAsBase64 } from '@/services/imageBase64';
import { isOpenAiConfigured, scanDocumentWithOpenAI } from '@/services/openaiDocumentScan';
import { saveScan } from '@/services/scansStorage';
import type { DocumentScanResult } from '@/types/documentScan';
import { htmlToPlainText, plainTextToEditorHtml } from '@/utils/documentHtml';

export default function ScanPreviewScreen() {
  const { uri: uriParam } = useLocalSearchParams<{ uri?: string }>();
  const imageUri = useMemo(() => {
    if (!uriParam || typeof uriParam !== 'string') return '';
    try {
      return decodeURIComponent(uriParam);
    } catch {
      return uriParam;
    }
  }, [uriParam]);

  const scheme = useColorScheme() ?? 'light';
  const c = Colors[scheme];
  const insets = useSafeAreaInsets();
  const configured = isOpenAiConfigured();

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DocumentScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [documentHtml, setDocumentHtml] = useState('');
  const [rawDraft, setRawDraft] = useState('');
  const [editorResetToken, setEditorResetToken] = useState(0);

  const runScan = useCallback(async () => {
    if (!imageUri) {
      setError('No image to analyze.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { base64, mimeType } = await readImageAsBase64(imageUri);
      const out = await scanDocumentWithOpenAI(base64, mimeType);
      setResult(out);
      setDocumentHtml(plainTextToEditorHtml(out.formattedText));
      setRawDraft(out.rawTranscription);
      setEditorResetToken((t) => t + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Scan failed.');
    } finally {
      setLoading(false);
    }
  }, [imageUri]);

  const onSave = useCallback(async () => {
    if (!result) return;
    try {
      const plainFormatted = htmlToPlainText(documentHtml);
      const merged: DocumentScanResult = {
        ...result,
        formattedText: plainFormatted,
        rawTranscription: rawDraft,
      };
      await saveScan({
        sourceImageUri: imageUri,
        result: merged,
        editedFormattedText: plainFormatted,
        documentHtml,
      });
      Alert.alert('Saved', 'Scan stored in History.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert('Save failed', e instanceof Error ? e.message : 'Unknown error');
    }
  }, [result, documentHtml, rawDraft, imageUri]);

  const onDiscard = useCallback(() => {
    if (result || documentHtml.trim() || rawDraft) {
      Alert.alert('Discard?', 'Your analysis will be lost unless you save.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => router.back() },
      ]);
      return;
    }
    router.back();
  }, [result, documentHtml, rawDraft]);

  if (!imageUri) {
    return (
      <View style={[styles.centered, { backgroundColor: c.background, padding: 24 }]}>
        <Stack.Screen options={{ title: 'AI scan' }} />
        <Text style={[styles.errTitle, { color: c.text }]}>No image</Text>
        <Text style={{ color: c.textSecondary, textAlign: 'center', marginTop: 8 }}>
          Go back and capture or import a photo first.
        </Text>
        <Pressable onPress={() => router.back()} style={[styles.btnGhost, { borderColor: c.tint, marginTop: 20 }]}>
          <Text style={{ color: c.tint, fontWeight: '700' }}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={insets.top + 48}>
      <Stack.Screen options={{ title: 'Review scan', headerBackTitle: 'Back' }} />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: 12,
            paddingBottom: 28 + insets.bottom,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {!configured ? (
          <View style={[styles.banner, { backgroundColor: c.accentSoft, borderColor: c.accentBorder }]}>
            <FontAwesome name="exclamation-triangle" size={16} color={c.tint} />
            <Text style={[styles.bannerText, { color: c.text }]}>
              Set EXPO_PUBLIC_OPENAI_API_KEY in a root .env file and restart Expo. Never commit API keys to git.
            </Text>
          </View>
        ) : null}

        <Image source={{ uri: imageUri }} style={styles.hero} resizeMode="cover" />

        {!result ? (
          <Pressable
            onPress={runScan}
            disabled={loading || !configured}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: c.tint, opacity: pressed ? 0.9 : loading || !configured ? 0.55 : 1 },
            ]}>
            {loading ? (
              <ActivityIndicator color={c.primaryButtonText} />
            ) : (
              <>
                <FontAwesome name="bolt" size={18} color={c.primaryButtonText} />
                <Text style={[styles.primaryBtnText, { color: c.primaryButtonText }]}>
                  Analyze with AI
                </Text>
              </>
            )}
          </Pressable>
        ) : null}

        {error ? (
          <View style={[styles.errorBox, { borderColor: '#f87171', backgroundColor: scheme === 'dark' ? '#450a0a' : '#fef2f2' }]}>
            <Text style={{ color: scheme === 'dark' ? '#fecaca' : '#991b1b' }}>{error}</Text>
            <Pressable onPress={runScan} style={styles.retryBtn}>
              <Text style={{ color: c.tint, fontWeight: '700' }}>Try again</Text>
            </Pressable>
          </View>
        ) : null}

        {result ? (
          <>
            <Text style={[styles.blockTitle, { color: c.text }]}>Structured output</Text>
            <DocumentScanOutput result={result} colors={c} isDark={scheme === 'dark'} />

            <Text style={[styles.blockTitle, { color: c.text, marginTop: 8 }]}>Formatted document</Text>
            <Text style={[styles.hint, { color: c.textMuted }]}>
              Edit with Word-style tools: headings, lists, bold, alignment, links, and images. Plain text is kept in sync for search.
            </Text>
            <DocumentWordEditor
              scheme={scheme}
              initialHtml={documentHtml}
              onHtmlChange={setDocumentHtml}
              resetToken={editorResetToken}
              editorMinHeight={320}
              placeholder="Edit formatted document…"
            />

            <Text style={[styles.blockTitle, { color: c.text }]}>Full transcript</Text>
            <TextInput
              value={rawDraft}
              onChangeText={setRawDraft}
              multiline
              scrollEnabled
              style={[
                styles.textArea,
                styles.textAreaRaw,
                {
                  color: c.textSecondary,
                  backgroundColor: c.surface,
                  borderColor: c.border,
                },
              ]}
              placeholder="Raw transcription…"
              placeholderTextColor={c.textMuted}
            />

            <View style={styles.actions}>
              <Pressable
                onPress={onDiscard}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  { borderColor: c.border, backgroundColor: c.surface, opacity: pressed ? 0.85 : 1 },
                ]}>
                <Text style={{ color: c.text, fontWeight: '700' }}>Discard</Text>
              </Pressable>
              <Pressable
                onPress={onSave}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  styles.saveBtn,
                  { backgroundColor: c.tint, opacity: pressed ? 0.9 : 1 },
                ]}>
                <FontAwesome name="save" size={16} color={c.primaryButtonText} />
                <Text style={{ color: c.primaryButtonText, fontWeight: '700' }}>Save to history</Text>
              </Pressable>
            </View>
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errTitle: { fontSize: 20, fontWeight: '800' },
  hero: {
    width: '100%',
    height: 200,
    borderRadius: 16,
    backgroundColor: '#e2e8f0',
    marginBottom: 16,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  bannerText: { flex: 1, fontSize: 13, lineHeight: 18 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 14,
    marginBottom: 16,
  },
  primaryBtnText: { fontSize: 16, fontWeight: '800' },
  errorBox: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    gap: 10,
  },
  retryBtn: { alignSelf: 'flex-start' },
  blockTitle: { fontSize: 15, fontWeight: '800', marginBottom: 8 },
  hint: { fontSize: 12, lineHeight: 17, marginBottom: 8 },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    lineHeight: 21,
    minHeight: 160,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  textAreaRaw: { minHeight: 120, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 12 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  saveBtn: { borderWidth: 0 },
  btnGhost: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1 },
});
