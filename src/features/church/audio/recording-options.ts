import { AudioQuality, IOSOutputFormat, type RecordingOptions } from 'expo-audio';

// AAC-LC / M4A, mono, 44.1 kHz, target 64 kbit/s (~28.8 MB per hour plus container overhead).
export const sermonRecordingOptions: RecordingOptions = {
  directory: 'document', extension: '.m4a', sampleRate: 44100, numberOfChannels: 1, bitRate: 64000,
  isMeteringEnabled: false,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac', audioSource: 'mic' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.HIGH },
  web: {}, // Browser capture is deliberately not exposed: blob URLs are not durable document storage.
};
