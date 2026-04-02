import FontAwesome from '@expo/vector-icons/FontAwesome';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { SavedScan } from '@/services/scansStorage';
import { verifyScanPin } from '@/services/scanPin';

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
  scan: SavedScan;
  colors: Theme;
  title?: string;
  onUnlocked: () => void;
};

export function PinUnlockGate({ scan, colors, title = 'PIN required', onUnlocked }: Props) {
  const insets = useSafeAreaInsets();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = useCallback(async () => {
    setError(null);
    const trimmed = pin.trim();
    if (!trimmed) {
      setError('Enter your PIN.');
      return;
    }
    setBusy(true);
    try {
      const ok = await verifyScanPin(scan, trimmed);
      if (ok) {
        onUnlocked();
        return;
      }
      setError('Incorrect PIN.');
      setPin('');
    } finally {
      setBusy(false);
    }
  }, [pin, scan, onUnlocked]);

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + 12 }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.iconWrap, { backgroundColor: colors.background }]}>
          <FontAwesome name="lock" size={32} color={colors.tint} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={2}>
          {scan.summary}
        </Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          This document is protected. Enter the PIN to view or edit it.
        </Text>
        <TextInput
          value={pin}
          onChangeText={(t) => {
            setPin(t.replace(/\D/g, '').slice(0, 12));
            setError(null);
          }}
          placeholder="PIN"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={12}
          editable={!busy}
          style={[
            styles.input,
            { color: colors.text, borderColor: error ? '#dc2626' : colors.border, backgroundColor: colors.background },
          ]}
          onSubmitEditing={submit}
        />
        {error ? (
          <Text style={styles.errText} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Pressable
          onPress={submit}
          disabled={busy}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: colors.tint, opacity: busy ? 0.7 : pressed ? 0.9 : 1 },
          ]}>
          {busy ? (
            <ActivityIndicator color={colors.primaryButtonText} />
          ) : (
            <Text style={[styles.primaryBtnText, { color: colors.primaryButtonText }]}>Unlock</Text>
          )}
        </Pressable>
        <Pressable
          onPress={() => router.back()}
          disabled={busy}
          style={({ pressed }) => [styles.ghostBtn, { opacity: pressed ? 0.7 : 1 }]}>
          <Text style={{ color: colors.tint, fontWeight: '700' }}>Go back</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24, justifyContent: 'center' },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'stretch',
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 16,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 20, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  sub: { fontSize: 15, textAlign: 'center', marginBottom: 8 },
  hint: { fontSize: 13, lineHeight: 18, textAlign: 'center', marginBottom: 16 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    letterSpacing: 4,
    textAlign: 'center',
  },
  errText: { color: '#dc2626', fontSize: 13, marginTop: 8, textAlign: 'center' },
  primaryBtn: {
    marginTop: 18,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 16, fontWeight: '800' },
  ghostBtn: { marginTop: 14, paddingVertical: 10, alignItems: 'center' },
});
