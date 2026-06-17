import React from 'react';
import { useApp } from '../context/AppContext';
import { formatTime } from '../timeline/timeUtils';

export const TransportControls: React.FC = () => {
  const { isPlaying, playhead, play, pause, stop, togglePlay, seek } = useApp();

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    seek(time);
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      padding: '12px 16px',
      backgroundColor: '#1f2937',
      borderBottom: '1px solid #374151',
    }}>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          onClick={stop}
          style={buttonStyle}
          title="停止"
        >
          ⏹
        </button>
        <button
          onClick={togglePlay}
          style={{ ...buttonStyle, backgroundColor: '#4F46E5', minWidth: '60px' }}
          title={isPlaying ? '暂停' : '播放'}
        >
          {isPlaying ? '⏸ 暂停' : '▶ 播放'}
        </button>
      </div>

      <div style={{
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#fff',
        minWidth: '120px',
        textAlign: 'center',
      }}>
        {formatTime(playhead)}
      </div>
    </div>
  );
};

const buttonStyle: React.CSSProperties = {
  padding: '8px 16px',
  border: 'none',
  borderRadius: '6px',
  backgroundColor: '#374151',
  color: '#fff',
  cursor: 'pointer',
  fontSize: '14px',
};
