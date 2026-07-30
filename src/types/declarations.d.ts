declare module 'lucide-react';
declare module 'gsap';
declare module 'mp4-muxer';
declare module 'pixi.js';
declare module '@tailwindcss/vite';

declare module 'gifshot' {
  interface GifshotOptions {
    images: string[];
    interval?: number;
    gifWidth?: number;
    gifHeight?: number;
    numWorkers?: number;
    sampleInterval?: number;
    numFrames?: number;
  }

  interface GifshotResult {
    error: boolean;
    errorCode?: string;
    errorMsg?: string;
    image: string;
  }

  export function createGIF(
    options: GifshotOptions,
    callback: (obj: GifshotResult) => void
  ): void;
}
