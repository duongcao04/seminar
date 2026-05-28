import { useState, useRef, useEffect } from 'react';


export function UIFreezeDemo() {
  const [count, setCount] = useState(0);
  const [ticking, setTicking] = useState(false);
  const rafRef = useRef<number>(0);
  const lastRef = useRef<number>(0);

  useEffect(() => {
    if (!ticking) { if (rafRef.current) cancelAnimationFrame(rafRef.current); return; }
    const tick = (ts: number) => {
      if (ts - lastRef.current > 100) { setCount((c: number) => c + 1); lastRef.current = ts; }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [ticking]);

  return (
    <div style={{
      background: '#1e293b', border: '1px solid #334155', borderRadius: 10,
      padding: '12px 16px', marginBottom: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ color: '#94a3b8', fontSize: 11, fontWeight: 700, letterSpacing: 1 }}>
          🎯 UI RESPONSIVENESS MONITOR
        </div>
        <button
          onClick={() => setTicking((v: boolean) => !v)}
          style={{
            background: ticking ? '#14532d' : '#1e293b',
            border: `1px solid ${ticking ? '#22c55e' : '#334155'}`,
            borderRadius: 4, color: ticking ? '#86efac' : '#64748b',
            fontSize: 11, padding: '3px 12px', cursor: 'pointer',
          }}
        >
          {ticking ? '⬛ Stop' : '▶ Start Ticker'}
        </button>
        {ticking && (
          <>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: '#0f172a', borderRadius: 4, padding: '3px 10px',
            }}>
              <div style={{
                width: 8, height: 8, borderRadius: '50%', background: '#22c55e',
                animation: 'pulse 0.5s infinite alternate',
              }} />
              <span style={{ color: '#86efac', fontSize: 13, fontFamily: 'monospace', fontWeight: 700 }}>
                {count}
              </span>
            </div>
            <span style={{ color: '#64748b', fontSize: 10 }}>
              If counter freezes during upload → main thread is blocked!
            </span>
          </>
        )}
      </div>
    </div>
  );
}
