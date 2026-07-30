import React, { useState, useEffect } from 'react';
import { X, Download, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import type { ExportConfig, ExportFormat, CanvasConfig, Layer } from '../types/motion';
import { exportMotionGraphics, RenderProgress } from '../utils/exportEngine';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  canvasConfig: CanvasConfig;
  layers: Layer[];
  renderPixiFrame: (time: number) => HTMLCanvasElement | Promise<HTMLCanvasElement>;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  canvasConfig,
  layers,
  renderPixiFrame,
}) => {
  const [exportConfig, setExportConfig] = useState<ExportConfig>({
    format: 'mp4',
    fps: canvasConfig.fps,
    resolutionScale: 1,
    quality: 'high',
  });

  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<RenderProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadFileName, setDownloadFileName] = useState<string>('');

  // Revoke Object URLs on unmount or URL reset to prevent RAM leaks
  useEffect(() => {
    return () => {
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }
    };
  }, [downloadUrl]);

  if (!isOpen) return null;

  const handleStartExport = async () => {
    setIsExporting(true);
    setErrorMsg(null);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    try {
      const blob = await exportMotionGraphics(
        layers,
        canvasConfig,
        exportConfig,
        renderPixiFrame,
        (prog) => setProgress(prog)
      );

      const fileName = `openmot_${canvasConfig.width * exportConfig.resolutionScale}x${
        canvasConfig.height * exportConfig.resolutionScale
      }_${exportConfig.fps}fps.${exportConfig.format}`;

      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setDownloadFileName(fileName);

      // Auto trigger download
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err: any) {
      console.error('Export failed:', err);
      setErrorMsg(err.message || 'Export failed. Please check browser permissions and settings.');
    } finally {
      setIsExporting(false);
    }
  };

  const outputWidth = canvasConfig.width * exportConfig.resolutionScale;
  const outputHeight = canvasConfig.height * exportConfig.resolutionScale;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fadeIn">
      <div className="bg-[#121318] border border-[#2e303a] w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#22242d] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-indigo-500/20 text-indigo-400">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Export Motion Graphic</h3>
              <p className="text-xs text-zinc-400">Frame-by-frame crisp render engine</p>
            </div>
          </div>
          {!isExporting && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-[#22242d] text-zinc-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {!isExporting && !downloadUrl && (
            <>
              {/* Format Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">Format</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['mp4', 'webm', 'gif'] as ExportFormat[]).map((fmt) => (
                    <button
                      key={fmt}
                      onClick={() => setExportConfig((prev) => ({ ...prev, format: fmt }))}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold uppercase tracking-wider transition-all ${
                        exportConfig.format === fmt
                          ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-600/30'
                          : 'bg-[#16171d] border-[#22242d] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* FPS Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">Frame Rate (FPS)</label>
                <div className="grid grid-cols-3 gap-2">
                  {[24, 30, 60].map((rate) => (
                    <button
                      key={rate}
                      onClick={() =>
                        setExportConfig((prev) => ({ ...prev, fps: rate as 24 | 30 | 60 }))
                      }
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                        exportConfig.fps === rate
                          ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-600/30'
                          : 'bg-[#16171d] border-[#22242d] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {rate} FPS
                    </button>
                  ))}
                </div>
              </div>

              {/* Resolution Multiplier */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">Resolution Multiplier</label>
                <div className="grid grid-cols-2 gap-2">
                  {[1, 2].map((scale) => (
                    <button
                      key={scale}
                      onClick={() =>
                        setExportConfig((prev) => ({
                          ...prev,
                          resolutionScale: scale as 1 | 2,
                        }))
                      }
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                        exportConfig.resolutionScale === scale
                          ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-600/30'
                          : 'bg-[#16171d] border-[#22242d] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {scale}x ({canvasConfig.width * scale} x {canvasConfig.height * scale})
                    </button>
                  ))}
                </div>
              </div>

              {/* Export Summary Box */}
              <div className="bg-[#16171d] p-3 rounded-xl border border-[#22242d] space-y-1 text-xs text-zinc-400 font-mono">
                <div className="flex justify-between">
                  <span>Output Resolution:</span>
                  <span className="text-zinc-200">{outputWidth} x {outputHeight} px</span>
                </div>
                <div className="flex justify-between">
                  <span>Duration:</span>
                  <span className="text-zinc-200">{canvasConfig.duration} seconds</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Render Frames:</span>
                  <span className="text-indigo-400 font-bold">
                    {Math.ceil(canvasConfig.duration * exportConfig.fps)} frames
                  </span>
                </div>
              </div>
            </>
          )}

          {/* Exporting Progress State */}
          {isExporting && progress && (
            <div className="space-y-4 py-4 text-center">
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    className="stroke-[#22242d]"
                    strokeWidth="6"
                    fill="transparent"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    className="stroke-indigo-500 transition-all duration-300"
                    strokeWidth="6"
                    strokeDasharray={2 * Math.PI * 34}
                    strokeDashoffset={2 * Math.PI * 34 * (1 - progress.percentage / 100)}
                    strokeLinecap="round"
                    fill="transparent"
                  />
                </svg>
                <span className="absolute font-bold text-sm text-white font-mono">
                  {progress.percentage}%
                </span>
              </div>

              <div>
                <p className="text-xs font-bold text-zinc-200">{progress.statusText}</p>
                <p className="text-[11px] text-zinc-500 font-mono mt-1">
                  Frame {progress.frame} of {progress.totalFrames}
                </p>
              </div>
            </div>
          )}

          {/* Export Complete State */}
          {downloadUrl && (
            <div className="space-y-3 text-center py-2">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Export Ready & Downloaded!</h4>
                <p className="text-xs text-zinc-400 mt-1 truncate px-2">{downloadFileName}</p>
              </div>
              <a
                href={downloadUrl}
                download={downloadFileName}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30"
              >
                <Download className="w-4 h-4" />
                <span>Re-download File</span>
              </a>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#22242d] bg-[#16171d] flex justify-end gap-2">
          {!isExporting && !downloadUrl && (
            <>
              <button
                onClick={onClose}
                className="px-4 py-1.5 bg-[#1c1e27] hover:bg-[#252834] text-zinc-300 rounded-lg text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleStartExport}
                className="px-5 py-1.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-lg text-xs font-bold shadow-lg shadow-indigo-500/30 transition-all active:scale-95 flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Render & Download</span>
              </button>
            </>
          )}

          {downloadUrl && (
            <button
              onClick={() => {
                if (downloadUrl) URL.revokeObjectURL(downloadUrl);
                setDownloadUrl(null);
                onClose();
              }}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-colors"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
