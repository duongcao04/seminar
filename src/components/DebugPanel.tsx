import { useState, useRef, useEffect } from 'react';

import type { DebugLog } from '../types';

interface Props {
  logs: DebugLog[];
  onClear: () => void;
}

const LEVEL_STYLE: Record<string, { color: string; bg: string }> = {
  info:    { color: '#93c5fd', bg: '#1e3a5f22' },
  warn:    { color: '#fcd34d', bg: '#7c3a0022' },
  error:   { color: '#fca5a5', bg: '#7f1d1d22' },
  success: { color: '#86efac', bg: '#14532d22' },
  worker:  { color: '#c4b5fd', bg: '#4c1d9522' },
};

const THREAD_BADGE: Record<string, { label: string; color: string }> = {
  main:   { label: 'MAIN',   color: '#f97316' },
  worker: { label: 'WORKER', color: '#8b5cf6' },
};

export function DebugPanel({ logs, onClear }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [threadFilter, setThreadFilter] = useState<string>('all');

  useEffect(() => {
    if (autoScroll) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs, autoScroll]);

  const filtered = logs.filter(l => {
    if (filter !== 'all' && l.level !== filter) return false;
    if (threadFilter !== 'all' && l.thread !== threadFilter) return false;
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', fontFamily: 'monospace' }}>
      {/* Toolbar */}
      <div style={{ display: 'flex', gap: 8, padding: '8px 12px', background: '#0f172a', borderBottom: '1px solid #1e293b', flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ color: '#475569', fontSize: 11, fontWeight: 700, letterSpacing: 1 }}>DEBUG CONSOLE</span>
        <span style={{ color: '#334155', fontSize: 10, marginLeft: 'auto' }}>{logs.length} entries</span>
        
        {/* Level filter */}
        <select value={filter} onChange={e => setFilter(e.target.value)} style={{
          background: '#1e293b', border: '1px solid #334155', borderRadius: 4,
          color: '#94a3b8', fontSize: 10, padding: '2px 6px', cursor: 'pointer',
        }}>
          <option value="all">All levels</option>
          <option value="info">Info</option>
          <option value="warn">Warn</option>
          <option value="error">Error</option>
          <option value="success">Success</option>
          <option value="worker">Worker</option>
        </select>

        {/* Thread filter */}
        <select value={threadFilter} onChange={e => setThreadFilter(e.target.value)} style={{
          background: '#1e293b', border: '1px solid #334155', borderRadius: 4,
          color: '#94a3b8', fontSize: 10, padding: '2px 6px', cursor: 'pointer',
        }}>
          <option value="all">All threads</option>
          <option value="main">Main thread</option>
          <option value="worker">Worker thread</option>
        </select>

        <label style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#64748b', fontSize: 10, cursor: 'pointer' }}>
          <input type="checkbox" checked={autoScroll} onChange={e => setAutoScroll(e.target.checked)} />
          Auto-scroll
        </label>

        <button onClick={onClear} style={{
          background: '#1e293b', border: '1px solid #334155', borderRadius: 4,
          color: '#ef4444', fontSize: 10, padding: '2px 8px', cursor: 'pointer',
        }}>
          Clear
        </button>
      </div>

      {/* Log entries */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
        {filtered.length === 0 && (
          <div style={{ color: '#334155', textAlign: 'center', padding: 24, fontSize: 12 }}>
            No logs yet. Upload a file to see debug output.
          </div>
        )}
        {[...filtered].reverse().map(log => {
          const ls = LEVEL_STYLE[log.level] || LEVEL_STYLE.info;
          const tb = THREAD_BADGE[log.thread];
          const time = new Date(log.timestamp).toISOString().split('T')[1].replace('Z', '');
          return (
            <div key={log.id} style={{
              display: 'flex', gap: 8, alignItems: 'flex-start',
              padding: '4px 12px', borderBottom: '1px solid #0f172a',
              background: ls.bg, fontSize: 11,
            }}>
              <span style={{ color: '#334155', flexShrink: 0, fontSize: 10, paddingTop: 1 }}>{time}</span>
              <span style={{
                flexShrink: 0, fontSize: 9, fontWeight: 700, letterSpacing: 0.5,
                padding: '1px 5px', borderRadius: 3,
                background: tb.color + '33', color: tb.color,
              }}>{tb.label}</span>
              <span style={{
                flexShrink: 0, fontSize: 9, fontWeight: 700,
                padding: '1px 5px', borderRadius: 3,
                background: ls.bg, color: ls.color,
              }}>{log.level.toUpperCase()}</span>
              <span style={{ color: ls.color, flex: 1, wordBreak: 'break-all' }}>{log.message}</span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
