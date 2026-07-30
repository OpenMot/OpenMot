import type { CanvasConfig, Layer } from '../types/motion';

export interface MotionProject {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  canvasConfig: CanvasConfig;
  layers: Layer[];
}

const STORAGE_KEY = 'openmot_projects_v2';

// Default starter projects for first-time users (blank canvases without initial text)
const DEMO_PROJECTS: MotionProject[] = [
  {
    id: 'demo-1',
    name: 'Square Project',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    canvasConfig: {
      preset: 'square',
      width: 1080,
      height: 1080,
      fps: 60,
      duration: 10,
      backgroundColor: '#0e0e12',
    },
    layers: [],
  },
  {
    id: 'demo-2',
    name: 'Social Reel Banner',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    canvasConfig: {
      preset: 'portrait',
      width: 1080,
      height: 1920,
      fps: 60,
      duration: 8,
      backgroundColor: '#111827',
    },
    layers: [],
  },
];

export function getSavedProjects(): MotionProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Seed with demo projects on first launch
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEMO_PROJECTS));
      return DEMO_PROJECTS;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load projects from localStorage:', err);
    return DEMO_PROJECTS;
  }
}

export function saveProject(project: MotionProject): void {
  try {
    const projects = getSavedProjects();
    const idx = projects.findIndex((p) => p.id === project.id);
    const updatedProject = {
      ...project,
      updatedAt: new Date().toISOString(),
    };

    if (idx >= 0) {
      projects[idx] = updatedProject;
    } else {
      projects.unshift(updatedProject);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch (err) {
    console.error('Failed to save project:', err);
  }
}

export function deleteProject(id: string): MotionProject[] {
  try {
    const projects = getSavedProjects().filter((p) => p.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    return projects;
  } catch (err) {
    console.error('Failed to delete project:', err);
    return [];
  }
}

export function duplicateProject(id: string): MotionProject[] {
  try {
    const projects = getSavedProjects();
    const source = projects.find((p) => p.id === id);
    if (!source) return projects;

    const copy: MotionProject = {
      ...source,
      id: `proj_${Date.now()}`,
      name: `${source.name} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      layers: JSON.parse(JSON.stringify(source.layers)),
    };

    projects.unshift(copy);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    return projects;
  } catch (err) {
    console.error('Failed to duplicate project:', err);
    return [];
  }
}

export function renameProject(id: string, newName: string): MotionProject[] {
  try {
    const projects = getSavedProjects();
    const idx = projects.findIndex((p) => p.id === id);
    if (idx >= 0) {
      projects[idx].name = newName;
      projects[idx].updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    }
    return projects;
  } catch (err) {
    console.error('Failed to rename project:', err);
    return getSavedProjects();
  }
}
