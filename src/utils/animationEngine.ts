import type { Layer, AnimatableProperty, Keyframe } from '../types/motion';
import { interpolateValue } from './easings';
import gsap from 'gsap';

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
 * Handles both keyframe-based animation tracks AND preset-based animations (Fade, etc.).
 */
export function evaluateLayerAtTime(layer: Layer, t: number): EvaluatedLayerProps {
  const result: EvaluatedLayerProps = {
    x: getPropValue('x', layer.x, layer, t),
    y: getPropValue('y', layer.y, layer, t),
    scaleX: getPropValue('scaleX', layer.scaleX, layer, t),
    scaleY: getPropValue('scaleY', layer.scaleY, layer, t),
    rotation: getPropValue('rotation', layer.rotation, layer, t),
    opacity: getPropValue('opacity', layer.opacity, layer, t),
    fillColor: getPropValue('fillColor', layer.fillColor, layer, t),
  };

  // Apply animation preset effects on top of keyframe results
  if (layer.animation && !layer.animation.disabled) {
    const preset = layer.animation;
    const animStart = preset.offset;
    const animEnd = preset.offset + preset.duration;

    if (preset.type === 'fade') {
      const easeFn = gsap.parseEase(preset.easing) || gsap.parseEase('power2.inOut');

      if (preset.mode === 'in') {
        // Fade In: opacity 0 → baseOpacity over duration
        if (t < animStart) {
          result.opacity = 0;
        } else if (t >= animStart && t <= animEnd) {
          const progress = preset.duration > 0 ? (t - animStart) / preset.duration : 1;
          result.opacity = result.opacity * easeFn(Math.min(1, Math.max(0, progress)));
        }
        // After animEnd, opacity stays at full (result.opacity as-is)
      } else if (preset.mode === 'out') {
        // Fade Out: baseOpacity → 0 over duration
        if (t < animStart) {
          // Before fade-out starts, opacity stays at full
        } else if (t >= animStart && t <= animEnd) {
          const progress = preset.duration > 0 ? (t - animStart) / preset.duration : 1;
          result.opacity = result.opacity * (1 - easeFn(Math.min(1, Math.max(0, progress))));
        } else if (t > animEnd) {
          result.opacity = 0;
        }
      }
    }
  }

  return result;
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

