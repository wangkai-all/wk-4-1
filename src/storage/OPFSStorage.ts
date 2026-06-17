export class OPFSStorage {
  private root: FileSystemDirectoryHandle | null = null;
  private projectsDir: FileSystemDirectoryHandle | null = null;
  private audioDir: FileSystemDirectoryHandle | null = null;

  async init(): Promise<void> {
    if (!('storage' in navigator) || !navigator.storage) {
      throw new Error('OPFS not supported');
    }
    this.root = await navigator.storage.getDirectory();
    this.projectsDir = await this.root.getDirectoryHandle('projects', { create: true });
    this.audioDir = await this.root.getDirectoryHandle('audio', { create: true });
  }

  async saveProjectJSON(projectId: string, data: string): Promise<void> {
    if (!this.projectsDir) throw new Error('OPFS not initialized');
    const fileHandle = await this.projectsDir.getFileHandle(`${projectId}.json`, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(data);
    await writable.close();
  }

  async getProjectJSON(projectId: string): Promise<string | null> {
    if (!this.projectsDir) throw new Error('OPFS not initialized');
    try {
      const fileHandle = await this.projectsDir.getFileHandle(`${projectId}.json`);
      const file = await fileHandle.getFile();
      return file.text();
    } catch {
      return null;
    }
  }

  async deleteProject(projectId: string): Promise<void> {
    if (!this.projectsDir) throw new Error('OPFS not initialized');
    try {
      await this.projectsDir.removeEntry(`${projectId}.json`);
    } catch {
      // ignore
    }
  }

  async saveAudioFile(audioId: string, arrayBuffer: ArrayBuffer): Promise<void> {
    if (!this.audioDir) throw new Error('OPFS not initialized');
    const fileHandle = await this.audioDir.getFileHandle(`${audioId}.bin`, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(arrayBuffer);
    await writable.close();
  }

  async getAudioFile(audioId: string): Promise<ArrayBuffer | null> {
    if (!this.audioDir) throw new Error('OPFS not initialized');
    try {
      const fileHandle = await this.audioDir.getFileHandle(`${audioId}.bin`);
      const file = await fileHandle.getFile();
      return file.arrayBuffer();
    } catch {
      return null;
    }
  }

  async deleteAudioFile(audioId: string): Promise<void> {
    if (!this.audioDir) throw new Error('OPFS not initialized');
    try {
      await this.audioDir.removeEntry(`${audioId}.bin`);
    } catch {
      // ignore
    }
  }

  async listProjects(): Promise<string[]> {
    if (!this.projectsDir) throw new Error('OPFS not initialized');
    const names: string[] = [];
    const dir = this.projectsDir as any;
    if (dir.values) {
      for await (const entry of dir.values()) {
        if (entry.kind === 'file' && entry.name.endsWith('.json')) {
          names.push(entry.name.replace('.json', ''));
        }
      }
    }
    return names;
  }

  isSupported(): boolean {
    return 'storage' in navigator && !!navigator.storage;
  }
}

export const opfsStorage = new OPFSStorage();
