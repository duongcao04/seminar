
import type { UploadFile } from '../types';

interface Props {
  files: UploadFile[];
}

export function BenchmarkChart({ files }: Props) {
  const completed = files.filter(f => f.status === 'complete' && f.duration);
  if (completed.length === 0) return null;

  const maxDur = Math.max(...completed.map(f => f.duration!));

  return (
    <div style={{
      background: '#1e293b', borderRadius: 10, padding: '16px',
      border: '1px solid #334155', marginTop: 16,
    }}>
      <div style={{ color: '#94a3b8', fontSize: 12, fontWeight: 700, letterSpacing: 1, marginBottom: 12 }}>
        ⏱ PERFORMANCE BENCHMARK
      </div>

      {/* Summary stats */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        {(['worker', 'main'] as const).map(mode => {
          const group = completed.filter(f => f.mode === mode);
          if (group.length === 0) return null;
          const avg = group.reduce((s, f) => s + f.duration!, 0) / group.length;
          const color = mode === 'worker' ? '#8b5cf6' : '#f97316';
          return (
            <div key={mode} style={{
              flex: 1, minWidth: 120, background: '#0f172a', borderRadius: 8,
              padding: '10px 14px', border: `1px solid ${color}44`,
            }}>
              <div style={{ color, fontSize: 10, fontWeight: 700, letterSpacing: 1 }}>
                {mode === 'worker' ? '⚡ WEB WORKER' : '🧱 MAIN THREAD'}
              </div>
              <div style={{ color: '#f1f5f9', fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {avg.toFixed(0)}<span style={{ fontSize: 11, color: '#64748b' }}>ms avg</span>
              </div>
              <div style={{ color: '#475569', fontSize: 10 }}>{group.length} file{group.length > 1 ? 's' : ''}</div>
            </div>
          );
        })}
      </div>

      {/* Bar chart */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {completed.slice(-10).map(f => {
          const pct = (f.duration! / maxDur) * 100;
          const color = f.mode === 'worker' ? '#8b5cf6' : '#f97316';
          return (
            <div key={f.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                <span style={{ color: '#64748b', fontSize: 10, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '60%' }}>
                  {f.file.name}
                </span>
                <span style={{ color, fontSize: 10, fontWeight: 700 }}>{f.duration!.toFixed(0)}ms</span>
              </div>
              <div style={{ height: 8, background: '#0f172a', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{
                  height: '100%', width: `${pct}%`,
                  background: `linear-gradient(90deg, ${color}cc, ${color})`,
                  borderRadius: 4, transition: 'width 0.6s ease',
                }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', gap: 16, marginTop: 12, paddingTop: 10, borderTop: '1px solid #334155' }}>
        {[
          { color: '#8b5cf6', label: '⚡ Worker: runs off main thread, UI stays responsive' },
          { color: '#f97316', label: '🧱 Main: blocks UI, longer perceived time' },
        ].map(({ color, label }) => (
          <div key={color} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 12, height: 8, background: color, borderRadius: 2 }} />
            <span style={{ color: '#64748b', fontSize: 10 }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
