import React from 'react';
import type { TrackData } from '../models/types';

interface TrackHeaderProps {
  track: TrackData;
  isSelected: boolean;
  onSelect: (trackId: string) => void;
  onGainChange: (trackId: string, gain: number) => void;
  onMuteToggle: (trackId: string) => void;
  onSoloToggle: (trackId: string) => void;
  onRemove: (trackId: string) => void;
  onAddEffect: (trackId: string, type: any) => void;
}

export const TrackHeader: React.FC<TrackHeaderProps> = ({
  track,
  isSelected,
  onSelect,
  onGainChange,
  onMuteToggle,
  onSoloToggle,
  onRemove,
  onAddEffect,
}) => {
  const handleGainChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const db = parseFloat(e.target.value);
    const gain = Math.pow(10, db / 20);
    onGainChange(track.id, gain);
  };

  const gainDb = track.gain > 0 ? 20 * Math.log10(track.gain) : -60;

  return (
    <div
      onClick={() => onSelect(track.id)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        padding: '8px 12px',
        backgroundColor: isSelected ? '#374151' : '#1f2937',
        borderBottom: '1px solid #374151',
        cursor: 'pointer',
        minWidth: '180px',
        gap: '6px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div
          style={{
            width: '12px',
            height: '12px',
            borderRadius: '3px',
            backgroundColor: track.color,
          }}
        />
        <span style={{
          color: '#fff',
          fontWeight: 500,
          fontSize: '13px',
          flex: 1,
        }}>
          {track.name}
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove(track.id);
          }}
          style={{
            background: 'none',
            border: 'none',
            color: '#9ca3af',
            cursor: 'pointer',
            fontSize: '14px',
            padding: '2px 4px',
          }}
          title="删除轨道"
        >
          ✕
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onMuteToggle(track.id);
          }}
          style={{
            width: '24px',
            height: '20px',
            border: 'none',
            borderRadius: '3px',
            backgroundColor: track.muted ? '#ef4444' : '#4b5563',
            color: '#fff',
            cursor: 'pointer',
            fontSize: '10px',
            fontWeight: 600,
          }}
          title="静音"
        >
          M
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSoloToggle(track.id);
          }}
          style={{
            width: '24px',
            height: '20px',
            border: 'none',
            borderRadius: '3px',
            backgroundColor: track.solo ? '#f59e0b' : '#4b5563',
            color: '#fff',
            cursor: 'pointer',
            fontSize: '10px',
            fontWeight: 600,
          }}
          title="独奏"
        >
          S
        </button>
        <div style={{ flex: 1 }}>
          <input
            type="range"
            min="-60"
            max="12"
            step="0.5"
            value={Math.max(-60, Math.min(12, gainDb))}
            onChange={handleGainChange}
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', height: '4px' }}
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
        {track.type !== 'master' && (
          <>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAddEffect(track.id, 'eq');
              }}
              style={smallBtnStyle}
              title="添加均衡器"
            >
              EQ
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAddEffect(track.id, 'compressor');
              }}
              style={smallBtnStyle}
              title="添加压缩器"
            >
              COMP
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAddEffect(track.id, 'gain');
              }}
              style={smallBtnStyle}
              title="添加增益"
            >
              GAIN
            </button>
          </>
        )}
      </div>
    </div>
  );
};

const smallBtnStyle: React.CSSProperties = {
  padding: '2px 6px',
  fontSize: '9px',
  fontWeight: 600,
  border: '1px solid #4b5563',
  borderRadius: '3px',
  backgroundColor: '#374151',
  color: '#d1d5db',
  cursor: 'pointer',
};
