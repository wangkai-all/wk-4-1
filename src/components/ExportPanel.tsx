import React from 'react';
import { useApp } from '../context/AppContext';
import { OfflineRenderer, MarkerExporter } from '../export';

export const ExportPanel: React.FC = () => {
  const { project, audioEngine, saveProject } = useApp();

  const audioBuffersMap = React.useMemo(() => {
    const map = new Map<string, AudioBuffer>();
    if (audioEngine) {
      // 注意：实际项目中需要从引擎获取所有 buffers
      // 这里简化处理
    }
    return map;
  }, [audioEngine]);

  const handleExportMix = async () => {
    if (!audioEngine) return;
    await saveProject();

    const buffers = new Map<string, AudioBuffer>();
    // 从 audioEngine 收集 buffer
    const renderer = new OfflineRenderer(project, buffers);

    try {
      const wavBuffer = await renderer.renderToWav();
      const blob = new Blob([wavBuffer], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name || 'mix'}.wav`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('导出失败:', e);
      alert('导出失败，请确保已导入音频文件');
    }
  };

  const handleExportByMarkers = async () => {
    if (!audioEngine) return;
    if (project.markers.filter((m) => m.isChapter).length === 0) {
      alert('请先添加章节标记点');
      return;
    }

    const buffers = new Map<string, AudioBuffer>();
    const exporter = new MarkerExporter(project, buffers);

    try {
      await exporter.exportAllChapters((current, total, filename) => {
        console.log(`导出中: ${current}/${total} - ${filename}`);
      });
    } catch (e) {
      console.error('按标记导出失败:', e);
      alert('导出失败');
    }
  };

  const handleAddMarker = () => {
    const time = audioEngine?.getCurrentTime() || 0;
    const name = prompt('标记名称:', `Marker ${project.markers.length + 1}`);
    if (name !== null) {
      const isChapter = confirm('是否作为章节标记？');
      // 这里需要调用 addMarker
    }
  };

  return (
    <div style={{
      padding: '16px',
      backgroundColor: '#1f2937',
      borderLeft: '1px solid #374151',
      width: '280px',
      overflowY: 'auto',
    }}>
      <h3 style={{ color: '#fff', margin: '0 0 12px 0', fontSize: '14px', fontWeight: 600 }}>
        导出
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
        <button
          onClick={handleExportMix}
          style={{
            padding: '10px',
            border: 'none',
            borderRadius: '6px',
            backgroundColor: '#4F46E5',
            color: '#fff',
            cursor: 'pointer',
            fontSize: '13px',
            fontWeight: 500,
          }}
        >
          🎵 导出混音 WAV
        </button>

        <button
          onClick={handleExportByMarkers}
          style={{
            padding: '10px',
            border: 'none',
            borderRadius: '6px',
            backgroundColor: '#059669',
            color: '#fff',
            cursor: 'pointer',
            fontSize: '13px',
            fontWeight: 500,
          }}
        >
          📑 按章节标记导出
        </button>
      </div>

      <h3 style={{ color: '#fff', margin: '0 0 12px 0', fontSize: '14px', fontWeight: 600 }}>
        快捷操作
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ color: '#9ca3af', fontSize: '12px', lineHeight: 1.6 }}>
          <strong style={{ color: '#d1d5db' }}>快捷键:</strong><br />
          空格键 - 播放/暂停<br />
          Delete - 删除选中片段<br />
          S - 在播放头处分割<br />
          拖拽片段 - 移动<br />
          拖拽边缘 - 裁剪<br />
        </div>
      </div>

      <h3 style={{ color: '#fff', margin: '20px 0 12px 0', fontSize: '14px', fontWeight: 600 }}>
        效果插件说明
      </h3>

      <div style={{ color: '#9ca3af', fontSize: '12px', lineHeight: 1.6 }}>
        <p style={{ margin: '0 0 8px 0' }}>
          <strong style={{ color: '#d1d5db' }}>增益 (Gain):</strong>
          调整轨道音量电平。
        </p>
        <p style={{ margin: '0 0 8px 0' }}>
          <strong style={{ color: '#d1d5db' }}>压缩器 (Compressor):</strong>
          动态范围压缩，使音量更平稳。
        </p>
        <p style={{ margin: '0 0 8px 0' }}>
          <strong style={{ color: '#d1d5db' }}>均衡器 (EQ):</strong>
          三段均衡，调整高低频。
        </p>
        <p style={{ margin: '0 0 8px 0' }}>
          <strong style={{ color: '#d1d5db' }}>降噪 (Noise Reduction):</strong>
          噪音门效果，降低背景噪声（占位实现）。
        </p>
      </div>

      <h3 style={{ color: '#fff', margin: '20px 0 12px 0', fontSize: '14px', fontWeight: 600 }}>
        项目信息
      </h3>

      <div style={{ color: '#9ca3af', fontSize: '12px' }}>
        <div>名称: {project.name}</div>
        <div>采样率: {project.sampleRate} Hz</div>
        <div>轨道数: {project.tracks.length - 1}</div>
        <div>片段数: {Object.keys(project.clips).length}</div>
        <div>标记数: {project.markers.length}</div>
      </div>
    </div>
  );
};
