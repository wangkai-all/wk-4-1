import React, { useRef } from 'react';
import { useApp } from '../context/AppContext';
import type { SnapMode } from '../models/types';

export const Toolbar: React.FC = () => {
  const {
    importAudioFile,
    zoomX,
    setZoomX,
    snapMode,
    setSnapMode,
    saveProject,
    initAudioEngine,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImportClick = async () => {
    await initAudioEngine();
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      for (let i = 0; i < files.length; i++) {
        await importAudioFile(files[i]);
      }
    }
    e.target.value = '';
  };

  const handleZoomIn = () => {
    setZoomX(Math.min(zoomX * 1.5, 500));
  };

  const handleZoomOut = () => {
    setZoomX(Math.max(zoomX / 1.5, 20));
  };

  const snapModes: { value: SnapMode; label: string }[] = [
    { value: 'none', label: '无吸附' },
    { value: 'grid', label: '网格吸附' },
    { value: 'beat', label: '节拍吸附' },
    { value: 'clip', label: '片段吸附' },
  ];

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      padding: '8px 16px',
      backgroundColor: '#111827',
      borderBottom: '1px solid #374151',
    }}>
      <button
        onClick={handleImportClick}
        style={buttonStyle}
      >
        📁 导入音频
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />

      <div style={{ width: '1px', height: '24px', backgroundColor: '#374151' }} />

      <button onClick={handleZoomOut} style={iconButtonStyle} title="缩小">
        −
      </button>
      <span style={{ color: '#9ca3af', fontSize: '12px', minWidth: '50px', textAlign: 'center' }}>
        {Math.round(zoomX)} px/s
      </span>
      <button onClick={handleZoomIn} style={iconButtonStyle} title="放大">
        +
      </button>

      <div style={{ width: '1px', height: '24px', backgroundColor: '#374151' }} />

      <select
        value={snapMode}
        onChange={(e) => setSnapMode(e.target.value as SnapMode)}
        style={selectStyle}
      >
        {snapModes.map((m) => (
          <option key={m.value} value={m.value}>{m.label}</option>
        ))}
      </select>

      <div style={{ flex: 1 }} />

      <button
        onClick={saveProject}
        style={{ ...buttonStyle, backgroundColor: '#059669' }}
      >
        💾 保存工程
      </button>
    </div>
  );
};

const buttonStyle: React.CSSProperties = {
  padding: '6px 14px',
  border: 'none',
  borderRadius: '6px',
  backgroundColor: '#4F46E5',
  color: '#fff',
  cursor: 'pointer',
  fontSize: '13px',
  fontWeight: 500,
};

const iconButtonStyle: React.CSSProperties = {
  width: '28px',
  height: '28px',
  border: 'none',
  borderRadius: '4px',
  backgroundColor: '#374151',
  color: '#fff',
  cursor: 'pointer',
  fontSize: '16px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const selectStyle: React.CSSProperties = {
  padding: '6px 10px',
  borderRadius: '6px',
  border: '1px solid #374151',
  backgroundColor: '#1f2937',
  color: '#fff',
  fontSize: '12px',
  cursor: 'pointer',
};
