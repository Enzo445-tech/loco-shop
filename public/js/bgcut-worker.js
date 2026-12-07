// Détourage (suppression de l'arrière-plan) dans le navigateur, sans serveur.
// Modèle BiRefNet lite 1024 (licence MIT, version corrigée pour WebGPU : jiabins0303/birefnet-lite-1024-webgpu), exécuté par ONNX Runtime Web 1.31 sur la carte graphique.
// Licences : BiRefNet © 2024 ZhengPeng7 (MIT) ; ONNX Runtime © Microsoft (MIT).
// Le modèle (≈ 115 Mo) est téléchargé une seule fois puis gardé dans le cache du navigateur.
const BASE = '/admin-assets/bg/';
const MODEL = `${BASE}birefnet-lite-1024.onnx`;
const SIZE = 1024;
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
let ort = null, session = null, loading = null, device = 'wasm';

const post = (m) => self.postMessage(m);

async function fetchModel() {
  const cache = await caches.open('loco-bg-v1').catch(() => null);
  const hit = cache && await cache.match(MODEL);
  if (hit) return new Uint8Array(await hit.arrayBuffer());
  const r = await fetch(MODEL);
  if (!r.ok || !r.body) throw new Error(`modèle introuvable (${r.status})`);
  const total = Number(r.headers.get('content-length')) || 0;
  // Une seule copie en mémoire (le modèle fait 115 Mo) : lecture directe dans un tableau de la bonne taille
  const reader = r.body.getReader();
  let buf = new Uint8Array(total || 120e6), got = 0, last = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (got + value.length > buf.length) { const bigger = new Uint8Array(Math.max(buf.length * 1.5, got + value.length)); bigger.set(buf.subarray(0, got)); buf = bigger; }
    buf.set(value, got); got += value.length;
    const now = Date.now();
    if (now - last > 120) { last = now; post({ type: 'progress', stage: 'download', got, total }); }
  }
  if (got !== buf.length) buf = buf.subarray(0, got);
  if (cache) await cache.put(MODEL, new Response(buf, { headers: { 'content-type': 'application/octet-stream' } })).catch(() => {});
  return buf;
}

async function load() {
  if (session) return session;
  if (loading) return loading;
  loading = (async () => {
    // Le modèle (1024 × 1024) a besoin de la carte graphique (WebGPU, calcul en float16) :
    // sur le seul processeur, la mémoire d'un navigateur ne suffit pas.
    const adapter = await self.navigator?.gpu?.requestAdapter?.().catch(() => null);
    if (!adapter) throw new Error('NOGPU');
    if (!adapter.features.has('shader-f16')) throw new Error('NOF16');
    ort = await import(`${BASE}ort.webgpu.min.mjs`);
    ort.env.wasm.wasmPaths = BASE;
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
    const bytes = await fetchModel();
    post({ type: 'progress', stage: 'init' });
    session = await ort.InferenceSession.create(bytes, { executionProviders: ['webgpu'] });
    device = 'webgpu';
    return session;
  })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}

// Conversions float16 <-> float32 (le modèle peut attendre des nombres en float16)
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
function toHalf(v) {
  f32[0] = v; const x = u32[0];
  const sign = (x >> 16) & 0x8000, exp = ((x >> 23) & 0xff) - 127 + 15, man = x & 0x7fffff;
  if (exp <= 0) return sign;
  if (exp >= 31) return sign | 0x7c00;
  return sign | (exp << 10) | (man >> 13);
}
function fromHalf(h) {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 0x1f, m = h & 0x3ff;
  if (e === 0) return s * m * 2 ** -24;
  if (e === 31) return m ? NaN : s * Infinity;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}

async function run(bitmap) {
  const s = await load();
  post({ type: 'progress', stage: 'run', device });
  // Image réduite à 1024 × 1024, normalisée comme à l'entraînement
  const c = new OffscreenCanvas(SIZE, SIZE), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(bitmap, 0, 0, SIZE, SIZE);
  const px = g.getImageData(0, 0, SIZE, SIZE).data, N = SIZE * SIZE;
  const inName = s.inputNames[0];
  const meta = s.inputMetadata?.[0] || s.inputMetadata?.[inName];
  const half = meta?.type === 'float16';
  const data = half ? new Uint16Array(3 * N) : new Float32Array(3 * N);
  for (let i = 0; i < N; i++) {
    for (let ch = 0; ch < 3; ch++) {
      const v = (px[i * 4 + ch] / 255 - MEAN[ch]) / STD[ch];
      data[ch * N + i] = half ? toHalf(v) : v;
    }
  }
  const out = await s.run({ [inName]: new ort.Tensor(half ? 'float16' : 'float32', data, [1, 3, SIZE, SIZE]) });
  // La dernière sortie = masque le plus fin
  const names = s.outputNames, t = out[names[names.length - 1]];
  let raw = t.data;
  if (raw instanceof Uint16Array) raw = Float32Array.from(raw, fromHalf);
  const mask = new Uint8ClampedArray(N);
  // Sortie en logits : sigmoïde (si déjà entre 0 et 1, on garde)
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < N; i += 997) { mn = Math.min(mn, raw[i]); mx = Math.max(mx, raw[i]); }
  const logits = mn < -0.01 || mx > 1.01;
  for (let i = 0; i < N; i++) { const v = logits ? 1 / (1 + Math.exp(-raw[i])) : raw[i]; mask[i] = v * 255; }
  return mask;
}

self.onmessage = async (ev) => {
  const { type, id, bitmap } = ev.data || {};
  try {
    if (type === 'warm') { await load(); post({ type: 'ready', device }); return; }
    if (type === 'run') {
      const mask = await run(bitmap);
      bitmap.close?.();
      post({ type: 'done', id, mask, size: SIZE, device }, [mask.buffer]);
    }
  } catch (e) {
    post({ type: 'error', id, message: String(e?.message || e) });
  }
};
