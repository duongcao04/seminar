import { useState } from 'react';

import type { UploadFile } from '../types';

interface Props {
  file: UploadFile;
  onTerminate: (id: string) => void;
  onRemove: (id: string) => void;
}

function formatBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

const STATUS_COLOR: Record<string, string> = {
  idle: '#64748b', processing: '#3b82f6', complete: '#22c55e',
  error: '#ef4444', terminated: '#f59e0b',
};

const MODE_COLOR: Record<string, string> = {
  worker: '#8b5cf6', main: '#f97316',
};

export function FileCard({ file, onTerminate, onRemove }: Props) {
  const [expanded, setExpanded] = useState(false);
  const sc = STATUS_COLOR[file.status] || '#64748b';
  const mc = MODE_COLOR[file.mode];
  const isProcessing = file.status === 'processing';
  const elapsed = file.startTime ? ((Date.now() - file.startTime) / 1000).toFixed(1) : null;

  return (
    <div style={{
      background: '#1e293b',
      border: `1px solid ${sc}44`,
      borderRadius: 10,
      padding: '14px 16px',
      position: 'relative',
      overflow: 'hidden',
      transition: 'border-color 0.3s',
    }}>
      {/* Mode badge */}
      <div style={{
        position: 'absolute', top: 0, right: 0,
        background: mc, color: '#fff',
        fontSize: 10, fontWeight: 700, letterSpacing: 1,
        padding: '3px 10px', borderBottomLeftRadius: 8,
        fontFamily: 'monospace',
      }}>
        {file.mode === 'worker' ? '⚡ WORKER' : '🧱 MAIN THREAD'}
      </div>

      {/* Header */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginRight: 80 }}>
        {file.result?.thumbnail ? (
          <img src={file.result.thumbnail} style={{ width: 48, height: 36, borderRadius: 4, objectFit: 'cover', flexShrink: 0 }} />
        ) : (
          <div style={{ width: 48, height: 36, background: '#0f172a', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>
            {file.file.type.startsWith('video/') ? '🎬' : file.file.type.startsWith('image/') ? '🖼️' : '📄'}
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ color: '#f1f5f9', fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {file.file.name}
          </div>
          <div style={{ color: '#64748b', fontSize: 11, marginTop: 2 }}>
            {formatBytes(file.file.size)} · {file.file.type || 'unknown'}
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ marginTop: 10, height: 4, background: '#0f172a', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{
          height: '100%', width: `${file.progress}%`,
          background: `linear-gradient(90deg, ${mc}, ${sc})`,
          transition: 'width 0.3s ease',
          borderRadius: 2,
        }} />
      </div>

      {/* Stage & status */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
        <span style={{ color: '#94a3b8', fontSize: 11 }}>{file.stage}</span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {isProcessing && elapsed && (
            <span style={{ color: '#64748b', fontSize: 10 }}>{elapsed}s</span>
          )}
          <span style={{ color: sc, fontSize: 10, fontWeight: 700, letterSpacing: 0.5 }}>
            {file.status.toUpperCase()} {file.progress > 0 && file.progress < 100 ? `${file.progress}%` : ''}
          </span>
        </div>
      </div>

      {/* Duration */}
      {file.duration && (
        <div style={{ marginTop: 4, color: '#22c55e', fontSize: 11 }}>
          ✓ Finished in <strong>{file.duration.toFixed(0)}ms</strong>
        </div>
      )}

      {/* Error */}
      {file.error && (
        <div style={{ marginTop: 4, color: '#ef4444', fontSize: 11 }}>⚠ {file.error}</div>
      )}

      {/* Result metadata expand */}
      {file.result && (
        <div style={{ marginTop: 8 }}>
          <button onClick={() => setExpanded((v: boolean) => !v)} style={{
            background: 'none', border: '1px solid #334155', borderRadius: 4,
            color: '#94a3b8', fontSize: 11, padding: '2px 8px', cursor: 'pointer',
          }}>
            {expanded ? '▲ Hide' : '▼ Details'}
          </button>
          {expanded && (
            <div style={{ marginTop: 8, background: '#0f172a', borderRadius: 6, padding: '10px 12px', fontFamily: 'monospace', fontSize: 11, color: '#94a3b8' }}>
              <div>checksum: <span style={{ color: '#38bdf8' }}>{file.result.checksum}</span></div>
              <div>chunks: <span style={{ color: '#a78bfa' }}>{file.result.chunks}</span></div>
              {Object.entries(file.result.metadata).map(([k, v]) => (
                <div key={k}>{k}: <span style={{ color: '#e2e8f0' }}>{String(v)}</span></div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
        {isProcessing && file.mode === 'worker' && (
          <button onClick={() => onTerminate(file.id)} style={{
            background: '#7f1d1d', border: '1px solid #ef4444', borderRadius: 4,
            color: '#fca5a5', fontSize: 11, padding: '3px 10px', cursor: 'pointer',
          }}>
            ✕ Terminate Worker
          </button>
        )}
        {!isProcessing && (
          <button onClick={() => onRemove(file.id)} style={{
            background: '#1e293b', border: '1px solid #334155', borderRadius: 4,
            color: '#64748b', fontSize: 11, padding: '3px 10px', cursor: 'pointer',
          }}>
            Remove
          </button>
        )}
      </div>
    </div>
  );
}
