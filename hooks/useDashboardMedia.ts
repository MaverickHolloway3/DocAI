import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

export type DashboardMediaBusy = 'camera' | 'gallery' | 'import' | null;

function alertError(title: string, error: unknown) {
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  Alert.alert(title, message);
}

export function useDashboardMedia() {
  const [busy, setBusy] = useState<DashboardMediaBusy>(null);
  const [lastImageUri, setLastImageUri] = useState<string | null>(null);

  const openCamera = useCallback(async () => {
    try {
      setBusy('camera');
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) {
        Alert.alert('Camera', 'Camera access is needed to scan documents. You can enable it in system settings.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      setLastImageUri(asset.uri);
    } catch (e) {
      alertError('Camera', e);
    } finally {
      setBusy(null);
    }
  }, []);

  const openGallery = useCallback(async () => {
    try {
      setBusy('gallery');
      const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!granted) {
        Alert.alert('Photos', 'Photo library access is needed to import images.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.85,
      });
      if (result.canceled || !result.assets?.length) return;
      const first = result.assets[0];
      setLastImageUri(first.uri);
    } catch (e) {
      alertError('Gallery', e);
    } finally {
      setBusy(null);
    }
  }, []);

  const importDocuments = useCallback(async () => {
    try {
      setBusy('import');
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const firstImage = result.assets.find((a) => a.mimeType?.startsWith('image/'));
      if (firstImage) setLastImageUri(firstImage.uri);
      else setLastImageUri(null);
      if (!firstImage) {
        Alert.alert(
          'PDF or non-image file',
          'AI vision scan works with images. Import a photo or screenshot of your document, or use the camera.',
        );
      }
    } catch (e) {
      alertError('Import', e);
    } finally {
      setBusy(null);
    }
  }, []);

  const clearPreview = useCallback(() => setLastImageUri(null), []);

  return { busy, lastImageUri, openCamera, openGallery, importDocuments, clearPreview };
}
