import type { LoadedFont } from '../types/motion';

export const DEFAULT_FONTS: LoadedFont[] = [
  { family: 'Inter', url: '', format: 'system', custom: false },
  { family: 'Roboto', url: '', format: 'system', custom: false },
  { family: 'Arial', url: '', format: 'system', custom: false },
  { family: 'Georgia', url: '', format: 'system', custom: false },
  { family: 'Courier New', url: '', format: 'system', custom: false },
  { family: 'Impact', url: '', format: 'system', custom: false },
  { family: 'Trebuchet MS', url: '', format: 'system', custom: false },
  { family: 'Verdana', url: '', format: 'system', custom: false },
];

/**
 * Dynamically load custom uploaded font (.ttf, .otf, .woff, .woff2) into document.fonts
 * and ensure it is ready for PixiJS canvas rendering.
 */
export async function loadCustomFont(file: File): Promise<LoadedFont> {
  const fileName = file.name;
  const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
  
  // Clean font family name from file name
  const rawName = fileName.substring(0, fileName.lastIndexOf('.'));
  const familyName = rawName.replace(/[^a-zA-Z0-9_-]/g, '_');
  
  let format = 'truetype';
  if (ext === '.otf') format = 'opentype';
  else if (ext === '.woff') format = 'woff';
  else if (ext === '.woff2') format = 'woff2';

  const arrayBuffer = await file.arrayBuffer();
  
  try {
    const fontFace = new FontFace(familyName, arrayBuffer, {
      style: 'normal',
      weight: 'normal',
    });
    
    const loadedFace = await fontFace.load();
    document.fonts.add(loadedFace);
    
    // Create object URL for reference if needed
    const fontUrl = URL.createObjectURL(file);
    
    return {
      family: familyName,
      url: fontUrl,
      format,
      custom: true,
    };
  } catch (err) {
    console.error('Failed to load dynamic FontFace:', err);
    throw new Error(`Could not load font file "${fileName}". Please ensure it is a valid .ttf, .otf, or .woff file.`);
  }
}
