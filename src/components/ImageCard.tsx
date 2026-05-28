import { useRef, useEffect, type RefObject } from 'react';

// ─── Shared types (used by both ImageCard and the route page) ─────────────────

export type Operation = 'filter' | 'sharpen' | 'resize';
export type ImageStatus = 'ready' | 'queued' | 'processing' | 'done' | 'terminated';
export type PixelStore = Map<string, { pixels: Uint8ClampedArray; w: number; h: number }>;

export interface ImageItem {
  id: string;
  name: string;
  displayW: number;
  displayH: number;
  status: ImageStatus;
  statusMsg: string;
  activeOp: Operation | null;
  elapsedMs: number | null;
  /** Incremented whenever pixel data changes — triggers canvas redraw in useEffect */
  displayVersion: number;
}

export const OPS: { key: Operation; label: string; icon: string }[] = [
  { key: 'filter',  label: 'Lọc màu',    icon: '🎨' },
  { key: 'sharpen', label: 'Làm nét',    icon: '🔍' },
  { key: 'resize',  label: 'Resize 50%', icon: '📐' },
];

// ─── Component ────────────────────────────────────────────────────────────────

interface CardProps {
  item: ImageItem;
  currPixels: RefObject<PixelStore>;
  onProcess:   (id: string, op: Operation) => void;
  onTerminate: (id: string) => void;
  onReset:     (id: string) => void;
}

export function ImageCard({ item, currPixels, onProcess, onTerminate, onReset }: CardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Redraw canvas when displayVersion changes (new image loaded or processing done)
  useEffect(() => {
    const store = currPixels.current?.get(item.id);
    if (!store || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width  = store.w;
    canvas.height = store.h;
    canvas.getContext('2d')!.putImageData(
      new ImageData(new Uint8ClampedArray(store.pixels), store.w, store.h),
      0, 0,
    );
  // item.displayVersion is the only signal we need — other deps are stable refs
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.displayVersion]);

  const isQueued     = item.status === 'queued';
  const isProcessing = item.status === 'processing';
  const isBlocked    = isQueued || isProcessing; // cannot start new op while blocked
  const isDone       = item.status === 'done';
  const isTerminated = item.status === 'terminated';

  const statusColor =
    isProcessing ? '#a78bfa' :
    isQueued     ? '#fbbf24' :
    isDone       ? '#4ade80' :
    isTerminated ? '#f87171' : '#64748b';

  const borderColor =
    isProcessing ? '#4c1d95' :
    isQueued     ? '#78350f' : '#1e293b';

  return (
    <div style={{
      width: 240, background: '#0f172a',
      border: `1px solid ${borderColor}`,
      borderRadius: 10, overflow: 'hidden', display: 'flex', flexDirection: 'column',
      transition: 'border-color 0.2s',
    }}>

      {/* ── Preview ── */}
      <div style={{
        height: 150, background: '#080e1a', position: 'relative',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <canvas ref={canvasRef} style={{ maxWidth: '100%', maxHeight: 150 }} />

        {isProcessing && (
          <div style={{
            position: 'absolute', inset: 0, background: 'rgba(2,6,23,0.6)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <div style={{
              width: 28, height: 28, border: '3px solid #334155',
              borderTopColor: '#8b5cf6', borderRadius: '50%',
              animation: 'spin 0.8s linear infinite',
            }} />
          </div>
        )}

        {isQueued && (
          <div style={{
            position: 'absolute', inset: 0, background: 'rgba(120,53,15,0.5)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4,
          }}>
            <div style={{ fontSize: 22 }}>⏳</div>
            <span style={{ fontSize: 10, color: '#fbbf24' }}>{item.statusMsg}</span>
          </div>
        )}

        {isTerminated && (
          <div style={{
            position: 'absolute', inset: 0, background: 'rgba(127,29,29,0.4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28,
          }}>✕</div>
        )}
      </div>

      {/* ── Info ── */}
      <div style={{ padding: '8px 10px', borderBottom: '1px solid #1e293b' }}>
        <div style={{ fontSize: 11, color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {item.name}
        </div>
        <div style={{ fontSize: 10, color: statusColor, marginTop: 3, lineHeight: 1.4 }}>
          {item.statusMsg}
          {item.elapsedMs !== null && !isBlocked && (
            <span style={{ color: '#4ade80', marginLeft: 6 }}>{item.elapsedMs}ms</span>
          )}
        </div>
      </div>

      {/* ── Buttons ── */}
      <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {OPS.map(({ key, label, icon }) => (
          <button
            key={key}
            onClick={() => onProcess(item.id, key)}
            disabled={isBlocked}
            style={{
              background: item.activeOp === key ? '#4c1d95' : '#1e293b',
              border: `1px solid ${item.activeOp === key ? '#8b5cf6' : '#334155'}`,
              borderRadius: 6, color: isBlocked ? '#334155' : '#e2e8f0',
              fontSize: 11, padding: '6px 10px', cursor: isBlocked ? 'not-allowed' : 'pointer',
              fontFamily: 'inherit', textAlign: 'left', transition: 'all 0.15s',
            }}
          >
            {icon} {label}
            {item.activeOp === key && <span style={{ color: '#c4b5fd', marginLeft: 6 }}>…</span>}
          </button>
        ))}

        <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
          {isBlocked && (
            <button
              onClick={() => onTerminate(item.id)}
              style={{
                flex: 1, background: '#7f1d1d', border: '1px solid #ef4444',
                borderRadius: 6, color: '#fca5a5', fontSize: 11,
                padding: '6px 8px', cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              ✕ Cancel
            </button>
          )}
          {(isDone || isTerminated) && (
            <button
              onClick={() => onReset(item.id)}
              style={{
                flex: 1, background: 'none', border: '1px solid #334155',
                borderRadius: 6, color: '#64748b', fontSize: 11,
                padding: '6px 8px', cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              ↩ Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
