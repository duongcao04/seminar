// Web Worker: xử lý ảnh off-thread — hỗ trợ id để track nhiều ảnh cùng lúc

type Operation = 'filter' | 'sharpen' | 'resize';

interface InMessage {
  type: 'PROCESS';
  id: string;          // id ảnh, để main thread biết kết quả thuộc về ảnh nào
  operation: Operation;
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

// async để dùng await cho delay giả lập
self.onmessage = async (e: MessageEvent<InMessage>) => {
  const { type, id, operation, data, width, height } = e.data;
  if (type !== 'PROCESS') return;

  console.log(`[Worker:${id}] ▶ Bắt đầu: ${operation} — ${width}×${height}px`);

  // ── Giả lập loading nặng (2–4 giây random) ──────────────────────────────
  const delay = 2000 + Math.floor(Math.random() * 2000);
  console.log(`[Worker:${id}] ⏳ Giả lập heavy work: ${delay}ms`);
  self.postMessage({ type: 'STATUS', id, message: `Đang load nặng… (${(delay / 1000).toFixed(1)}s)` });

  await new Promise<void>(r => setTimeout(r, delay));
  // Nếu worker bị terminate() trong lúc await, code dưới sẽ không chạy nữa

  // ── Xử lý thực sự ────────────────────────────────────────────────────────
  console.log(`[Worker:${id}] 🔧 Áp dụng ${operation}...`);
  self.postMessage({ type: 'STATUS', id, message: `Áp dụng ${opLabel(operation)}…` });

  let result: { data: Uint8ClampedArray; width: number; height: number };
  if (operation === 'filter')       result = applyGrayscale(data, width, height);
  else if (operation === 'sharpen') result = applySharpen(data, width, height);
  else                              result = applyResize(data, width, height, 0.5);

  console.log(`[Worker:${id}] ✔ Xong — output ${result.width}×${result.height}px`);

  // Transfer buffer: zero-copy, worker không dùng nữa
  self.postMessage(
    { type: 'DONE', id, operation, data: result.data, width: result.width, height: result.height },
    { transfer: [result.data.buffer] },
  );
};

function opLabel(op: Operation) {
  if (op === 'filter')  return 'Lọc màu';
  if (op === 'sharpen') return 'Làm nét';
  return 'Resize 50%';
}

// ── Grayscale: luminance weighted ─────────────────────────────────────────────
function applyGrayscale(data: Uint8ClampedArray, width: number, height: number) {
  const out = new Uint8ClampedArray(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const g = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    out[i] = out[i + 1] = out[i + 2] = g;
    out[i + 3] = data[i + 3];
  }
  return { data: out, width, height };
}

// ── Sharpen: convolution kernel 3×3 ──────────────────────────────────────────
//   0 -1  0
//  -1  5 -1
//   0 -1  0
function applySharpen(data: Uint8ClampedArray, width: number, height: number) {
  const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const nx = Math.min(Math.max(x + kx, 0), width - 1);
            const ny = Math.min(Math.max(y + ky, 0), height - 1);
            sum += data[(ny * width + nx) * 4 + c] * kernel[(ky + 1) * 3 + (kx + 1)];
          }
        }
        out[idx + c] = Math.min(Math.max(sum, 0), 255);
      }
      out[idx + 3] = data[idx + 3];
    }
  }
  return { data: out, width, height };
}

// ── Resize: nearest-neighbor ──────────────────────────────────────────────────
function applyResize(data: Uint8ClampedArray, width: number, height: number, scale: number) {
  const nW = Math.max(1, Math.floor(width * scale));
  const nH = Math.max(1, Math.floor(height * scale));
  const out = new Uint8ClampedArray(nW * nH * 4);
  for (let y = 0; y < nH; y++) {
    for (let x = 0; x < nW; x++) {
      const sx = Math.min(Math.floor(x / scale), width - 1);
      const sy = Math.min(Math.floor(y / scale), height - 1);
      const s = (sy * width + sx) * 4;
      const d = (y * nW + x) * 4;
      out[d] = data[s]; out[d+1] = data[s+1]; out[d+2] = data[s+2]; out[d+3] = data[s+3];
    }
  }
  return { data: out, width: nW, height: nH };
}
