// 合成音を生成するユーティリティ
// WAV形式の音声データをBase64で生成

// WAVヘッダーを生成
function createWavHeader(dataLength: number, sampleRate: number, channels: number, bitsPerSample: number): ArrayBuffer {
  const headerLength = 44;
  const buffer = new ArrayBuffer(headerLength);
  const view = new DataView(buffer);

  // RIFF header
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(view, 8, 'WAVE');

  // fmt chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bitsPerSample / 8, true); // byte rate
  view.setUint16(32, channels * bitsPerSample / 8, true); // block align
  view.setUint16(34, bitsPerSample, true);

  // data chunk
  writeString(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  return buffer;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

// ArrayBufferをBase64に変換
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// ぷるん音を生成（短い上昇→下降のサイン波）
export function generatePurunSound(): string {
  const sampleRate = 22050;
  const duration = 0.15; // 150ms
  const samples = Math.floor(sampleRate * duration);
  const buffer = new ArrayBuffer(samples * 2);
  const view = new DataView(buffer);

  for (let i = 0; i < samples; i++) {
    const t = i / sampleRate;
    // 周波数を上昇→下降させる（ぷるん感）
    const freq = 400 + Math.sin(t * Math.PI / duration) * 300;
    // サイン波
    const sample = Math.sin(2 * Math.PI * freq * t);
    // エンベロープ（フェードイン・アウト）
    const envelope = Math.sin(Math.PI * t / duration);
    // 音量調整
    const value = sample * envelope * 0.5;
    // 16bit PCMに変換
    const intValue = Math.max(-32768, Math.min(32767, Math.floor(value * 32767)));
    view.setInt16(i * 2, intValue, true);
  }

  const header = createWavHeader(samples * 2, sampleRate, 1, 16);
  const wavBuffer = new Uint8Array(header.byteLength + buffer.byteLength);
  wavBuffer.set(new Uint8Array(header), 0);
  wavBuffer.set(new Uint8Array(buffer), header.byteLength);

  return 'data:audio/wav;base64,' + arrayBufferToBase64(wavBuffer.buffer);
}

// 吸う音を生成（ホワイトノイズ＋フィルター、フェードイン）
export function generateInhaleSound(): string {
  const sampleRate = 22050;
  const duration = 0.8; // 800ms
  const samples = Math.floor(sampleRate * duration);
  const buffer = new ArrayBuffer(samples * 2);
  const view = new DataView(buffer);

  let prevSample = 0;
  for (let i = 0; i < samples; i++) {
    const t = i / sampleRate;
    // フィルタードノイズ
    const noise = (Math.random() * 2 - 1);
    // ローパスフィルター
    const filtered = prevSample * 0.95 + noise * 0.05;
    prevSample = filtered;
    // エンベロープ（ゆっくりフェードイン）
    const envelope = Math.pow(t / duration, 0.5);
    // 音量調整
    const value = filtered * envelope * 0.3;
    const intValue = Math.max(-32768, Math.min(32767, Math.floor(value * 32767)));
    view.setInt16(i * 2, intValue, true);
  }

  const header = createWavHeader(samples * 2, sampleRate, 1, 16);
  const wavBuffer = new Uint8Array(header.byteLength + buffer.byteLength);
  wavBuffer.set(new Uint8Array(header), 0);
  wavBuffer.set(new Uint8Array(buffer), header.byteLength);

  return 'data:audio/wav;base64,' + arrayBufferToBase64(wavBuffer.buffer);
}

// 吐く音を生成（ホワイトノイズ＋フィルター、フェードアウト）
export function generateExhaleSound(): string {
  const sampleRate = 22050;
  const duration = 1.0; // 1秒
  const samples = Math.floor(sampleRate * duration);
  const buffer = new ArrayBuffer(samples * 2);
  const view = new DataView(buffer);

  let prevSample = 0;
  for (let i = 0; i < samples; i++) {
    const t = i / sampleRate;
    // フィルタードノイズ
    const noise = (Math.random() * 2 - 1);
    // ローパスフィルター（より深い）
    const filtered = prevSample * 0.97 + noise * 0.03;
    prevSample = filtered;
    // エンベロープ（ゆっくりフェードアウト）
    const envelope = Math.pow(1 - t / duration, 0.7);
    // 音量調整
    const value = filtered * envelope * 0.25;
    const intValue = Math.max(-32768, Math.min(32767, Math.floor(value * 32767)));
    view.setInt16(i * 2, intValue, true);
  }

  const header = createWavHeader(samples * 2, sampleRate, 1, 16);
  const wavBuffer = new Uint8Array(header.byteLength + buffer.byteLength);
  wavBuffer.set(new Uint8Array(header), 0);
  wavBuffer.set(new Uint8Array(buffer), header.byteLength);

  return 'data:audio/wav;base64,' + arrayBufferToBase64(wavBuffer.buffer);
}

// 柔らかいベル音（呼吸フェーズ切り替え用）
export function generateSoftBell(frequency: number = 440): string {
  const sampleRate = 22050;
  const duration = 0.3;
  const samples = Math.floor(sampleRate * duration);
  const buffer = new ArrayBuffer(samples * 2);
  const view = new DataView(buffer);

  for (let i = 0; i < samples; i++) {
    const t = i / sampleRate;
    // サイン波 + 倍音
    const fundamental = Math.sin(2 * Math.PI * frequency * t);
    const harmonic1 = Math.sin(2 * Math.PI * frequency * 2 * t) * 0.3;
    const harmonic2 = Math.sin(2 * Math.PI * frequency * 3 * t) * 0.1;
    const wave = fundamental + harmonic1 + harmonic2;
    // 急速減衰エンベロープ
    const envelope = Math.exp(-t * 8);
    const value = wave * envelope * 0.4;
    const intValue = Math.max(-32768, Math.min(32767, Math.floor(value * 32767)));
    view.setInt16(i * 2, intValue, true);
  }

  const header = createWavHeader(samples * 2, sampleRate, 1, 16);
  const wavBuffer = new Uint8Array(header.byteLength + buffer.byteLength);
  wavBuffer.set(new Uint8Array(header), 0);
  wavBuffer.set(new Uint8Array(buffer), header.byteLength);

  return 'data:audio/wav;base64,' + arrayBufferToBase64(wavBuffer.buffer);
}

