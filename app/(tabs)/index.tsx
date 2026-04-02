import FontAwesome from '@expo/vector-icons/FontAwesome';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { useDashboardMedia } from '@/hooks/useDashboardMedia';
import { isOpenAiConfigured } from '@/services/openaiDocumentScan';
import { scanIsPinProtected } from '@/services/scanPin';
import { listScans, type SavedScan } from '@/services/scansStorage';

function formatSavedMeta(createdAt: number) {
  try {
    return new Date(createdAt).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return '';
  }
}

export default function DashboardScreen() {
  const scheme = useColorScheme() ?? 'light';
  const c = Colors[scheme];
  const insets = useSafeAreaInsets();
  const [recent, setRecent] = useState<SavedScan[]>([]);
  const { busy, lastImageUri, openCamera, openGallery, importDocuments, clearPreview } =
    useDashboardMedia();

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      listScans().then((items) => {
        if (alive) setRecent(items.slice(0, 5));
      });
      return () => {
        alive = false;
      };
    }, []),
  );
  const cameraBusy = busy === 'camera';
  const galleryBusy = busy === 'gallery';
  const importBusy = busy === 'import';
  const anyBusy = busy !== null;

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: 24 + insets.bottom + 64,
          },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.eyebrow, { color: c.textMuted }]}>DocAI</Text>
            <Text style={[styles.title, { color: c.text }]}>Document scanner</Text>
            <Text style={[styles.subtitle, { color: c.textSecondary }]}>
              Capture, organize, and find your files
            </Text>
          </View>
          <View style={[styles.logoMark, { backgroundColor: c.accentSoft, borderColor: c.accentBorder }]}>
            <FontAwesome name="file-text-o" size={26} color={c.tint} />
          </View>
        </View>

        <Pressable
          onPress={openCamera}
          disabled={anyBusy}
          style={({ pressed }) => [
            styles.scanCard,
            {
              backgroundColor: c.tint,
              opacity: anyBusy && !cameraBusy ? 0.75 : cameraBusy ? 0.88 : pressed ? 0.92 : 1,
            },
          ]}>
          <View style={styles.scanCardInner}>
            <View style={styles.scanIconWrap}>
              {cameraBusy ? (
                <ActivityIndicator color={c.primaryButtonText} />
              ) : (
                <FontAwesome name="camera" size={28} color={c.primaryButtonText} />
              )}
            </View>
            <View style={styles.scanTextCol}>
              <Text style={[styles.scanTitle, { color: c.primaryButtonText }]}>
                Scan document
              </Text>
              <Text style={[styles.scanHint, { color: c.primaryButtonText, opacity: 0.85 }]}>
                {lastImageUri ? 'Open camera again to replace the preview below' : 'Take a photo with your camera'}
              </Text>
            </View>
            <FontAwesome name="chevron-right" size={16} color={c.primaryButtonText} style={{ opacity: 0.8 }} />
          </View>
        </Pressable>

        {lastImageUri ? (
          <View style={[styles.previewBanner, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Image source={{ uri: lastImageUri }} style={styles.previewImage} resizeMode="cover" />
            <View style={styles.previewMeta}>
              <Text style={[styles.previewLabel, { color: c.text }]}>Latest image</Text>
              <Text style={[styles.previewSub, { color: c.textSecondary }]}>
                Used for the next scan step
              </Text>
            </View>
            <Pressable
              onPress={clearPreview}
              hitSlop={12}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <FontAwesome name="times-circle" size={22} color={c.textMuted} />
            </Pressable>
          </View>
        ) : null}

        {lastImageUri ? (
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/scan-preview',
                params: { uri: encodeURIComponent(lastImageUri) },
              })
            }
            disabled={anyBusy}
            style={({ pressed }) => [
              styles.analyzeBtn,
              {
                borderColor: c.tint,
                backgroundColor: c.surface,
                opacity: anyBusy ? 0.55 : pressed ? 0.88 : 1,
              },
            ]}>
            <FontAwesome name="bolt" size={18} color={c.tint} />
            <Text style={[styles.analyzeBtnText, { color: c.tint }]}>Analyze & extract text (AI)</Text>
            <FontAwesome name="chevron-right" size={14} color={c.tint} />
          </Pressable>
        ) : null}

        {!isOpenAiConfigured() ? (
          <Text style={[styles.keyHint, { color: c.textMuted }]}>
            Add EXPO_PUBLIC_OPENAI_API_KEY to a .env file in the project root, then restart Expo.
          </Text>
        ) : null}

        <View style={styles.row2}>
          <Pressable
            onPress={importDocuments}
            disabled={anyBusy}
            style={({ pressed }) => [
              styles.secondaryCard,
              {
                backgroundColor: c.surface,
                borderColor: c.border,
                opacity: anyBusy && !importBusy ? 0.65 : pressed ? 0.9 : 1,
              },
            ]}>
            {importBusy ? (
              <ActivityIndicator color={c.tint} style={{ marginTop: 2 }} />
            ) : (
              <FontAwesome name="folder-open-o" size={22} color={c.tint} />
            )}
            <Text style={[styles.secondaryTitle, { color: c.text }]}>Import</Text>
            <Text style={[styles.secondaryMeta, { color: c.textSecondary }]}>
              PDF & images from files
            </Text>
          </Pressable>
          <Pressable
            onPress={openGallery}
            disabled={anyBusy}
            style={({ pressed }) => [
              styles.secondaryCard,
              {
                backgroundColor: c.surface,
                borderColor: c.border,
                opacity: anyBusy && !galleryBusy ? 0.65 : pressed ? 0.9 : 1,
              },
            ]}>
            {galleryBusy ? (
              <ActivityIndicator color={c.tint} style={{ marginTop: 2 }} />
            ) : (
              <FontAwesome name="picture-o" size={22} color={c.tint} />
            )}
            <Text style={[styles.secondaryTitle, { color: c.text }]}>Gallery</Text>
            <Text style={[styles.secondaryMeta, { color: c.textSecondary }]}>From photos</Text>
          </Pressable>
        </View>

        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: c.text }]}>Recent scans</Text>
          <Pressable onPress={() => router.push('/(tabs)/two')} hitSlop={8}>
            <Text style={[styles.sectionLink, { color: c.tint }]}>View all</Text>
          </Pressable>
        </View>

        {recent.length === 0 ? (
          <Text style={[styles.emptyRecent, { color: c.textSecondary }]}>
            No saved scans yet. Run AI analysis and tap Save to history.
          </Text>
        ) : (
          recent.map((item) => (
            <Pressable
              key={item.id}
              onPress={() =>
                router.push({ pathname: '/saved-scan/[id]', params: { id: item.id } })
              }
              style={({ pressed }) => [
                styles.recentRow,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  opacity: pressed ? 0.92 : 1,
                },
              ]}>
              <View style={[styles.thumb, { backgroundColor: c.thumbnailBg }]}>
                {item.imageUri ? (
                  <Image source={{ uri: item.imageUri }} style={styles.thumbImage} resizeMode="cover" />
                ) : (
                  <FontAwesome name="file-text-o" size={20} color={c.textMuted} />
                )}
                <View style={[styles.typeBadge, { backgroundColor: c.background }]}>
                  <Text style={[styles.typeBadgeText, { color: c.textSecondary }]} numberOfLines={1}>
                    {item.documentType}
                  </Text>
                </View>
                {scanIsPinProtected(item) ? (
                  <View style={[styles.thumbLock, { backgroundColor: c.accentSoft }]}>
                    <FontAwesome name="lock" size={12} color={c.tint} />
                  </View>
                ) : null}
              </View>
              <View style={styles.recentText}>
                <Text style={[styles.recentTitle, { color: c.text }]} numberOfLines={1}>
                  {item.summary}
                </Text>
                <Text style={[styles.recentMeta, { color: c.textSecondary }]}>
                  {formatSavedMeta(item.createdAt)}
                </Text>
              </View>
              <FontAwesome name="angle-right" size={18} color={c.textMuted} />
            </Pressable>
          ))
        )}

        <View style={[styles.tipCard, { backgroundColor: c.accentSoft, borderColor: c.accentBorder }]}>
          <FontAwesome name="lightbulb-o" size={20} color={c.tint} />
          <View style={styles.tipText}>
            <Text style={[styles.tipTitle, { color: c.text }]}>Tip</Text>
            <Text style={[styles.tipBody, { color: c.textSecondary }]}>
              Hold steady and fill the frame for sharper text when you scan.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 22,
  },
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' },
  title: { fontSize: 26, fontWeight: '800', marginTop: 4, letterSpacing: -0.5 },
  subtitle: { fontSize: 15, marginTop: 6, lineHeight: 21 },
  logoMark: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanCard: {
    borderRadius: 18,
    paddingVertical: 20,
    paddingHorizontal: 18,
    marginBottom: 14,
    shadowColor: '#0d9488',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
  },
  scanCardInner: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  scanIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanTextCol: { flex: 1 },
  scanTitle: { fontSize: 18, fontWeight: '700' },
  scanHint: { fontSize: 13, marginTop: 4 },
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    marginBottom: 14,
    gap: 12,
  },
  previewImage: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
  },
  previewMeta: { flex: 1, minWidth: 0 },
  previewLabel: { fontSize: 15, fontWeight: '600' },
  previewSub: { fontSize: 12, marginTop: 2 },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 2,
    marginBottom: 10,
  },
  analyzeBtnText: { fontSize: 15, fontWeight: '800', flex: 1 },
  keyHint: { fontSize: 12, lineHeight: 17, marginBottom: 14, paddingHorizontal: 4 },
  row2: { flexDirection: 'row', gap: 12, marginBottom: 28 },
  secondaryCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    minHeight: 108,
  },
  secondaryTitle: { fontSize: 16, fontWeight: '700', marginTop: 10 },
  secondaryMeta: { fontSize: 13, marginTop: 4 },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  sectionLink: { fontSize: 14, fontWeight: '600' },
  emptyRecent: { fontSize: 14, lineHeight: 20, marginBottom: 12, paddingVertical: 8 },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
    gap: 12,
  },
  thumb: {
    width: 52,
    height: 64,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImage: { width: '100%', height: '100%' },
  typeBadge: {
    position: 'absolute',
    bottom: 2,
    left: 2,
    right: 2,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
  },
  typeBadgeText: { fontSize: 8, fontWeight: '700', textAlign: 'center' },
  thumbLock: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentText: { flex: 1, minWidth: 0 },
  recentTitle: { fontSize: 15, fontWeight: '600' },
  recentMeta: { fontSize: 13, marginTop: 3 },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 18,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  tipText: { flex: 1 },
  tipTitle: { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  tipBody: { fontSize: 13, lineHeight: 19 },
});
