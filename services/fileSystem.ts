export interface NebulaFile {
  name: string;
  content: string;
  type: string;
  lastModified: number;
}

const STORAGE_PREFIX = 'nebula_fs_';
const INDEX_KEY = 'nebula_fs_index';

// Helper to get the list of filenames
const getIndex = (): string[] => {
  try {
    const data = localStorage.getItem(INDEX_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

// Helper to save the list of filenames
const saveIndex = (index: string[]) => {
  localStorage.setItem(INDEX_KEY, JSON.stringify(index));
};

export const fileSystem = {
  /**
   * Returns a list of all filenames stored in the system.
   */
  listFiles: (): string[] => {
    return getIndex();
  },

  /**
   * Saves a file to local storage.
   * If the file exists, it overwrites it.
   * Throws an error if storage is full.
   */
  saveFile: (name: string, content: string, type: string = 'text/plain'): boolean => {
    try {
      const index = getIndex();
      
      const file: NebulaFile = {
        name,
        content,
        type,
        lastModified: Date.now(),
      };
      
      // Try saving content first to ensure we have space
      localStorage.setItem(`${STORAGE_PREFIX}${name}`, JSON.stringify(file));
      
      // If successful, update index if needed
      if (!index.includes(name)) {
        index.push(name);
        saveIndex(index);
      }
      return true;
    } catch (e) {
      console.error("FileSystem Error:", e);
      throw new Error("Storage full or unavailable");
    }
  },

  /**
   * Reads a file from local storage.
   */
  readFile: (name: string): NebulaFile | null => {
    const data = localStorage.getItem(`${STORAGE_PREFIX}${name}`);
    if (!data) return null;
    
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  },

  /**
   * Deletes a file from local storage.
   */
  deleteFile: (name: string) => {
    const index = getIndex();
    const newIndex = index.filter(i => i !== name);
    saveIndex(newIndex);
    localStorage.removeItem(`${STORAGE_PREFIX}${name}`);
  }
};