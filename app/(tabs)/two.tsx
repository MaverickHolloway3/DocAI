import FontAwesome from '@expo/vector-icons/FontAwesome';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RemovePinModal } from '@/components/pin/RemovePinModal';
import { SetPinModal } from '@/components/pin/SetPinModal';
import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { usePinUnlock } from '@/contexts/PinUnlockContext';
import { scanIsPinProtected } from '@/services/scanPin';
import {
  clearPinsForScanIdsWithPin,
  listScans,
  resolveScanPlain,
  setPinsForScanIds,
  type SavedScan,
} from '@/services/scansStorage';

const FILTERS = ['All', 'Passport', 'Receipt', 'Invoice', 'Other'] as const;

function formatWhen(ts: number) {
  try {
    return new Date(ts).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return '';
  }
}

function matchesFilter(scan: SavedScan, filter: (typeof FILTERS)[number]): boolean {
  if (filter === 'All') return true;
  const t = scan.layout.toLowerCase();
  const dt = scan.documentType.toLowerCase();
  if (filter === 'Passport') return t === 'passport' || dt.includes('passport');
  if (filter === 'Receipt') return t === 'receipt' || dt.includes('receipt');
  if (filter === 'Invoice') return t === 'invoice' || dt.includes('invoice');
  return !['passport', 'receipt', 'invoice'].some(
    (k) => t === k || dt.includes(k),
  );
}

export default function HistoryScreen() {
  const scheme = useColorScheme() ?? 'light';
  const c = Colors[scheme];
  const insets = useSafeAreaInsets();
  const { forgetUnlock } = usePinUnlock();
  const [activeFilter, setActiveFilter] = useState<(typeof FILTERS)[number]>('All');
  const [query, setQuery] = useState('');
  const [scans, setScans] = useState<SavedScan[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [setPinOpen, setSetPinOpen] = useState(false);
  const [removePinOpen, setRemovePinOpen] = useState(false);

  const refresh = useCallback(() => {
    listScans().then(setScans);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      listScans().then((items) => {
        if (alive) setScans(items);
      });
      return () => {
        alive = false;
      };
    }, []),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scans.filter((s) => {
      if (!matchesFilter(s, activeFilter)) return false;
      if (!q) return true;
      const hay = `${s.summary} ${s.documentType} ${s.layout} ${resolveScanPlain(s)} ${s.result.rawTranscription}`.toLowerCase();
      return hay.includes(q);
    });
  }, [scans, activeFilter, query]);

  const selectedProtectedCount = useMemo(() => {
    let n = 0;
    for (const id of selectedIds) {
      const s = scans.find((x) => x.id === id);
      if (s && scanIsPinProtected(s)) n += 1;
    }
    return n;
  }, [selectedIds, scans]);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelectedIds(new Set());
  }, []);

  const onRowPress = useCallback(
    (doc: SavedScan) => {
      if (selectMode) {
        toggleSelect(doc.id);
        return;
      }
      router.push({ pathname: '/saved-scan/[id]', params: { id: doc.id } });
    },
    [selectMode, toggleSelect],
  );

  const applySetPin = useCallback(
    async (pin: string) => {
      const ids = Array.from(selectedIds);
      const ok = await setPinsForScanIds(ids, pin);
      if (!ok) throw new Error('Could not update the selected documents.');
      ids.forEach((id) => forgetUnlock(id));
      refresh();
      exitSelectMode();
    },
    [selectedIds, forgetUnlock, refresh, exitSelectMode],
  );

  const applyRemovePin = useCallback(
    async (pin: string) => {
      const ids = Array.from(selectedIds).filter((id) => {
        const s = scans.find((x) => x.id === id);
        return s && scanIsPinProtected(s);
      });
      const cleared = await clearPinsForScanIdsWithPin(ids, pin);
      cleared.forEach((id) => forgetUnlock(id));
      refresh();
      exitSelectMode();
      return cleared.length;
    },
    [selectedIds, scans, forgetUnlock, refresh, exitSelectMode],
  );

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: selectMode && selectedIds.size > 0 ? 100 + insets.bottom : 24 + insets.bottom + 64,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <Text style={[styles.screenTitle, { color: c.text }]}>History</Text>
        <Text style={[styles.screenSubtitle, { color: c.textSecondary }]}>
          {selectMode
            ? 'Tap documents to select them, then set or remove a PIN lock.'
            : 'Saved AI scans — open any item to review'}
        </Text>

        <View style={[styles.searchWrap, { backgroundColor: c.surface, borderColor: c.border }]}>
          <FontAwesome name="search" size={16} color={c.textMuted} style={styles.searchIcon} />
          <TextInput
            placeholder="Search text, type, summary…"
            placeholderTextColor={c.textMuted}
            style={[styles.searchInput, { color: c.text }]}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            autoCapitalize="none"
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
          style={styles.chipsScroll}>
          {FILTERS.map((label) => {
            const active = activeFilter === label;
            return (
              <Pressable
                key={label}
                onPress={() => setActiveFilter(label)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? c.chipBgActive : c.chipBg,
                    borderColor: active ? c.tint : c.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.chipLabel,
                    { color: active ? c.tint : c.textSecondary, fontWeight: active ? '700' : '600' },
                  ]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.listHeader}>
          <Text style={[styles.listHeaderText, { color: c.textMuted }]}>
            {filtered.length} {filtered.length === 1 ? 'document' : 'documents'}
          </Text>
          <Pressable
            onPress={() => {
              if (selectMode) exitSelectMode();
              else {
                setSelectMode(true);
                setSelectedIds(new Set());
              }
            }}
            hitSlop={8}>
            <Text style={[styles.selectBtn, { color: c.tint }]}>
              {selectMode ? 'Done' : 'Select'}
            </Text>
          </Pressable>
        </View>

        {filtered.length === 0 ? (
          <View style={[styles.emptyBox, { borderColor: c.border, backgroundColor: c.surface }]}>
            <FontAwesome name="inbox" size={36} color={c.textMuted} />
            <Text style={[styles.emptyTitle, { color: c.text }]}>Nothing here yet</Text>
            <Text style={[styles.emptySub, { color: c.textSecondary }]}>
              Save a scan from the Dashboard after running AI analysis.
            </Text>
          </View>
        ) : (
          filtered.map((doc) => {
            const locked = scanIsPinProtected(doc);
            const selected = selectedIds.has(doc.id);
            return (
              <Pressable
                key={doc.id}
                onPress={() => onRowPress(doc)}
                style={({ pressed }) => [
                  styles.docRow,
                  {
                    backgroundColor: c.surface,
                    borderColor: selected && selectMode ? c.tint : c.border,
                    opacity: pressed ? 0.92 : 1,
                  },
                ]}>
                {selectMode ? (
                  <View style={[styles.checkCell, { borderColor: c.border }]}>
                    <FontAwesome
                      name={selected ? 'check-square' : 'square-o'}
                      size={22}
                      color={selected ? c.tint : c.textMuted}
                    />
                  </View>
                ) : null}
                <View style={[styles.docIcon, { backgroundColor: c.accentSoft }]}>
                  <FontAwesome name="file-text-o" size={22} color={c.tint} />
                </View>
                <View style={styles.docBody}>
                  <Text style={[styles.docName, { color: c.text }]} numberOfLines={1}>
                    {doc.summary}
                  </Text>
                  <Text style={[styles.docDate, { color: c.textSecondary }]}>{formatWhen(doc.createdAt)}</Text>
                  <View style={styles.docMetaRow}>
                    <View style={[styles.tagPill, { backgroundColor: c.chipBg }]}>
                      <Text style={[styles.tagPillText, { color: c.textSecondary }]}>{doc.documentType}</Text>
                    </View>
                    <Text style={[styles.pageCount, { color: c.textMuted }]}>{doc.layout}</Text>
                    {locked ? (
                      <View style={[styles.lockedPill, { backgroundColor: c.accentSoft, borderColor: c.accentBorder }]}>
                        <FontAwesome name="lock" size={11} color={c.tint} />
                        <Text style={[styles.lockedPillText, { color: c.tint }]}>Locked</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
                {!selectMode ? (
                  <FontAwesome name="angle-right" size={20} color={c.textMuted} />
                ) : null}
              </Pressable>
            );
          })
        )}

        <View style={[styles.footerNote, { borderTopColor: c.border }]}>
          <FontAwesome name="shield" size={14} color={c.textMuted} />
          <Text style={[styles.footerNoteText, { color: c.textMuted }]}>
            API keys belong in .env — use a backend proxy for production apps.
          </Text>
        </View>
      </ScrollView>

      {selectMode && selectedIds.size > 0 ? (
        <View
          style={[
            styles.bottomBar,
            {
              backgroundColor: c.surface,
              borderTopColor: c.border,
              paddingBottom: 12 + insets.bottom,
            },
          ]}>
          <Text style={[styles.bottomBarLabel, { color: c.textSecondary }]}>
            {selectedIds.size} selected
          </Text>
          <View style={styles.bottomBarActions}>
            <Pressable
              onPress={() => setSetPinOpen(true)}
              style={({ pressed }) => [
                styles.barBtn,
                styles.barBtnPrimary,
                { backgroundColor: c.tint, opacity: pressed ? 0.9 : 1 },
              ]}>
              <FontAwesome name="lock" size={15} color={c.primaryButtonText} />
              <Text style={[styles.barBtnPrimaryText, { color: c.primaryButtonText }]}>Set PIN</Text>
            </Pressable>
            {selectedProtectedCount > 0 ? (
              <Pressable
                onPress={() => setRemovePinOpen(true)}
                style={({ pressed }) => [
                  styles.barBtn,
                  { borderColor: c.border, backgroundColor: c.background, opacity: pressed ? 0.88 : 1 },
                ]}>
                <FontAwesome name="unlock-alt" size={15} color={c.tint} />
                <Text style={{ color: c.tint, fontWeight: '700' }}>Remove lock</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <SetPinModal
        visible={setPinOpen}
        onClose={() => setSetPinOpen(false)}
        colors={c}
        documentCount={selectedIds.size}
        onSubmitPin={applySetPin}
      />
      <RemovePinModal
        visible={removePinOpen}
        onClose={() => setRemovePinOpen(false)}
        colors={c}
        protectedCount={selectedProtectedCount}
        onSubmitPin={applyRemovePin}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },
  screenTitle: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  screenSubtitle: { fontSize: 15, marginTop: 6, marginBottom: 20, lineHeight: 21 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 48,
    marginBottom: 16,
  },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 10 },
  chipsScroll: { marginHorizontal: -20, marginBottom: 18 },
  chipsRow: { paddingHorizontal: 20, gap: 8, flexDirection: 'row' },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipLabel: { fontSize: 13 },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  listHeaderText: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  selectBtn: { fontSize: 15, fontWeight: '700' },
  emptyBox: {
    alignItems: 'center',
    padding: 28,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
    gap: 8,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', marginTop: 8 },
  emptySub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  checkCell: { width: 36, alignItems: 'center', justifyContent: 'center' },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    gap: 10,
  },
  docIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docBody: { flex: 1, minWidth: 0 },
  docName: { fontSize: 16, fontWeight: '600' },
  docDate: { fontSize: 13, marginTop: 4 },
  docMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  tagPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tagPillText: { fontSize: 11, fontWeight: '600' },
  pageCount: { fontSize: 12, fontWeight: '500', textTransform: 'capitalize' },
  lockedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  lockedPillText: { fontSize: 11, fontWeight: '800' },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
    paddingTop: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerNoteText: { flex: 1, fontSize: 12, lineHeight: 17 },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  bottomBarLabel: { fontSize: 13, fontWeight: '600', marginBottom: 10 },
  bottomBarActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  barBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  barBtnPrimary: { borderWidth: 0 },
  barBtnPrimaryText: { fontWeight: '800' },
});
