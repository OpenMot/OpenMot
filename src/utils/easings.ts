import gsap from 'gsap';
import type { EasingType } from '../types/motion';

export interface EasingOption {
  value: EasingType;
  label: string;
  category: 'Standard' | 'Expressive' | 'Bounce & Elastic';
  shortLabel: string;
}

export const EASING_OPTIONS: EasingOption[] = [
  { value: 'linear', label: 'Linear', category: 'Standard', shortLabel: 'Custom' },
  { value: 'power1.out', label: 'Ease Out (Smooth)', category: 'Standard', shortLabel: 'Smooth' },
  { value: 'power2.inOut', label: 'Ease In-Out (Balanced)', category: 'Standard', shortLabel: 'Natural' },
  { value: 'power3.out', label: 'Power3 Out (Fast Start)', category: 'Standard', shortLabel: 'Accelerate' },
  { value: 'circ.out', label: 'Circular Out', category: 'Standard', shortLabel: 'Slow down' },
  { value: 'back.out', label: 'Back Out (Anticipation / Overshoot)', category: 'Expressive', shortLabel: 'Overshoot' },
  { value: 'elastic.out', label: 'Elastic (Springy)', category: 'Bounce & Elastic', shortLabel: 'Elastic' },
  { value: 'bounce.out', label: 'Bounce', category: 'Bounce & Elastic', shortLabel: 'Bounce' },
];

/**
 * Interpolate numeric or color value between two keyframes at time t using GSAP ease functions.
 */
export function interpolateValue(
  startVal: number | string,
  endVal: number | string,
  progress: number, // 0 to 1
  easing: EasingType
): number | string {
  const easeFn = gsap.parseEase(easing) || gsap.parseEase('linear');
  const easedProgress = easeFn(progress);

  // If numeric interpolation
  if (typeof startVal === 'number' && typeof endVal === 'number') {
    return startVal + (endVal - startVal) * easedProgress;
  }

  // If color hex string interpolation (#ff0000 to #00ff00)
  if (typeof startVal === 'string' && typeof endVal === 'string' && startVal.startsWith('#') && endVal.startsWith('#')) {
    return interpolateHexColor(startVal, endVal, easedProgress);
  }

  return progress >= 1 ? endVal : startVal;
}

function interpolateHexColor(color1: string, color2: string, ratio: number): string {
  const r1 = parseInt(color1.substring(1, 3), 16);
  const g1 = parseInt(color1.substring(3, 5), 16);
  const b1 = parseInt(color1.substring(5, 7), 16);

  const r2 = parseInt(color2.substring(1, 3), 16);
  const g2 = parseInt(color2.substring(3, 5), 16);
  const b2 = parseInt(color2.substring(5, 7), 16);

  const r = Math.round(r1 + (r2 - r1) * ratio);
  const g = Math.round(g1 + (g2 - g1) * ratio);
  const b = Math.round(b1 + (b2 - b1) * ratio);

  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
