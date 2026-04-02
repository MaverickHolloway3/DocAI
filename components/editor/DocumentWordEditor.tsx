import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { RichEditor, RichToolbar, actions } from 'react-native-pell-rich-editor';

import Colors from '@/constants/Colors';
import { htmlToPlainText, plainTextToEditorHtml } from '@/utils/documentHtml';

type Scheme = 'light' | 'dark';

export type DocumentWordEditorHandle = {
  /** Best-effort HTML snapshot (native); on web returns current pseudo-html from plain. */
  getHtmlAsync: () => Promise<string>;
};

type Props = {
  scheme: Scheme;
  initialHtml: string;
  onHtmlChange: (html: string) => void;
  placeholder?: string;
  editorMinHeight?: number;
  editable?: boolean;
  /** Change when a new AI result loads so the native editor remounts. */
  resetToken?: number;
};

const TOOLBAR_A = [
  actions.undo,
  actions.redo,
  actions.setBold,
  actions.setItalic,
  actions.setUnderline,
  actions.setStrikethrough,
  actions.setSubscript,
  actions.setSuperscript,
  actions.insertImage,
  actions.insertLink,
] as const;

const TOOLBAR_B = [
  actions.heading1,
  actions.heading2,
  actions.heading3,
  actions.setParagraph,
  actions.insertBulletsList,
  actions.insertOrderedList,
  actions.alignLeft,
  actions.alignCenter,
  actions.alignRight,
  actions.alignFull,
  actions.indent,
  actions.outdent,
  actions.blockquote,
  actions.code,
  actions.insertLine,
  actions.removeFormat,
] as const;

export function DocumentWordEditor({
  scheme,
  initialHtml,
  onHtmlChange,
  placeholder = 'Edit document…',
  editorMinHeight = 300,
  editable = true,
  resetToken = 0,
}: Props) {
  const c = Colors[scheme];
  const richRef = useRef<RichEditor>(null);
  const htmlRef = useRef(initialHtml);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');

  useEffect(() => {
    htmlRef.current = initialHtml;
  }, [initialHtml]);

  const editorStyle = {
    backgroundColor: c.surface,
    color: c.text,
    caretColor: c.tint,
    placeholderColor: c.textMuted,
    contentCSSText: 'font-size: 16px; line-height: 1.55; padding: 12px; min-height: 200px;',
  };

  const onInsertImage = useCallback(async () => {
    if (!editable) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Photos', 'Allow photo access to insert images.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (picked.canceled || !picked.assets?.length) return;
    const uri = picked.assets[0].uri;
    richRef.current?.insertImage(
      { src: uri },
      'width:100%;max-width:100%;height:auto;border-radius:8px;',
    );
  }, [editable]);

  const applyLink = useCallback(() => {
    const u = linkUrl.trim();
    if (u) richRef.current?.insertLink(u, u);
    setLinkOpen(false);
    setLinkUrl('https://');
  }, [linkUrl]);

  const onInsertLink = useCallback(() => {
    if (!editable) return;
    if (Platform.OS === 'ios') {
      Alert.prompt(
        'Insert link',
        'URL',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Add',
            onPress: (url?: string) => {
              const u = url?.trim();
              if (u) richRef.current?.insertLink(u, u);
            },
          },
        ],
        'plain-text',
        'https://',
      );
    } else {
      setLinkUrl('https://');
      setLinkOpen(true);
    }
  }, [editable]);

  if (Platform.OS === 'web') {
    const plainValue = htmlToPlainText(initialHtml);
    return (
      <View style={[styles.webFallback, { borderColor: c.border, backgroundColor: c.surface }]}>
        <Text style={[styles.webFallbackTitle, { color: c.text }]}>Document editor (plain text on web)</Text>
        <Text style={[styles.webFallbackSub, { color: c.textSecondary }]}>
          Full rich-text formatting (bold, headings, lists, alignment, images) is available in Expo Go on
          iOS and Android.
        </Text>
        <TextInput
          multiline
          editable={editable}
          key={resetToken}
          value={plainValue}
          onChangeText={(t) => onHtmlChange(plainTextToEditorHtml(t))}
          placeholder={placeholder}
          placeholderTextColor={c.textMuted}
          style={[styles.webInput, { color: c.text }]}
        />
      </View>
    );
  }

  return (
    <View style={[styles.wrap, { borderColor: c.border, backgroundColor: c.background }]}>
      <Text style={[styles.label, { color: c.textMuted }]}>Document editor</Text>
      <View
        style={[styles.toolbarRow, { backgroundColor: c.surface, borderColor: c.border }]}>
        <RichToolbar
          editor={richRef as never}
          actions={[...TOOLBAR_A]}
          style={[styles.toolbar, { backgroundColor: c.surface }]}
          flatContainerStyle={styles.toolbarFlat}
          iconTint={c.textSecondary}
          selectedIconTint={c.tint}
          onPressAddImage={onInsertImage}
          onInsertLink={onInsertLink}
        />
      </View>
      <View
        style={[styles.toolbarRow, { backgroundColor: c.surface, borderColor: c.border }]}>
        <RichToolbar
          editor={richRef as never}
          actions={[...TOOLBAR_B]}
          style={[styles.toolbar, { backgroundColor: c.surface }]}
          flatContainerStyle={styles.toolbarFlat}
          iconTint={c.textSecondary}
          selectedIconTint={c.tint}
        />
      </View>
      <RichEditor
        key={`${resetToken}`}
        ref={richRef}
        initialContentHTML={initialHtml}
        onChange={(html) => {
          htmlRef.current = html;
          onHtmlChange(html);
        }}
        placeholder={placeholder}
        editorStyle={editorStyle}
        useContainer
        initialHeight={editorMinHeight}
        style={[styles.editor, { minHeight: editorMinHeight, backgroundColor: c.surface }]}
        disabled={!editable}
        pasteAsPlainText={false}
        autoCapitalize="sentences"
      />

      <Modal visible={linkOpen} transparent animationType="fade">
        <Pressable style={styles.modalBackdrop} onPress={() => setLinkOpen(false)}>
          <Pressable
            style={[styles.modalCard, { backgroundColor: c.surface, borderColor: c.border }]}
            onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, { color: c.text }]}>Insert link</Text>
            <TextInput
              value={linkUrl}
              onChangeText={setLinkUrl}
              autoCapitalize="none"
              keyboardType="url"
              placeholder="https://"
              placeholderTextColor={c.textMuted}
              style={[styles.modalInput, { color: c.text, borderColor: c.border }]}
            />
            <View style={styles.modalActions}>
              <Pressable onPress={() => setLinkOpen(false)} style={styles.modalBtn}>
                <Text style={{ color: c.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={applyLink} style={styles.modalBtn}>
                <Text style={{ color: c.tint, fontWeight: '700' }}>Add</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 16,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 6,
  },
  toolbarRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  toolbar: {
    minHeight: 44,
    borderWidth: 0,
  },
  toolbarFlat: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: 2,
  },
  editor: {
    width: '100%',
  },
  webFallback: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 16,
  },
  webFallbackTitle: { fontSize: 16, fontWeight: '800', marginBottom: 6 },
  webFallbackSub: { fontSize: 13, lineHeight: 18, marginBottom: 10 },
  webInput: {
    minHeight: 220,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', marginBottom: 12 },
  modalInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 16,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 20 },
  modalBtn: { paddingVertical: 8, paddingHorizontal: 4 },
});
