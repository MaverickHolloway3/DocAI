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

import { PIN_MAX_LEN, PIN_MIN_LEN, validatePinFormat } from '@/services/scanPin';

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
  /** How many documents will receive this PIN */
  documentCount: number;
  onSubmitPin: (pin: string) => Promise<void>;
};

export function SetPinModal({
  visible,
  onClose,
  colors,
  documentCount,
  onSubmitPin,
}: Props) {
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = useCallback(() => {
    setPin('');
    setConfirm('');
    setError(null);
    setBusy(false);
  }, []);

  const close = useCallback(() => {
    reset();
    onClose();
  }, [onClose, reset]);

  const submit = useCallback(async () => {
    setError(null);
    const err = validatePinFormat(pin);
    if (err) {
      setError(err);
      return;
    }
    if (pin !== confirm) {
      setError('PINs do not match.');
      return;
    }
    setBusy(true);
    try {
      await onSubmitPin(pin.trim());
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save PIN.');
    } finally {
      setBusy(false);
    }
  }, [pin, confirm, onSubmitPin, close]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={busy ? undefined : close}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}>
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: colors.text }]}>Set PIN</Text>
            <Pressable onPress={close} disabled={busy} hitSlop={12}>
              <FontAwesome name="times" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            {documentCount === 1
              ? 'This document will require this PIN to open.'
              : `${documentCount} documents will use this PIN (each stored separately).`}
          </Text>
          <Text style={[styles.label, { color: colors.textMuted }]}>PIN ({PIN_MIN_LEN}–{PIN_MAX_LEN} digits)</Text>
          <TextInput
            value={pin}
            onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, PIN_MAX_LEN))}
            placeholder="Enter PIN"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            secureTextEntry
            editable={!busy}
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          />
          <Text style={[styles.label, { color: colors.textMuted }]}>Confirm PIN</Text>
          <TextInput
            value={confirm}
            onChangeText={(t) => setConfirm(t.replace(/\D/g, '').slice(0, PIN_MAX_LEN))}
            placeholder="Confirm PIN"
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
              <Text style={[styles.primaryText, { color: colors.primaryButtonText }]}>Protect documents</Text>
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
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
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
