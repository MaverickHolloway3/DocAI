import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { PIN_MAX_LEN } from '@/services/scanPin';

type Theme = {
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
  colors: Theme;
  protectedCount: number;
  onSubmitPin: (pin: string) => Promise<number>;
};

export function RemovePinModal({
  visible,
  onClose,
  colors,
  protectedCount,
  onSubmitPin,
}: Props) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = useCallback(() => {
    setPin('');
    setError(null);
    setBusy(false);
  }, []);

  const close = useCallback(() => {
    reset();
    onClose();
  }, [onClose, reset]);

  const submit = useCallback(async () => {
    setError(null);
    const t = pin.trim();
    if (!t) {
      setError('Enter the PIN.');
      return;
    }
    setBusy(true);
    try {
      const removed = await onSubmitPin(t);
      if (removed === 0) {
        setError('PIN did not match any selected locked document.');
        setPin('');
        return;
      }
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }, [pin, onSubmitPin, close]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={busy ? undefined : close}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}>
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: colors.text }]}>Remove PIN lock</Text>
            <Pressable onPress={close} disabled={busy} hitSlop={12}>
              <FontAwesome name="times" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            Enter the PIN for the selected locked documents ({protectedCount} selected). Matching items
            will be unlocked.
          </Text>
          <TextInput
            value={pin}
            onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, PIN_MAX_LEN))}
            placeholder="PIN"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            secureTextEntry
            editable={!busy}
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          />
          {error ? <Text style={styles.err}>{error}</Text> : null}
          <Pressable
            onPress={submit}
            disabled={busy}
            style={({ pressed }) => [
              styles.primary,
              { backgroundColor: colors.tint, opacity: busy ? 0.7 : pressed ? 0.9 : 1 },
            ]}>
            {busy ? (
              <ActivityIndicator color={colors.primaryButtonText} />
            ) : (
              <Text style={[styles.primaryText, { color: colors.primaryButtonText }]}>Remove lock</Text>
            )}
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  card: { borderRadius: 18, borderWidth: 1, padding: 20 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 18, fontWeight: '800', flex: 1, marginRight: 8 },
  sub: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    marginBottom: 12,
  },
  err: { color: '#dc2626', fontSize: 13, marginBottom: 12 },
  primary: { paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  primaryText: { fontSize: 16, fontWeight: '800' },
});
