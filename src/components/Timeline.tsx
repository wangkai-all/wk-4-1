import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { TimelineRuler } from './TimelineRuler';
import { TrackHeader } from './TrackHeader';
import { ClipItem } from './ClipItem';
import { ClipDragHandler, type DragMode } from '../timeline/ClipDragHandler';
import type { AudioClipData } from '../models/types';

const TRACK_HEIGHT = 80;

export const Timeline: React.FC = () => {
  const {
    project,
    playhead,
    zoomX,
    scrollX,
    snapMode,
    selectedClipId,
    waveformManager,
    moveClip,
    trimClipStart,
    trimClipEnd,
    setClipFadeIn,
    setClipFadeOut,
    selectClip,
    selectTrack,
    setTrackGain,
    setTrackMute,
    setTrackSolo,
    removeTrack,
    addTrack,
    addEffect,
    seek,
    splitClip,
    deleteClip,
  } = useApp();

  const timelineRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState(800);

  const pixelsPerSecond = zoomX;

  const audioTracks = project.tracks.filter((id) => id !== project.masterTrackId);

  const allClips = Object.values(project.clips) as AudioClipData[];

  const dragHandlerRef = useRef<ClipDragHandler | null>(null);

  useEffect(() => {
    const updateWidth = () => {
      if (timelineRef.current) {
        setViewportWidth(timelineRef.current.clientWidth);
      }
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const handleDragStart = useCallback(
    (mode: DragMode, clip: AudioClipData, e: React.MouseEvent) => {
      if (!dragHandlerRef.current) {
        dragHandlerRef.current = new ClipDragHandler(
          {
            snapMode,
            snapValue: 0.1,
            bpm: project.tempo,
            clips: allClips,
            pixelsPerSecond,
          },
          (clipId, updates) => {
            if (updates.startTime !== undefined && updates.endTime !== undefined) {
              if (updates.sourceStart !== undefined) {
                trimClipStart(clipId, updates.startTime);
              } else if (updates.sourceEnd !== undefined) {
                trimClipEnd(clipId, updates.endTime);
              } else {
                moveClip(clipId, updates.startTime);
              }
            }
            if (updates.fadeIn !== undefined) {
              setClipFadeIn(clipId, updates.fadeIn);
            }
            if (updates.fadeOut !== undefined) {
              setClipFadeOut(clipId, updates.fadeOut);
            }
          },
          () => {}
        );
      }

      dragHandlerRef.current.updateOptions({
        snapMode,
        clips: allClips,
        pixelsPerSecond,
      });

      dragHandlerRef.current.startDrag(mode, clip, e.clientX, pixelsPerSecond);

      const handleMouseMove = (e: MouseEvent) => {
        dragHandlerRef.current?.drag(e.clientX);
      };

      const handleMouseUp = () => {
        dragHandlerRef.current?.endDrag();
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    },
    [snapMode, allClips, pixelsPerSecond, moveClip, trimClipStart, trimClipEnd, setClipFadeIn, setClipFadeOut, project.tempo]
  );

  const handleTimelineClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.role === 'track-content') {
      selectClip(null);
      const rect = contentRef.current?.getBoundingClientRect();
      if (rect) {
        const x = e.clientX - rect.left + scrollX;
        const time = x / pixelsPerSecond;
        seek(time);
      }
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    // 可以在这里处理滚动
  };

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!selectedClipId) return;

      const clip = project.clips[selectedClipId] as AudioClipData;
      if (!clip) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteClip(selectedClipId);
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        splitClip(selectedClipId, playhead);
      }
    },
    [selectedClipId, project.clips, deleteClip, splitClip, playhead]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const getPeaksForClip = (clip: AudioClipData) => {
    return waveformManager.getPeaks(clip.audioBufferId) || null;
  };

  const getAudioBufferDuration = (audioBufferId: string): number => {
    const peaks = waveformManager.getPeaks(audioBufferId);
    if (peaks) {
      return peaks.length * peaks.samplesPerPixel / project.sampleRate;
    }
    return 0;
  };

  const totalWidth = Math.max(project.duration * pixelsPerSecond, viewportWidth);

  return (
    <div
      ref={timelineRef}
      style={{
        display: 'flex',
        flex: 1,
        overflow: 'hidden',
        backgroundColor: '#0f172a',
      }}
      onClick={handleTimelineClick}
    >
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        borderRight: '1px solid #374151',
        flexShrink: 0,
      }}>
        <div style={{
          height: '30px',
          backgroundColor: '#111827',
          borderBottom: '1px solid #374151',
          display: 'flex',
          alignItems: 'center',
          padding: '0 12px',
          justifyContent: 'space-between',
        }}>
          <span style={{ color: '#9ca3af', fontSize: '12px' }}>轨道</span>
          <button
            onClick={() => addTrack('New Track')}
            style={{
              padding: '2px 8px',
              fontSize: '12px',
              backgroundColor: '#4F46E5',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            + 添加轨道
          </button>
        </div>

        <div style={{ overflowY: 'auto', overflowX: 'hidden' }}>
          {audioTracks.map((trackId) => {
            const trackClips = allClips.filter((c) => c.trackId === trackId);
            const track: any = {
              id: trackId,
              name: `Track ${trackId.slice(0, 4)}`,
              type: 'audio',
              color: '#4F46E5',
              gain: 1,
              pan: 0,
              muted: false,
              solo: false,
              clips: trackClips.map((c) => c.id),
              effects: [],
            };

            return (
              <TrackHeader
                key={trackId}
                track={track}
                isSelected={false}
                onSelect={selectTrack}
                onGainChange={setTrackGain}
                onMuteToggle={(id) => setTrackMute(id, !track.muted)}
                onSoloToggle={(id) => setTrackSolo(id, !track.solo)}
                onRemove={removeTrack}
                onAddEffect={addEffect}
              />
            );
          })}
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', position: 'relative' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 10 }}>
          <TimelineRuler
            duration={project.duration}
            pixelsPerSecond={pixelsPerSecond}
            scrollX={scrollX}
            viewportWidth={viewportWidth - 200}
            playhead={playhead}
            onSeek={seek}
            bpm={project.tempo}
          />
        </div>

        <div
          ref={contentRef}
          data-role="track-content"
          onScroll={handleScroll}
          style={{
            position: 'relative',
            width: `${totalWidth}px`,
            minWidth: '100%',
          }}
        >
          {audioTracks.map((trackId, trackIndex) => (
            <div
              key={trackId}
              data-role="track-content"
              style={{
                position: 'relative',
                height: `${TRACK_HEIGHT}px`,
                borderBottom: '1px solid #1e293b',
                backgroundColor: trackIndex % 2 === 0 ? '#0f172a' : '#0c1220',
              }}
            >
              {allClips
                .filter((c) => c.trackId === trackId)
                .map((clip) => (
                  <ClipItem
                    key={clip.id}
                    clip={clip}
                    pixelsPerSecond={pixelsPerSecond}
                    trackHeight={TRACK_HEIGHT}
                    isSelected={selectedClipId === clip.id}
                    peaks={getPeaksForClip(clip)}
                    audioBufferDuration={getAudioBufferDuration(clip.audioBufferId)}
                    color="#4F46E5"
                    onSelect={selectClip}
                    onDragStart={handleDragStart}
                  />
                ))}
            </div>
          ))}

          <div
            style={{
              position: 'absolute',
              left: `${playhead * pixelsPerSecond}px`,
              top: 0,
              bottom: 0,
              width: '2px',
              backgroundColor: '#ef4444',
              zIndex: 50,
              pointerEvents: 'none',
            }}
          />
        </div>
      </div>
    </div>
  );
};
