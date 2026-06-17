import React, { useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Toolbar } from './components/Toolbar';
import { TransportControls } from './components/TransportControls';
import { Timeline } from './components/Timeline';
import { ExportPanel } from './components/ExportPanel';
import { storageManager } from './storage';

const AppContent: React.FC = () => {
  const { project, initAudioEngine, togglePlay, addMarker, removeMarker } = useApp();

  useEffect(() => {
    storageManager.init().catch(console.error);
  }, []);

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        await initAudioEngine();
        togglePlay();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, initAudioEngine]);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      backgroundColor: '#0f172a',
      color: '#fff',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      overflow: 'hidden',
    }}>
      <header style={{
        padding: '10px 16px',
        backgroundColor: '#020617',
        borderBottom: '1px solid #374151',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
      }}>
        <h1 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: '#fff' }}>
          🎛️ 多轨音频编辑器
        </h1>
        <span style={{ color: '#6b7280', fontSize: '12px' }}>
          {project.name}
        </span>
      </header>

      <Toolbar />
      <TransportControls />

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <Timeline />
        <ExportPanel />
      </div>

      <footer style={{
        padding: '6px 16px',
        backgroundColor: '#020617',
        borderTop: '1px solid #374151',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontSize: '11px',
        color: '#6b7280',
      }}>
        <span>采样率: {project.sampleRate} Hz | 轨道: {project.tracks.length - 1} | 片段: {Object.keys(project.clips).length}</span>
        <span>多轨音频编辑器 v0.1.0</span>
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
};
