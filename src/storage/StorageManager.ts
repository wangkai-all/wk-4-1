import type { ProjectData } from '../models/types';
import { projectStore } from './ProjectStore';
import { opfsStorage } from './OPFSStorage';
import { WaveformManager } from '../waveform';

export class StorageManager {
  private useOPFS: boolean = false;

  async init(): Promise<void> {
    try {
      await opfsStorage.init();
      this.useOPFS = opfsStorage.isSupported();
    } catch {
      this.useOPFS = false;
    }
    await projectStore.init();
  }

  async saveProject(project: ProjectData): Promise<void> {
    project.updatedAt = Date.now();
    await projectStore.saveProject(project);

    if (this.useOPFS) {
      try {
        const json = JSON.stringify(project);
        await opfsStorage.saveProjectJSON(project.id, json);
      } catch (e) {
        console.warn('OPFS save failed, using IndexedDB only', e);
      }
    }
  }

  async loadProject(id: string): Promise<ProjectData | undefined> {
    let project = await projectStore.getProject(id);

    if (!project && this.useOPFS) {
      try {
        const json = await opfsStorage.getProjectJSON(id);
        if (json) {
          project = JSON.parse(json);
        }
      } catch (e) {
        console.warn('OPFS load failed', e);
      }
    }

    return project;
  }

  async deleteProject(id: string): Promise<void> {
    await projectStore.deleteProject(id);
    if (this.useOPFS) {
      try {
        await opfsStorage.deleteProject(id);
      } catch (e) {
        console.warn('OPFS delete failed', e);
      }
    }
  }

  async listProjects(): Promise<{ id: string; name: string; updatedAt: number }[]> {
    return projectStore.listProjects();
  }

  async saveAudioBuffer(id: string, name: string, buffer: ArrayBuffer): Promise<void> {
    await projectStore.saveAudioBuffer(id, name, buffer);

    if (this.useOPFS) {
      try {
        await opfsStorage.saveAudioFile(id, buffer);
      } catch (e) {
        console.warn('OPFS audio save failed', e);
      }
    }
  }

  async loadAudioBuffer(id: string): Promise<ArrayBuffer | undefined> {
    let buffer = await projectStore.getAudioBuffer(id);

    if (!buffer && this.useOPFS) {
      try {
        const opfsBuffer = await opfsStorage.getAudioFile(id);
        if (opfsBuffer) {
          buffer = opfsBuffer;
        }
      } catch (e) {
        console.warn('OPFS audio load failed', e);
      }
    }

    return buffer;
  }

  async saveWaveform(id: string, peaksBuffer: ArrayBuffer): Promise<void> {
    await projectStore.saveWaveform(id, peaksBuffer);
  }

  async loadWaveform(id: string): Promise<ArrayBuffer | undefined> {
    return projectStore.getWaveform(id);
  }

  close(): void {
    projectStore.close();
  }
}

export const storageManager = new StorageManager();
