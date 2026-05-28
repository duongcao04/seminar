import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
export const Route = createFileRoute('/_forms/IPValidator')({
  component: IPValidator,
});
// ── Regex patterns ──────────────────────────────────────────────────
const PATTERNS = {
  ipv4: /^((25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(25[0-5]|2[0-4]\d|[01]?\d\d?)$/,
  private:
    /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})$/,
  loopback: /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  broadcast: /^(\d{1,3}\.){3}255$|^255\.255\.255\.255$/,
  wildcard: /^(\d{1,3}|\*)(\.(\d{1,3}|\*))+$/,
};

function classify(ip) {
  const validIp = PATTERNS.ipv4.test(ip);
  const wildcard = PATTERNS.wildcard.test(ip) && !validIp;
  const valid = validIp || wildcard;
  if (!valid) return { valid: false };

  const isPrivate = PATTERNS.private.test(ip);
  const isLoopback = PATTERNS.loopback.test(ip);
  const isBroadcast = PATTERNS.broadcast.test(ip);
  const isPublic = validIp && !isPrivate && !isLoopback && !isBroadcast;

  return {
    valid,
    isPrivate,
    isLoopback,
    isBroadcast,
    isPublic,
    isWildcard: wildcard,
  };
}

const TYPE_BADGES = [
  { key: 'valid', label: '✅ Valid IP', color: '#10B981', bg: '#0F2A16' },
  { key: 'isPrivate', label: '🔒 Private', color: '#3B82F6', bg: '#0A1628' },
  { key: 'isPublic', label: '🌐 Public', color: '#06B6D4', bg: '#071620' },
  { key: 'isLoopback', label: '🔁 Loopback', color: '#8B5CF6', bg: '#140F25' },
  {
    key: 'isBroadcast',
    label: '📢 Broadcast',
    color: '#F97316',
    bg: '#1A0E05',
  },
  { key: 'isWildcard', label: '🃏 Wildcard', color: '#F59E0B', bg: '#1A1505' },
];

const EXAMPLES = [
  { ip: '192.168.1.1', label: 'Private' },
  { ip: '8.8.8.8', label: 'Public' },
  { ip: '127.0.0.1', label: 'Loopback' },
  { ip: '10.0.0.255', label: 'Broadcast' },
  { ip: '192.168.*.*', label: 'Wildcard' },
  { ip: '172.16.5.100', label: 'Private' },
  { ip: '255.255.255.0', label: 'Broadcast' },
  { ip: '999.0.0.1', label: 'Invalid' },
];

const CODE_REGEX = `// Private (RFC 1918)
const PRIVATE = /^(10\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}|
  172\\.(1[6-9]|2\\d|3[01])\\.\\d{1,3}\\.\\d{1,3}|
  192\\.168\\.\\d{1,3}\\.\\d{1,3})$/;

// Loopback
const LOOPBACK = /^127\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}$/;

// Broadcast (host part = 255)
const BROADCAST = /^(\\d{1,3}\\.){3}255$|^255\\.255\\.255\\.255$/;

// Wildcard — * replaces any octet
const WILDCARD = /^(\\d{1,3}|\\*)(\\.(\\d{1,3}|\\*))+$/;

// Full IPv4 validation
const IPV4 = /^((25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\.){3}
             (25[0-5]|2[0-4]\\d|[01]?\\d\\d?)$/;`;

function IPValidator() {
  const [ip, setIp] = useState('192.168.1.1');
  const result = classify(ip);

  return (
    <div>
      <div className='section-header'>
        <div
          className='section-tag'
          style={{ background: '#0A1628', color: '#06B6D4' }}
        >
          Demo 01
        </div>
        <h2>IP Address Validator</h2>
      </div>

      <div className='two-col' style={{ marginBottom: 16 }}>
        {/* Left: input + badges */}
        <div className='card'>
          <div className='card-title' style={{ color: '#06B6D4' }}>
            🔍 Live Validator
          </div>
          <div className='form-group'>
            <label>Nhập IP address</label>
            <input
              type='text'
              value={ip}
              onChange={(e) => setIp(e.target.value)}
              placeholder='192.168.x.x'
              className={!result.valid && ip.length > 0 ? 'error-field' : ''}
            />
            {!result.valid && ip.length > 0 && (
              <div className='error-msg'>
                IP không hợp lệ hoặc không đúng format
              </div>
            )}
          </div>

          <div
            style={{ marginBottom: 10, fontSize: 12, color: 'var(--muted)' }}
          >
            Quick examples:
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 6,
              marginBottom: 16,
            }}
          >
            {EXAMPLES.map(({ ip: ex, label }) => (
              <button
                key={ex}
                className='btn btn-ghost btn-sm'
                onClick={() => setIp(ex)}
                style={{ fontFamily: 'monospace' }}
              >
                {ex}
              </button>
            ))}
          </div>

          <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
            Kết quả phân loại:
          </div>
          <div className='ip-badges'>
            {TYPE_BADGES.map(({ key, label, color, bg }) => {
              const active = result[key] === true;
              return (
                <div
                  key={key}
                  className={`ip-badge ${active ? 'active' : 'inactive'}`}
                  style={{
                    background: active ? bg : 'var(--panel2)',
                    color: active ? color : 'var(--muted)',
                    borderColor: active ? color : 'var(--border)',
                  }}
                >
                  {label}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: code */}
        <div className='card'>
          <div className='card-title' style={{ color: '#3B82F6' }}>
            📋 Regex Patterns
          </div>
          <pre className='code' style={{ fontSize: 11 }}>
            {CODE_REGEX}
          </pre>
        </div>
      </div>

      {/* Regex syntax table */}
      <div className='card'>
        <div className='card-title' style={{ color: '#8B5CF6' }}>
          📖 Regex Syntax — Giải thích ký tự
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 12.5,
            }}
          >
            <thead>
              <tr style={{ background: '#1A2235' }}>
                {['Ký tự', 'Nghĩa', 'Ví dụ trong IP regex'].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: '8px 12px',
                      textAlign: 'left',
                      color: '#3B82F6',
                      fontWeight: 700,
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ['^', 'Bắt đầu chuỗi', '^10 — IP phải bắt đầu bằng 10'],
                ['$', 'Kết thúc chuỗi', '255$ — IP phải kết thúc bằng 255'],
                ['\\d', 'Digit 0–9', '\\d{1,3} — 1 đến 3 chữ số'],
                ['{n,m}', 'Lặp n đến m lần', '{1,3} — 1 tới 3 lần'],
                ['[...]', 'Character class', '[0-9] tương đương \\d'],
                ['(a|b)', 'OR — một trong hai', '(tcp|udp) — tcp hoặc udp'],
                ['?', '0 hoặc 1 lần (optional)', "s? — có hoặc không có 's'"],
                [
                  '\\.',
                  'Dấu chấm literal (.)',
                  '192\\.168 — chấm thật, không phải wildcard',
                ],
                [
                  '(?: )',
                  'Non-capturing group',
                  '(?:25[0-5]) — group không capture',
                ],
              ].map(([char, meaning, example], i) => (
                <tr
                  key={i}
                  style={{
                    background: i % 2 ? 'var(--panel)' : 'var(--code-bg)',
                  }}
                >
                  <td
                    style={{
                      padding: '7px 12px',
                      fontFamily: 'monospace',
                      color: '#06B6D4',
                      borderBottom: '1px solid #1F2937',
                    }}
                  >
                    {char}
                  </td>
                  <td
                    style={{
                      padding: '7px 12px',
                      color: 'var(--white)',
                      borderBottom: '1px solid #1F2937',
                    }}
                  >
                    {meaning}
                  </td>
                  <td
                    style={{
                      padding: '7px 12px',
                      fontFamily: 'monospace',
                      color: '#F97316',
                      borderBottom: '1px solid #1F2937',
                      fontSize: 11,
                    }}
                  >
                    {example}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
