// Restore the trial's offline page from pinned public dependencies using Node 24 and tar.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const output = new URL('../assets/offline-english.html', import.meta.url);
const expected = '79a1bae4dba107b45e7c5ccde44002a844f38f6e1e32b4f80a2fad89e6c044dd';
const sha256 = data => createHash('sha256').update(data).digest('hex');
const model = 'https://huggingface.co/Xenova/whisper-tiny.en/resolve/79fb389fc764e7c395bd330e9531d9d32ada7049/';
const sources = [
  ['config.json', '37a1073be00d19118c06557896c7c148598f4d8277edc0f5bc07c9f5554839f1'],
  ['generation_config.json', '132c95ba9db45f4498f2eab3fea7c1d6a174005010f8f6b7d20cfd5e9795996b'],
  ['tokenizer_config.json', 'e082c1ad251541bf277967a703252cddd4bb37a71a43737e03d050c22ec08238'],
  ['tokenizer.json', 'c6ee8f089220a5b1188f6426456772572671c6141ae007eecb83c6a8349f5deb'],
  ['preprocessor_config.json', 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d'],
  ['onnx/encoder_model_quantized.onnx', '8cc3c6f8563d1b3fbd2c5af9f64c2bed8b020bc593c402d1ef53b9f08fbf1b90'],
  ['onnx/decoder_model_merged_quantized.onnx', 'dbb2e063b7fbc41d9803b9698f93ecb035c50cbb3fb87b56cb131e4a5eb99059'],
];

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(180000) });
  if (!response.ok) throw Error('Download failed for ' + url + ' (HTTP ' + response.status + ')');
  return Buffer.from(await response.arrayBuffer());
}

if (existsSync(output)) {
  if (sha256(readFileSync(output)) !== expected) throw Error('Unexpected existing page. Check it before replacing it.');
  console.log('Verified the existing speech model.');
  process.exit(0);
}

const archive = await download('https://registry.npmjs.org/@xenova/transformers/-/transformers-2.17.2.tgz');
const integrity = 'lZmHqzrVIkSvZdKZEx7IYY51TK0WDrC8eR0c5IMnBsO8di8are1zzw8BlLhyO2TklZKLN5UffNGs1IJwT6oOqQ==';
if (createHash('sha512').update(archive).digest('base64') !== integrity) throw Error('Unexpected library.');
function extract(file) {
  return execFileSync('tar', ['-xzOf', '-', 'package/dist/' + file],
    { input: archive, maxBuffer: 32 * 1024 * 1024, windowsHide: true });
}
const lib = extract('transformers.min.js').toString('utf8').replace(/\/\/# sourceMappingURL=.*$/mg, '').replace(/<\/script/gi, '<\\/script');
const parts = [];
const put = text => parts.push(text);
put('<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'wasm-unsafe-eval\' \'unsafe-eval\'; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'"></head><body>');
put('<!-- Offline test. Transformers.js 2.17.2 Apache 2.0, ONNX Runtime Web 1.14 MIT, Whisper tiny.en MIT (Xenova quantization). -->');
put('<script>const send=(msg)=>window.ReactNativeWebView?.postMessage(JSON.stringify(msg));window.addEventListener("error",()=>send({type:"error"}));window.addEventListener("unhandledrejection",()=>send({type:"error"}));const files=new Map();const bytes=s=>Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0));const add=(name,n,pos,s)=>{if(!files.has(name))files.set(name,new Uint8Array(n));files.get(name).set(bytes(s),pos);document.currentScript.remove()}; window.fetch=async input=>{const file=String(input).split("/").pop();if(!files.has(file))return new Response("",{status:404});const response=new Response(files.get(file),{headers:{"Content-Type":file.endsWith(".wasm")?"application/wasm":"application/octet-stream"}});return response};</script>');

function embed(name, data) {
  // Limit the size of individual inline scripts for mobile WebKit.
  for (let i = 0; i < data.length; i += 384000) {
    const b64 = data.subarray(i, i + 384000).toString('base64');
    put('<script>add("' + name + '",' + data.length + ',' + i + ',"' + b64 + '")</script>\n');
  }
}
for (const [name, digest] of sources) {
  console.log('Preparing', name);
  const data = await download(model + name);
  if (sha256(data) !== digest) throw Error('Integrity check failed for ' + name);
  embed(name.split('/').pop(), data);
}
embed('ort-wasm-simd.wasm', extract('ort-wasm-simd.wasm'));
put('<script type="module">\n'+lib+'\n');
put([
'const appEnv=__webpack_exports__env;',
'appEnv.allowRemoteModels=false;appEnv.allowLocalModels=true;appEnv.useBrowserCache=false;appEnv.useFSCache=false;',
'Object.assign(appEnv.backends.onnx.wasm,{simd:true,numThreads:1,proxy:false,wasmPaths:"/offline/"});',
'const recognizer=await __webpack_exports__pipeline("automatic-speech-recognition","Xenova/whisper-tiny.en",{quantized:true,local_files_only:true});files.clear();',
'window.transcribe=async (base64)=>{const data=bytes(base64);if(data.length>960000||data.length%2)throw Error("format");',
'const samples=Float32Array.from(new Int16Array(data.buffer),v=>v/32768); let power=0; for(const v of samples) power+=v*v; if(power<samples.length*0.000001)return "";',
'const output=await recognizer(samples,{max_new_tokens:124,do_sample:false,num_beams:1});return output.text.trim()};',
'send({type:"ready"});</script></body></html>'].join('\n'));

const page = Buffer.from(parts.join(''));
if (sha256(page) !== expected) throw Error('Final integrity check failed. No model was written.');
writeFileSync(output, page, { flag: 'wx' });
console.log('Speech model ready. Verified SHA-256', expected);
