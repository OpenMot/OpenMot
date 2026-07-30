import * as Muxer from 'mp4-muxer';
import gifshot from 'gifshot';
import type { Layer, CanvasConfig, ExportConfig } from '../types/motion';

export interface RenderProgress {
  frame: number;
  totalFrames: number;
  percentage: number;
  statusText: string;
}

/**
 * Render animation frame-by-frame and export to MP4, WebM, or GIF.
 */
export async function exportMotionGraphics(
  _layers: Layer[],
  canvasConfig: CanvasConfig,
  exportConfig: ExportConfig,
  renderPixiFrame: (time: number) => HTMLCanvasElement | Promise<HTMLCanvasElement>,
  onProgress: (progress: RenderProgress) => void
): Promise<Blob> {
  const fps = exportConfig.fps;
  const scale = exportConfig.resolutionScale;
  const width = canvasConfig.width * scale;
  const height = canvasConfig.height * scale;
  const duration = canvasConfig.duration;
  const totalFrames = Math.ceil(duration * fps);
  const frameDurationUs = Math.round(1_000_000 / fps);

  onProgress({
    frame: 0,
    totalFrames,
    percentage: 0,
    statusText: `Initializing ${exportConfig.format.toUpperCase()} renderer (${width}x${height} @ ${fps}fps)...`,
  });

  if (exportConfig.format === 'mp4' && typeof VideoEncoder !== 'undefined') {
    return exportMP4WithWebCodecs(
      totalFrames,
      fps,
      width,
      height,
      frameDurationUs,
      renderPixiFrame,
      onProgress
    );
  } else if (exportConfig.format === 'gif') {
    return exportGIFWithCanvas(
      totalFrames,
      fps,
      width,
      height,
      renderPixiFrame,
      onProgress
    );
  } else {
    // WebM / Fallback format using MediaRecorder / canvas stream capture
    return exportWebMWithMediaRecorder(
      totalFrames,
      fps,
      renderPixiFrame,
      onProgress
    );
  }
}

/**
 * MP4 Export using WebCodecs VideoEncoder + mp4-muxer with strict VideoFrame GPU cleanup
 */
async function exportMP4WithWebCodecs(
  totalFrames: number,
  fps: number,
  width: number,
  height: number,
  frameDurationUs: number,
  renderPixiFrame: (time: number) => HTMLCanvasElement | Promise<HTMLCanvasElement>,
  onProgress: (progress: RenderProgress) => void
): Promise<Blob> {
  // Ensure even dimensions required for H.264
  const targetW = width % 2 === 0 ? width : width + 1;
  const targetH = height % 2 === 0 ? height : height + 1;

  const muxer = new Muxer.Muxer({
    target: new Muxer.ArrayBufferTarget(),
    video: {
      codec: 'avc',
      width: targetW,
      height: targetH,
    },
    fastStart: 'in-memory',
  });

  let encodeError: any = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => {
      console.error('VideoEncoder error:', e);
      encodeError = e;
    },
  });

  videoEncoder.configure({
    codec: 'avc1.42001f', // H.264 Baseline
    width: targetW,
    height: targetH,
    bitrate: 6_000_000, // 6Mbps
    framerate: fps,
  });

  try {
    for (let f = 0; f < totalFrames; f++) {
      if (encodeError) throw encodeError;

      const currentTime = f / fps;
      const canvas = await renderPixiFrame(currentTime);
      const timestampUs = f * frameDurationUs;

      const videoFrame = new VideoFrame(canvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });

      try {
        const isKeyframe = f % (fps * 2) === 0; // Keyframe every 2s
        videoEncoder.encode(videoFrame, { keyFrame: isKeyframe });
      } finally {
        videoFrame.close(); // Mandatory cleanup of GPU memory
      }

      const percentage = Math.round(((f + 1) / totalFrames) * 90);
      onProgress({
        frame: f + 1,
        totalFrames,
        percentage,
        statusText: `Encoding frame ${f + 1} of ${totalFrames} (MP4)...`,
      });

      // Yield event loop every 5 frames to keep UI responsive
      if (f % 5 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress({
      frame: totalFrames,
      totalFrames,
      percentage: 95,
      statusText: 'Finalizing MP4 muxing...',
    });

    await videoEncoder.flush();
    muxer.finalize();

    const buffer = muxer.target.buffer;
    return new Blob([buffer], { type: 'video/mp4' });
  } finally {
    if (videoEncoder.state !== 'closed') {
      try {
        videoEncoder.close();
      } catch (e) {
        // ignore
      }
    }
  }
}

/**
 * GIF Export using frame image URLs + gifshot
 */
async function exportGIFWithCanvas(
  totalFrames: number,
  fps: number,
  width: number,
  height: number,
  renderPixiFrame: (time: number) => HTMLCanvasElement | Promise<HTMLCanvasElement>,
  onProgress: (progress: RenderProgress) => void
): Promise<Blob> {
  const images: string[] = [];

  const maxDim = 800;
  let gifW = width;
  let gifH = height;
  if (gifW > maxDim || gifH > maxDim) {
    const scaleFactor = Math.min(maxDim / gifW, maxDim / gifH);
    gifW = Math.round(gifW * scaleFactor);
    gifH = Math.round(gifH * scaleFactor);
  }

  for (let f = 0; f < totalFrames; f++) {
    const currentTime = f / fps;
    const canvas = await renderPixiFrame(currentTime);
    const dataUrl = canvas.toDataURL('image/png');
    images.push(dataUrl);

    const percentage = Math.round(((f + 1) / totalFrames) * 50);
    onProgress({
      frame: f + 1,
      totalFrames,
      percentage,
      statusText: `Captured frame ${f + 1} of ${totalFrames} for GIF...`,
    });

    if (f % 5 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  onProgress({
    frame: totalFrames,
    totalFrames,
    percentage: 60,
    statusText: 'Compiling animated GIF (this may take a few seconds)...',
  });

  return new Promise((resolve, reject) => {
    gifshot.createGIF(
      {
        images,
        interval: 1 / fps,
        gifWidth: gifW,
        gifHeight: gifH,
        numWorkers: 2,
      },
      (obj: any) => {
        // Clear images array to free RAM memory
        images.length = 0;

        if (!obj.error) {
          onProgress({
            frame: totalFrames,
            totalFrames,
            percentage: 100,
            statusText: 'GIF creation complete!',
          });
          const imageSrc = obj.image;
          fetch(imageSrc)
            .then((res) => res.blob())
            .then(resolve)
            .catch(reject);
        } else {
          reject(new Error(obj.errorMsg || 'Failed to create GIF'));
        }
      }
    );
  });
}

/**
 * WebM Export using MediaRecorder
 */
async function exportWebMWithMediaRecorder(
  totalFrames: number,
  fps: number,
  renderPixiFrame: (time: number) => HTMLCanvasElement | Promise<HTMLCanvasElement>,
  onProgress: (progress: RenderProgress) => void
): Promise<Blob> {
  const canvas = await renderPixiFrame(0);
  const stream = canvas.captureStream(fps);
  const chunks: Blob[] = [];

  const mediaRecorder = new MediaRecorder(stream, {
    mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm',
    videoBitsPerSecond: 6_000_000,
  });

  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const recordingPromise = new Promise<Blob>((resolve) => {
    mediaRecorder.onstop = () => {
      resolve(new Blob(chunks, { type: 'video/webm' }));
    };
  });

  mediaRecorder.start();

  for (let f = 0; f < totalFrames; f++) {
    const currentTime = f / fps;
    await renderPixiFrame(currentTime);

    const percentage = Math.round(((f + 1) / totalFrames) * 90);
    onProgress({
      frame: f + 1,
      totalFrames,
      percentage,
      statusText: `Rendering frame ${f + 1} of ${totalFrames} (WebM)...`,
    });

    await new Promise((r) => setTimeout(r, 1000 / fps));
  }

  mediaRecorder.stop();

  onProgress({
    frame: totalFrames,
    totalFrames,
    percentage: 100,
    statusText: 'WebM export complete!',
  });

  return recordingPromise;
}
