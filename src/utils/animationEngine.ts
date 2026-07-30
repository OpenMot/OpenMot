import type { Layer, AnimatableProperty, Keyframe } from '../types/motion';
import { interpolateValue } from './easings';

export interface EvaluatedLayerProps {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  fillColor: string;
}

/**
 * Evaluates all animatable properties for a given layer at exact timestamp `t` (in seconds).
 * Optimized to prevent Garbage Collection allocation churn during 60 FPS animation loop.
 */
export function evaluateLayerAtTime(layer: Layer, t: number): EvaluatedLayerProps {
  return {
    x: getPropValue('x', layer.x, layer, t),
    y: getPropValue('y', layer.y, layer, t),
    scaleX: getPropValue('scaleX', layer.scaleX, layer, t),
    scaleY: getPropValue('scaleY', layer.scaleY, layer, t),
    rotation: getPropValue('rotation', layer.rotation, layer, t),
    opacity: getPropValue('opacity', layer.opacity, layer, t),
    fillColor: getPropValue('fillColor', layer.fillColor, layer, t),
  };
}

function getPropValue<T extends number | string>(
  prop: AnimatableProperty,
  baseVal: T,
  layer: Layer,
  t: number
): T {
  if (!layer.tracks) return baseVal;

  for (let i = 0; i < layer.tracks.length; i++) {
    const track = layer.tracks[i];
    if (track.property !== prop) continue;

    const kfs = track.keyframes;
    if (!kfs || kfs.length === 0) return baseVal;

    // Fast path for single keyframe
    if (kfs.length === 1) return kfs[0].value as T;

    // Assume keyframes are kept sorted by time
    if (t <= kfs[0].time) return kfs[0].value as T;
    if (t >= kfs[kfs.length - 1].time) return kfs[kfs.length - 1].value as T;

    // Binary search / fast linear search for keyframe interval
    for (let j = 0; j < kfs.length - 1; j++) {
      const k1 = kfs[j];
      const k2 = kfs[j + 1];

      if (t >= k1.time && t <= k2.time) {
        const duration = k2.time - k1.time;
        const progress = duration > 0 ? (t - k1.time) / duration : 1;
        return interpolateValue(k1.value, k2.value, progress, k2.easing) as T;
      }
    }
  }

  return baseVal;
}
