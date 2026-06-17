import { openDB, IDBPDatabase } from 'idb';
import type { ProjectData, AudioBufferRef } from '../models/types';

const DB_NAME = 'multi-track-audio-editor';
const DB_VERSION = 1;

interface ProjectStoreSchema {
  projects: {
    key: string;
    value: ProjectData;
  };
  audioBuffers: {
    key: string;
    value: { id: string; name: string; arrayBuffer: ArrayBuffer };
  };
  waveforms: {
    key: string;
    value: { id: string; peaksBuffer: ArrayBuffer };
  };
}

export class ProjectStore {
  private db: IDBPDatabase | null = null;

  async init(): Promise<void> {
    if (this.db) return;

    this.db = await openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          db.createObjectStore('projects', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('audioBuffers')) {
          db.createObjectStore('audioBuffers', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('waveforms')) {
          db.createObjectStore('waveforms', { keyPath: 'id' });
        }
      },
    });
  }

  async saveProject(project: ProjectData): Promise<void> {
    if (!this.db) throw new Error('DB not initialized');
    await this.db.put('projects', project);
  }

  async getProject(id: string): Promise<ProjectData | undefined> {
    if (!this.db) throw new Error('DB not initialized');
    return this.db.get('projects', id);
  }

  async deleteProject(id: string): Promise<void> {
    if (!this.db) throw new Error('DB not initialized');
    await this.db.delete('projects', id);
  }

  async listProjects(): Promise<{ id: string; name: string; updatedAt: number }[]> {
    if (!this.db) throw new Error('DB not initialized');
    const projects = await this.db.getAll('projects');
    return projects.map((p: any) => ({
      id: p.id,
      name: p.name,
      updatedAt: p.updatedAt,
    }));
  }

  async saveAudioBuffer(id: string, name: string, arrayBuffer: ArrayBuffer): Promise<void> {
    if (!this.db) throw new Error('DB not initialized');
    await this.db.put('audioBuffers', { id, name, arrayBuffer });
  }

  async getAudioBuffer(id: string): Promise<ArrayBuffer | undefined> {
    if (!this.db) throw new Error('DB not initialized');
    const entry = await this.db.get('audioBuffers', id);
    return entry?.arrayBuffer;
  }

  async deleteAudioBuffer(id: string): Promise<void> {
    if (!this.db) throw new Error('DB not initialized');
    await this.db.delete('audioBuffers', id);
  }

  async saveWaveform(id: string, peaksBuffer: ArrayBuffer): Promise<void> {
    if (!this.db) throw new Error('DB not initialized');
    await this.db.put('waveforms', { id, peaksBuffer });
  }

  async getWaveform(id: string): Promise<ArrayBuffer | undefined> {
    if (!this.db) throw new Error('DB not initialized');
    const entry = await this.db.get('waveforms', id);
    return entry?.peaksBuffer;
  }

  async deleteWaveform(id: string): Promise<void> {
    if (!this.db) throw new Error('DB not initialized');
    await this.db.delete('waveforms', id);
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}

export const projectStore = new ProjectStore();
