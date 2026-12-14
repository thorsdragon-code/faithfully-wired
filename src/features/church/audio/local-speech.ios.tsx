import { Asset } from 'expo-asset';
import { File, FileMode, Paths } from 'expo-file-system';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import WebView from 'react-native-webview';
import { bytesPerSecond, validWave, wavHeaderSize } from './mic-test-port';
import { validateRecordingPath } from './recording-types';
import type { DeviceSpeech } from './transcription';

const expected = '79a1bae4dba107b45e7c5ccde44002a844f38f6e1e32b4f80a2fad89e6c044dd';
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function encode(bytes: Uint8Array) {
  const chunks = [];
  let chunk = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1] ?? 0, c = bytes[i + 2] ?? 0;
    chunk += alphabet[a >> 2] + alphabet[((a & 3) << 4) | (b >> 4)] +
      (i + 1 < bytes.length ? alphabet[((b & 15) << 2) | (c >> 6)] : '=') +
      (i + 2 < bytes.length ? alphabet[c & 63] : '=');
    if (chunk.length >= 8192) { chunks.push(chunk); chunk = ''; }
  }
  return chunks.join('') + chunk;
}

type Pending = { id: number; done: (s: string) => void; reject: () => void };
export function makeLocalSpeech() {
  let uri = '';
  let ready = false;
  let web: WebView<unknown> | null = null;
  let generation = 0;
  let counter = 0;
  let pending: Pending | undefined;
  const listeners = new Set<() => void>();
  function show(next: string) { uri = next; listeners.forEach(fn => fn()); }
  function fail() {
    generation++;
    pending?.reject();
    ready = false;
    show('');
  }
  function waitForMessage(id: number, start: () => void) {
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(fail, 120000);
      const finish = () => { clearTimeout(timer); pending = undefined; };
      pending = { id, done: value => { finish(); resolve(value); },
        reject: () => { finish(); reject(new Error('Local speech unavailable.')); } };
      try { start(); } catch { fail(); }
    });
  }
  const speech: DeviceSpeech = {
    availability: async () => ready ? 'ready' : 'download',
    async download() {
      if (ready) return;
      const token = generation;
      const model = await Asset.fromModule(require('../../../../assets/offline-english.html')).downloadAsync();
      if (!model.localUri?.startsWith('file://')) throw new Error('No local model.');
      const file = new File(model.localUri);
      if (file.size !== 71577943 || await file.digest('SHA-256') !== expected || generation !== token) {
        throw new Error('Model verification failed.');
      }
      await waitForMessage(0, () => show(file.uri));
    },
    async transcribe(path) {
      const token = generation;
      if (!ready || !web || !validateRecordingPath(path).startsWith('MicTests/')) throw new Error('Unavailable.');
      const file = new File(Paths.document, path);
      const size = file.size;
      const handle = file.open(FileMode.ReadOnly);
      const text: string[] = [];
      try {
        if (!validWave(handle.readBytesSync(wavHeaderSize), size)) throw new Error('Incomplete WAV.');
        let remaining = size - wavHeaderSize;
        while (remaining > 0) {
          const length = remaining <= 24 * bytesPerSecond ? remaining : 20 * bytesPerSecond;
          const pcm = await handle.readBytes(length);
          if (pcm.length !== length || generation !== token || !web) throw new Error('Interrupted.');
          const id = ++counter;
          const chunk = await waitForMessage(id, () => {
            // Only numeric IDs and base64 PCM enter the verified local page.
            web!.injectJavaScript('window.transcribe("' + encode(pcm) + '").then(text=>window.ReactNativeWebView.postMessage(JSON.stringify({type:"text",id:' +
              id + ',text}))).catch(()=>window.ReactNativeWebView.postMessage(JSON.stringify({type:"error",id:' + id + '}))); true;');
          });
          if (generation !== token) throw new Error('Interrupted.');
          if (chunk.trim()) text.push(chunk.trim());
          remaining -= length;
        }
        return text.join(' ');
      } finally { handle.close(); }
    },
    async cancel() {
      generation++;
      if (pending?.id) pending.reject();
    },
  };
  return {
    ...speech, fail, uri: () => uri,
    attach: (instance: WebView<unknown> | null) => { web = instance; },
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    message(data: string) {
      if (!pending) return;
      try {
        const response = JSON.parse(data);
        if (response.type === 'ready' && pending.id === 0) {
          ready = true;
          pending.done('');
        } else if (response.type === 'text' && pending.id !== 0 && response.id === pending.id &&
          typeof response.text === 'string' && response.text.length < 12000) {
          pending.done(response.text);
        } else if (response.type === 'error' && (!response.id || response.id === pending.id)) fail();
      } catch { fail(); }
    },
  };
}

const normalize = (uri: string) => uri.replace('file:///private/var/', 'file:///var/');
export function LocalSpeech({ bridge }: { bridge: ReturnType<typeof makeLocalSpeech> }) {
  const uri = useSyncExternalStore(bridge.subscribe, bridge.uri);
  useEffect(() => () => bridge.fail(), [bridge]);
  const attach = useCallback((instance: WebView<unknown> | null) => bridge.attach(instance), [bridge]);
  if (!uri) return null;
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ position: 'absolute', height: 2, width: 2, opacity: 0.01 }}>
    <WebView<unknown> ref={attach} source={{ uri }} allowingReadAccessToURL={uri} incognito
      webviewDebuggingEnabled={false} originWhitelist={['*']} javaScriptCanOpenWindowsAutomatically={false}
      onShouldStartLoadWithRequest={request => normalize(request.url) === normalize(uri)}
      onMessage={e => bridge.message(e.nativeEvent.data)} onError={bridge.fail}
      onContentProcessDidTerminate={bridge.fail} />
  </View>;
}
