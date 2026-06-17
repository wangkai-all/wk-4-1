import React, { createContext, useContext, useState, useCallback, useRef, useEffect, useMemo } from 'react';
import type { ProjectData, TrackData, ClipData, MarkerData, EffectData, SnapMode } from '../models/types';
import { createProject, createTrack, createAudioClip, createEffect, createMarker } from '../models/factories';
import { AudioEngine } from '../engine';
import { WaveformManager } from '../waveform';
import { storageManager } from '../storage';

interface AppContextType {
  project: ProjectData;
  audioEngine: AudioEngine | null;
  waveformManager: WaveformManager;
  playhead: number;
  isPlaying: boolean;
  zoomX: number;
  scrollX: number;
  snapMode: SnapMode;
  selectedClipId: string | null;
  selectedTrackId: string | null;

  setProject: (project: ProjectData) => void;
  initAudioEngine: () => Promise<void>;
  importAudioFile: (file: File) => Promise<void>;
  play: () => void;
  pause: () => void;
  stop: () => void;
  togglePlay: () => void;
  seek: (time: number) => void;
  setZoomX: (zoom: number) => void;
  setScrollX: (scroll: number) => void;
  setSnapMode: (mode: SnapMode) => void;
  selectClip: (clipId: string | null) => void;
  selectTrack: (trackId: string | null) => void;

  addTrack: (name: string) => void;
  removeTrack: (trackId: string) => void;
  setTrackGain: (trackId: string, gain: number) => void;
  setTrackMute: (trackId: string, muted: boolean) => void;
  setTrackSolo: (trackId: string, solo: boolean) => void;

  moveClip: (clipId: string, startTime: number) => void;
  trimClipStart: (clipId: string, newStart: number) => void;
  trimClipEnd: (clipId: string, newEnd: number) => void;
  setClipFadeIn: (clipId: string, fadeIn: number) => void;
  setClipFadeOut: (clipId: string, fadeOut: number) => void;
  splitClip: (clipId: string, time: number) => void;
  deleteClip: (clipId: string) => void;

  addEffect: (trackId: string, type: EffectData['type']) => void;
  removeEffect: (trackId: string, effectId: string) => void;
  setEffectParam: (trackId: string, effectId: string, param: string, value: number) => void;
  toggleEffectBypass: (trackId: string, effectId: string) => void;

  addMarker: (time: number, name: string, isChapter?: boolean) => void;
  removeMarker: (markerId: string) => void;

  saveProject: () => Promise<void>;
  loadProject: (id: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | null>(null);

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [project, setProject] = useState<ProjectData>(() => {
    const p = createProject('Untitled Project', 44100);
    const track = createTrack('Track 1');
    p.tracks.unshift(track.id);
    return p;
  });

  const audioEngineRef = useRef<AudioEngine | null>(null);
  const waveformManagerRef = useRef<WaveformManager>(new WaveformManager());

  const [playhead, setPlayhead] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [zoomX, setZoomX] = useState(100);
  const [scrollX, setScrollX] = useState(0);
  const [snapMode, setSnapMode] = useState<SnapMode>('grid');
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);

  const projectRef = useRef(project);
  projectRef.current = project;

  const initAudioEngine = useCallback(async () => {
    if (audioEngineRef.current) return;

    const engine = new AudioEngine(projectRef.current);
    await engine.init();

    engine.getTransport().addListener({
      onTimeUpdate: (time) => setPlayhead(time),
      onStateChange: (state) => setIsPlaying(state === 'playing'),
    });

    audioEngineRef.current = engine;
  }, []);

  const importAudioFile = useCallback(async (file: File) => {
    if (!audioEngineRef.current) {
      await initAudioEngine();
    }

    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await audioEngineRef.current!.getContext().decodeAudioData(arrayBuffer.slice(0));

    const bufferId = `audio_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    await storageManager.saveAudioBuffer(bufferId, file.name, arrayBuffer);

    audioEngineRef.current!.addAudioBuffer(bufferId, audioBuffer);
    waveformManagerRef.current.setAudioBuffer(bufferId, audioBuffer);

    await waveformManagerRef.current.getOrCreatePeaks(bufferId);

    const peaks = waveformManagerRef.current.getPeaks(bufferId);
    if (peaks) {
      const peaksBuffer = WaveformManager.serialize(peaks);
      await storageManager.saveWaveform(bufferId, peaksBuffer);
    }

    setProject((prev) => {
      const newProject = { ...prev };
      const audioTracks = prev.tracks.filter((id) => id !== prev.masterTrackId);

      let targetTrackId = audioTracks[0];
      if (!targetTrackId) {
        const newTrack = createTrack('Track 1');
        newProject.tracks = [newTrack.id, ...prev.tracks];
        targetTrackId = newTrack.id;
      }

      const existingClips = Object.values(prev.clips).filter(
        (c) => c.trackId === targetTrackId
      );
      const startTime = existingClips.length > 0
        ? Math.max(...existingClips.map((c) => c.endTime))
        : 0;

      const clip = createAudioClip(targetTrackId, bufferId, startTime, audioBuffer.duration, file.name);
      newProject.clips = { ...prev.clips, [clip.id]: clip };
      newProject.duration = Math.max(prev.duration, clip.endTime + 5);

      return newProject;
    });

    setTimeout(() => {
      audioEngineRef.current?.scheduleRealtimeClips();
    }, 100);
  }, [initAudioEngine]);

  const play = useCallback(() => {
    audioEngineRef.current?.play();
  }, []);

  const pause = useCallback(() => {
    audioEngineRef.current?.pause();
  }, []);

  const stop = useCallback(() => {
    audioEngineRef.current?.stop();
  }, []);

  const togglePlay = useCallback(() => {
    audioEngineRef.current?.togglePlay();
  }, []);

  const seek = useCallback((time: number) => {
    audioEngineRef.current?.seek(time);
    setPlayhead(time);
  }, []);

  const addTrack = useCallback((name: string) => {
    setProject((prev) => {
      const track = createTrack(name);
      return {
        ...prev,
        tracks: [track.id, ...prev.tracks],
      };
    });
  }, []);

  const removeTrack = useCallback((trackId: string) => {
    setProject((prev) => {
      const newClips = { ...prev.clips };
      for (const clip of Object.values(newClips)) {
        if (clip.trackId === trackId) {
          delete newClips[clip.id];
        }
      }
      return {
        ...prev,
        tracks: prev.tracks.filter((id) => id !== trackId),
        clips: newClips,
      };
    });
  }, []);

  const setTrackGain = useCallback((trackId: string, gain: number) => {
    audioEngineRef.current?.getMixer().setTrackGain(trackId, gain);
  }, []);

  const setTrackMute = useCallback((trackId: string, muted: boolean) => {
    audioEngineRef.current?.getMixer().setTrackMute(trackId, muted);
  }, []);

  const setTrackSolo = useCallback((trackId: string, solo: boolean) => {
    audioEngineRef.current?.getMixer().setTrackSolo(trackId, solo);
  }, []);

  const moveClip = useCallback((clipId: string, startTime: number) => {
    setProject((prev) => {
      const clip = prev.clips[clipId];
      if (!clip) return prev;

      const duration = clip.endTime - clip.startTime;
      const newClip = {
        ...clip,
        startTime,
        endTime: startTime + duration,
      };

      const newDuration = Math.max(prev.duration, newClip.endTime + 5);

      return {
        ...prev,
        duration: newDuration,
        clips: { ...prev.clips, [clipId]: newClip },
      };
    });
  }, []);

  const trimClipStart = useCallback((clipId: string, newStart: number) => {
    setProject((prev) => {
      const clip = prev.clips[clipId];
      if (!clip || newStart >= clip.endTime) return prev;

      const delta = newStart - clip.startTime;
      return {
        ...prev,
        clips: {
          ...prev.clips,
          [clipId]: {
            ...clip,
            startTime: newStart,
            sourceStart: clip.sourceStart + delta,
          },
        },
      };
    });
  }, []);

  const trimClipEnd = useCallback((clipId: string, newEnd: number) => {
    setProject((prev) => {
      const clip = prev.clips[clipId];
      if (!clip || newEnd <= clip.startTime) return prev;

      const delta = clip.endTime - newEnd;
      return {
        ...prev,
        clips: {
          ...prev.clips,
          [clipId]: {
            ...clip,
            endTime: newEnd,
            sourceEnd: clip.sourceEnd - delta,
          },
        },
      };
    });
  }, []);

  const setClipFadeIn = useCallback((clipId: string, fadeIn: number) => {
    setProject((prev) => {
      const clip = prev.clips[clipId];
      if (!clip) return prev;

      const maxFade = (clip.endTime - clip.startTime) * 0.5;
      const safeFade = Math.max(0, Math.min(fadeIn, maxFade));

      return {
        ...prev,
        clips: {
          ...prev.clips,
          [clipId]: { ...clip, fadeIn: safeFade },
        },
      };
    });
  }, []);

  const setClipFadeOut = useCallback((clipId: string, fadeOut: number) => {
    setProject((prev) => {
      const clip = prev.clips[clipId];
      if (!clip) return prev;

      const maxFade = (clip.endTime - clip.startTime) * 0.5;
      const safeFade = Math.max(0, Math.min(fadeOut, maxFade));

      return {
        ...prev,
        clips: {
          ...prev.clips,
          [clipId]: { ...clip, fadeOut: safeFade },
        },
      };
    });
  }, []);

  const splitClip = useCallback((clipId: string, time: number) => {
    setProject((prev) => {
      const clip = prev.clips[clipId];
      if (!clip) return prev;
      if (time <= clip.startTime || time >= clip.endTime) return prev;

      const splitRatio = (time - clip.startTime) / (clip.endTime - clip.startTime);
      const sourceSplitPoint = clip.sourceStart + (clip.sourceEnd - clip.sourceStart) * splitRatio;

      const leftClip = {
        ...clip,
        endTime: time,
        sourceEnd: sourceSplitPoint,
        fadeOut: 0,
      };

      const rightClip = {
        ...clip,
        id: `clip_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        startTime: time,
        sourceStart: sourceSplitPoint,
        fadeIn: 0,
        name: clip.name + ' (2)',
      };

      return {
        ...prev,
        clips: {
          ...prev.clips,
          [clipId]: leftClip,
          [rightClip.id]: rightClip,
        },
      };
    });
  }, []);

  const deleteClip = useCallback((clipId: string) => {
    setProject((prev) => {
      const newClips = { ...prev.clips };
      delete newClips[clipId];
      return { ...prev, clips: newClips };
    });
    setSelectedClipId(null);
  }, []);

  const selectClip = useCallback((clipId: string | null) => {
    setSelectedClipId(clipId);
  }, []);

  const selectTrack = useCallback((trackId: string | null) => {
    setSelectedTrackId(trackId);
  }, []);

  const addEffect = useCallback((trackId: string, type: EffectData['type']) => {
    setProject((prev) => {
      const effect = createEffect(type);
      const track = prev.tracks.find((t) => t === trackId);
      return {
        ...prev,
        effects: { ...prev.effects, [effect.id]: effect },
      };
    });
  }, []);

  const removeEffect = useCallback((trackId: string, effectId: string) => {
    setProject((prev) => {
      const newEffects = { ...prev.effects };
      delete newEffects[effectId];
      return { ...prev, effects: newEffects };
    });
  }, []);

  const setEffectParam = useCallback((trackId: string, effectId: string, param: string, value: number) => {
    audioEngineRef.current?.getMixer().setEffectParam(trackId, effectId, param, value);
    setProject((prev) => {
      const effect = prev.effects[effectId];
      if (!effect) return prev;
      return {
        ...prev,
        effects: {
          ...prev.effects,
          [effectId]: { ...effect, params: { ...effect.params, [param]: value } },
        },
      };
    });
  }, []);

  const toggleEffectBypass = useCallback((trackId: string, effectId: string) => {
    audioEngineRef.current?.getMixer().setEffectBypass(trackId, effectId, !project.effects[effectId]?.bypassed);
    setProject((prev) => {
      const effect = prev.effects[effectId];
      if (!effect) return prev;
      return {
        ...prev,
        effects: {
          ...prev.effects,
          [effectId]: { ...effect, bypassed: !effect.bypassed },
        },
      };
    });
  }, [project.effects]);

  const addMarker = useCallback((time: number, name: string, isChapter: boolean = false) => {
    setProject((prev) => {
      const marker = createMarker(time, name, isChapter);
      const markers = [...prev.markers, marker].sort((a, b) => a.time - b.time);
      return { ...prev, markers };
    });
  }, []);

  const removeMarker = useCallback((markerId: string) => {
    setProject((prev) => ({
      ...prev,
      markers: prev.markers.filter((m) => m.id !== markerId),
    }));
  }, []);

  const saveProject = useCallback(async () => {
    await storageManager.saveProject(projectRef.current);
  }, []);

  const loadProject = useCallback(async (id: string) => {
    const loaded = await storageManager.loadProject(id);
    if (loaded) {
      setProject(loaded);
    }
  }, []);

  const value = useMemo(
    () => ({
      project,
      audioEngine: audioEngineRef.current,
      waveformManager: waveformManagerRef.current,
      playhead,
      isPlaying,
      zoomX,
      scrollX,
      snapMode,
      selectedClipId,
      selectedTrackId,
      setProject,
      initAudioEngine,
      importAudioFile,
      play,
      pause,
      stop,
      togglePlay,
      seek,
      setZoomX,
      setScrollX,
      setSnapMode,
      selectClip,
      selectTrack,
      addTrack,
      removeTrack,
      setTrackGain,
      setTrackMute,
      setTrackSolo,
      moveClip,
      trimClipStart,
      trimClipEnd,
      setClipFadeIn,
      setClipFadeOut,
      splitClip,
      deleteClip,
      addEffect,
      removeEffect,
      setEffectParam,
      toggleEffectBypass,
      addMarker,
      removeMarker,
      saveProject,
      loadProject,
    }),
    [
      project,
      playhead,
      isPlaying,
      zoomX,
      scrollX,
      snapMode,
      selectedClipId,
      selectedTrackId,
      initAudioEngine,
      importAudioFile,
      play,
      pause,
      stop,
      togglePlay,
      seek,
      addTrack,
      removeTrack,
      setTrackGain,
      setTrackMute,
      setTrackSolo,
      moveClip,
      trimClipStart,
      trimClipEnd,
      setClipFadeIn,
      setClipFadeOut,
      splitClip,
      deleteClip,
      selectClip,
      selectTrack,
      addEffect,
      removeEffect,
      setEffectParam,
      toggleEffectBypass,
      addMarker,
      removeMarker,
      saveProject,
      loadProject,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
