# Image Handle — Flow

## Tổng quan

Trang `/image-handle` cho phép upload nhiều ảnh cùng lúc, mỗi ảnh được xử lý (lọc màu / làm nét / resize) bởi một **Web Worker riêng biệt**, không block UI.

---

## Kiến trúc

```
┌─────────────────────────────────────────────────────┐
│                    Main Thread (UI)                 │
│                                                     │
│  ImageHandlePage                                    │
│  ├── React state:  ImageItem[]  (metadata nhẹ)      │
│  ├── origPixels:   Map<id, pixels>  (ref)           │
│  ├── currPixels:   Map<id, pixels>  (ref)           │
│  └── workersRef:   Map<id, Worker>  (ref)           │
│                                                     │
│  ImageCard × N  →  canvas redraw via useEffect      │
└───────────────────┬─────────────────────────────────┘
                    │  postMessage (copy pixels)
                    ▼
┌─────────────────────────────────────────────────────┐
│               Worker Thread × N                     │
│                                                     │
│  imageWorker.ts                                     │
│  ├── Nhận task: { id, operation, data, w, h }       │
│  ├── Giả lập delay 2–4s  (setTimeout async)         │
│  ├── Xử lý:  Grayscale | Sharpen | Resize           │
│  └── Trả về kết quả (transfer buffer, zero-copy)    │
└───────────────────┬─────────────────────────────────┘
                    │  postMessage (transfer buffer)
                    ▼
           Main Thread nhận DONE → redraw canvas
```

---

## Flow chi tiết

### 1. Upload ảnh

```
User chọn file(s)
        │
        ▼
handleUpload(e)
  └── Array.from(files).forEach(loadFile)
              │
              ▼
        loadFile(file)
          ├── Tạo uid (id ngẫu nhiên)
          ├── createObjectURL → new Image()
          ├── img.onload:
          │     ├── Scale ảnh xuống tối đa 560×400px
          │     ├── Vẽ lên OffscreenCanvas (document.createElement)
          │     ├── getImageData → Uint8ClampedArray (pixels)
          │     ├── origPixels.set(id, pixels)   ← bản gốc
          │     ├── currPixels.set(id, pixels)   ← bản hiển thị
          │     └── setImages([...prev, newItem])
          └── revokeObjectURL
```

### 2. Xử lý ảnh (processImage)

```
User click [Lọc màu | Làm nét | Resize]
        │
        ▼
processImage(id, operation)
  ├── Terminate worker cũ (nếu có)
  ├── new Worker('../workers/imageWorker.ts')
  ├── workersRef.set(id, worker)
  ├── patchImage → status: 'processing'
  │
  ├── worker.postMessage({
  │     type: 'PROCESS', id, operation,
  │     data: new Uint8ClampedArray(origPixels[id])  ← COPY
  │     width, height
  │   })
  │         ← origPixels không bị ảnh hưởng → reset hoạt động bất kỳ lúc
  │
  └── worker.onmessage:
        ├── STATUS  → patchImage({ statusMsg })     ← cập nhật UI khi worker log
        └── DONE    → currPixels.set(id, result)
                      setImages → displayVersion++   ← trigger canvas redraw
```

### 3. Bên trong Worker

```
onmessage (async):
  │
  ├── [LOG] "Bắt đầu: filter — 560×400px"
  │
  ├── postMessage STATUS: "Đang load nặng… (3.2s)"
  ├── await setTimeout(delay)       ← giả lập processing nặng 2–4s
  │         Worker có thể bị terminate() bất kỳ lúc nào trong await này
  │
  ├── postMessage STATUS: "Áp dụng Lọc màu…"
  │
  ├── applyGrayscale | applySharpen | applyResize
  │         (xử lý trên Uint8ClampedArray, không có DOM)
  │
  └── postMessage DONE: { id, operation, data, width, height }
        transfer: [data.buffer]   ← zero-copy, buffer chuyển sang Main Thread
```

### 4. Terminate

```
User click [✕ Cancel] (per card)    →  terminateOne(id)
User click [✕ Terminate All]        →  terminateAll()
        │
        ▼
  worker.terminate()              ← Worker bị kill ngay lập tức
  workersRef.delete(id)
  patchImage → status: 'terminated'

Nếu đang trong await setTimeout → code sau await không chạy nữa
```

### 5. Reset

```
User click [↩ Reset]
        │
        ▼
resetImage(id)
  ├── Đọc origPixels[id]  (bản gốc, không bao giờ bị thay đổi)
  ├── currPixels.set(id, copy of orig)
  └── setImages → displayVersion++   ← trigger canvas redraw về ảnh gốc
```

### 6. Canvas redraw

```
ImageCard (React component)
  useEffect(() => {
    store = currPixels.current.get(id)
    canvas.width = store.w
    canvas.height = store.h
    ctx.putImageData(new ImageData(store.pixels, w, h), 0, 0)
  }, [item.displayVersion])        ← chỉ chạy khi displayVersion thay đổi
```

---

## Luồng dữ liệu pixel

```
File (Blob)
    │  img.onload + drawImage
    ▼
Uint8ClampedArray (RGBA, raw pixels)
    ├──→  origPixels[id]   (bất biến — dùng để reset)
    └──→  currPixels[id]   (hiển thị hiện tại)
              │
              │  COPY trước khi gửi worker (để origPixels còn nguyên)
              ▼
        Worker nhận data: Uint8ClampedArray
              │  xử lý: tạo Uint8ClampedArray mới (out)
              ▼
        postMessage DONE  +  transfer out.buffer  (zero-copy)
              │
              ▼
        Main Thread nhận data → currPixels[id] = result
              │
              ▼
        displayVersion++  →  useEffect  →  ctx.putImageData  →  Canvas
```

---

## Message Protocol (Main ↔ Worker)

| Hướng         | Type       | Payload                                           |
|---------------|------------|---------------------------------------------------|
| Main → Worker | `PROCESS`  | `{ id, operation, data, width, height }`          |
| Worker → Main | `STATUS`   | `{ id, message: string }`                         |
| Worker → Main | `DONE`     | `{ id, operation, data, width, height }` + transfer |

---

## State trong React

Chỉ lưu metadata nhẹ trong React state — pixel data (có thể vài MB) nằm trong `useRef` để không trigger re-render khi data thay đổi.

| Field            | Trong state | Lý do                                         |
|------------------|-------------|-----------------------------------------------|
| `ImageItem[]`    | ✅ useState  | Cần trigger re-render (status, statusMsg…)    |
| pixel data       | ❌ useRef    | Quá nặng, không cần trigger re-render         |
| Worker instances | ❌ useRef    | Không phải UI data                            |
| start timestamps | ❌ useRef    | Không phải UI data                            |

---

## Files

```
src/
├── routes/
│   └── image-handle.tsx     Route page, quản lý state + worker lifecycle
├── components/
│   └── ImageCard.tsx        Card component + shared types (ImageItem, Operation…)
└── workers/
    └── imageWorker.ts       Web Worker: xử lý pixel data off-thread
```
