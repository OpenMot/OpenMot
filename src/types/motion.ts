export type LayerType = 'text' | 'shape' | 'image' | 'vector';

export type ShapeType = 
  | 'rect' 
  | 'circle' 
  | 'star' 
  | 'triangle' 
  | 'hexagon' 
  | 'pentagon' 
  | 'heart' 
  | 'ring' 
  | 'diamond' 
  | 'arrow';

export type AnimatableProperty = 
  | 'x' 
  | 'y' 
  | 'scaleX' 
  | 'scaleY' 
  | 'rotation' 
  | 'opacity' 
  | 'fillColor';

export type EasingType = 
  | 'linear' 
  | 'power1.out' 
  | 'power2.inOut' 
  | 'power3.out' 
  | 'back.out' 
  | 'elastic.out' 
  | 'bounce.out' 
  | 'circ.out';

export interface Keyframe {
  id: string;
  time: number; // in seconds
  value: number | string; // number or hex color string
  easing: EasingType;
}

export interface PropertyTrack {
  property: AnimatableProperty;
  keyframes: Keyframe[];
}

export type AnimationPresetType = 'fade' | 'slide' | 'scale' | 'blur' | 'bounce';
export type AnimationMode = 'in' | 'out';

export interface AnimationPreset {
  type: AnimationPresetType;
  mode: AnimationMode;
  duration: number;   // in seconds (e.g. 0.44)
  offset: number;     // start time offset from element start (seconds)
  easing: EasingType;
  disabled?: boolean; // when true, animation is hidden/disabled but not deleted
}

export type CropShapeType = 
  | 'none' 
  | 'square' 
  | 'rectangle' 
  | 'circle' 
  | 'star' 
  | 'hexagon' 
  | 'pentagon' 
  | 'diamond' 
  | 'heart';

export type StrokeLineType = 'solid' | 'dotted' | 'dashed';
export type ShadowType = 'out' | 'in';

export interface Layer {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  locked: boolean;
  
  // Transform & Base props
  x: number;
  y: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  rotation: number; // degrees
  opacity: number; // 0 to 1
  fillColor: string; // hex #ffffff
  strokeColor?: string;
  strokeWidth?: number;
  strokeStyle?: StrokeLineType;

  // Shadow props
  shadowEnabled?: boolean;
  shadowType?: ShadowType;
  shadowColor?: string;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  shadowBlur?: number;
  shadowOpacity?: number;
  
  // Shape specific
  shapeType?: ShapeType;
  borderRadius?: number;
  
  // Text specific
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string; // Changed to string to support custom values like 'thin-italic', 'bold-underline', etc.
  textAlign?: 'left' | 'center' | 'right';
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  
  // Image specific
  src?: string;
  cropShape?: CropShapeType;
  cropZoom?: number;
  cropOffsetX?: number;
  cropOffsetY?: number;

  // Animation Tracks
  tracks: PropertyTrack[];

  // Animation Preset (e.g. Fade In/Out from Presets panel)
  animation?: AnimationPreset;
}

export type CanvasPreset = 'square' | 'landscape' | 'portrait' | 'custom';

export interface CanvasConfig {
  preset: CanvasPreset;
  width: number;
  height: number;
  fps: 24 | 30 | 60;
  duration: number; // in seconds
  backgroundColor: string; // hex
}

export interface LoadedFont {
  family: string;
  url: string;
  format: string;
  custom: boolean;
}

export type ExportFormat = 'mp4' | 'webm' | 'gif';

export interface ExportConfig {
  format: ExportFormat;
  fps: 24 | 30 | 60;
  resolutionScale: 1 | 2;
  quality: 'high' | 'medium';
}
