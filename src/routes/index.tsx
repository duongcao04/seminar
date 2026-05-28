import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { DropZone } from '../components/DropZone';
import { FileCard } from '../components/FileCard';
import { DebugPanel } from '../components/DebugPanel';
import { BenchmarkChart } from '../components/BenchmarkChart';
import { UIFreezeDemo } from '../components/UIFreezeDemo';
import { useUpload } from '../hooks/useUpload';
import { useDebugLog } from '../hooks/useDebugLog';

export const Route = createFileRoute('/')({
  component: HomePage,
});

function HomePage() {
  const { logs, addLog, clearLogs } = useDebugLog();
  const { files, uploadWithWorker, uploadOnMainThread, terminateWorker, terminateAll, removeFile, clearAll } = useUpload(addLog);
  const [showDebug, setShowDebug] = useState(true);
  const [mode, setMode] = useState<'worker' | 'main'>('worker');

  const activeWorkers = files.filter(f => f.status === 'processing' && f.mode === 'worker').length;

  const handleFiles = (fs: File[]) => {
    addLog('info', `[DROP] ${fs.length} file(s) dropped, mode=${mode}`, 'main', { count: fs.length });
    fs.forEach(f => {
      if (mode === 'worker') uploadWithWorker(f);
      else uploadOnMainThread(f);
    });
  };

  return (
    <div style={{
      minHeight: '100vh', background: '#020617', color: '#f1f5f9',
      fontFamily: "'IBM Plex Mono', 'Fira Code', monospace",
      display: 'flex', flexDirection: 'column',
    }}>
      {/* Header */}
      <header style={{
        borderBottom: '1px solid #1e293b', padding: '14px 24px',
        display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
        background: '#0a0f1e',
      }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: -0.5, color: '#f8fafc' }}>
            ⚡ WebWorker Upload Lab
          </div>
          <div style={{ fontSize: 10, color: '#475569', letterSpacing: 1 }}>
            WORKER vs MAIN THREAD · BENCHMARKED · DEBUGGED
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, marginLeft: 'auto', alignItems: 'center' }}>
          {(['worker', 'main'] as const).map(m => (
            <button key={m} onClick={() => setMode(m)} style={{
              background: mode === m ? (m === 'worker' ? '#4c1d95' : '#7c2d12') : '#1e293b',
              border: `1px solid ${mode === m ? (m === 'worker' ? '#8b5cf6' : '#f97316') : '#334155'}`,
              borderRadius: 6, color: mode === m ? '#fff' : '#64748b',
              fontSize: 11, padding: '5px 14px', cursor: 'pointer', fontWeight: mode === m ? 700 : 400,
              fontFamily: 'inherit', transition: 'all 0.2s',
            }}>
              {m === 'worker' ? '⚡ Web Worker' : '🧱 Main Thread'}
            </button>
          ))}
        </div>

        {activeWorkers > 0 && (
          <div style={{
            background: '#4c1d95', border: '1px solid #8b5cf6',
            borderRadius: 6, padding: '4px 12px', color: '#c4b5fd', fontSize: 11,
          }}>
            {activeWorkers} worker{activeWorkers > 1 ? 's' : ''} running
          </div>
        )}

        {activeWorkers > 0 && (
          <button onClick={terminateAll} style={{
            background: '#7f1d1d', border: '1px solid #ef4444',
            borderRadius: 6, color: '#fca5a5', fontSize: 11,
            padding: '5px 12px', cursor: 'pointer', fontFamily: 'inherit',
          }}>
            ✕ Terminate All
          </button>
        )}

        <button onClick={() => setShowDebug(v => !v)} style={{
          background: showDebug ? '#1e3a5f' : '#1e293b',
          border: `1px solid ${showDebug ? '#3b82f6' : '#334155'}`,
          borderRadius: 6, color: showDebug ? '#93c5fd' : '#64748b',
          fontSize: 11, padding: '5px 12px', cursor: 'pointer', fontFamily: 'inherit',
        }}>
          {showDebug ? '🐛 Debug ON' : '🐛 Debug OFF'}
        </button>
      </header>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', minHeight: 0 }}>
        {/* Left panel */}
        <div style={{
          flex: 1, overflowY: 'auto', padding: '20px 24px',
          display: 'flex', flexDirection: 'column', gap: 16,
        }}>
          <div style={{
            background: '#0f172a', border: '1px solid #1e3a5f',
            borderRadius: 10, padding: '14px 18px', fontSize: 11, lineHeight: 1.8,
          }}>
            <div style={{ color: '#38bdf8', fontWeight: 700, marginBottom: 6 }}>HOW IT WORKS</div>
            <div style={{ color: '#64748b' }}>
              <span style={{ color: '#c4b5fd' }}>⚡ Web Worker</span> — processing runs on a separate thread. 
              UI stays interactive, the counter keeps ticking, progress streams in.<br />
              <span style={{ color: '#fb923c' }}>🧱 Main Thread</span> — same work runs synchronously on the UI thread. 
              Animations freeze, clicks do not register until processing completes.
            </div>
          </div>

          <UIFreezeDemo />

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <DropZone onFiles={handleFiles} accept="image/*" label="Drop images here" icon="🖼️" color={mode === 'worker' ? '#8b5cf6' : '#f97316'} />
            <DropZone onFiles={handleFiles} accept="video/*" label="Drop videos here" icon="🎬" color={mode === 'worker' ? '#8b5cf6' : '#f97316'} />
          </div>

          <div style={{
            textAlign: 'center', color: mode === 'worker' ? '#8b5cf6' : '#f97316',
            fontSize: 11, fontWeight: 700, letterSpacing: 1,
          }}>
            {mode === 'worker'
              ? '⚡ Files will be processed in a dedicated Web Worker'
              : '🧱 Files will be processed on the Main Thread — watch the counter freeze!'}
          </div>

          {files.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: '#475569', fontSize: 11 }}>{files.length} FILE{files.length > 1 ? 'S' : ''}</span>
                <button onClick={clearAll} style={{
                  background: 'none', border: '1px solid #334155', borderRadius: 4,
                  color: '#64748b', fontSize: 10, padding: '2px 8px', cursor: 'pointer',
                }}>Clear all</button>
              </div>
              {files.map(f => (
                <FileCard key={f.id} file={f} onTerminate={terminateWorker} onRemove={removeFile} />
              ))}
            </div>
          )}

          <BenchmarkChart files={files} />
        </div>

        {showDebug && (
          <div style={{
            width: 420, borderLeft: '1px solid #1e293b',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
            background: '#080e1a',
          }}>
            <DebugPanel logs={logs} onClear={clearLogs} />
          </div>
        )}
      </div>

      <style>{`
        @keyframes pulse { from { opacity: 0.4 } to { opacity: 1 } }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: #0f172a; }
        ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
      `}</style>
    </div>
  );
}
