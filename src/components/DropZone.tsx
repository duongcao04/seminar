import { useState, useRef } from 'react';


interface Props {
  onFiles: (files: File[]) => void;
  accept?: string;
  label: string;
  icon: string;
  color: string;
}

export function DropZone({ onFiles, accept = '*', label, icon, color }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handle = (fs: FileList | null) => {
    if (!fs) return;
    onFiles(Array.from(fs));
  };

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={e => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={e => { e.preventDefault(); setDragging(false); handle(e.dataTransfer.files); }}
      style={{
        border: `2px dashed ${dragging ? color : '#334155'}`,
        borderRadius: 12,
        padding: '32px 24px',
        textAlign: 'center',
        cursor: 'pointer',
        background: dragging ? `${color}11` : '#0f172a',
        transition: 'all 0.2s',
        flex: 1,
        minWidth: 200,
      }}
    >
      <div style={{ fontSize: 40, marginBottom: 8 }}>{icon}</div>
      <div style={{ color: '#94a3b8', fontSize: 13 }}>{label}</div>
      <div style={{ color: '#475569', fontSize: 11, marginTop: 4 }}>Click or drag & drop</div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple
        style={{ display: 'none' }}
        onChange={e => handle(e.target.files)}
      />
    </div>
  );
}
