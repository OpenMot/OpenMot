import React, { useState } from 'react';
import { 
  Download, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Sparkles,
  Film,
  Monitor,
  LayoutGrid,
  Check,
  Undo2,
  Redo2,
  Cloud
} from 'lucide-react';
import type { CanvasConfig, CanvasPreset, LoadedFont } from '../types/motion';

interface HeaderProps {
  projectName: string;
  onUpdateProjectName: (name: string) => void;
  canvasConfig: CanvasConfig;
  setCanvasConfig: (updater: React.SetStateAction<CanvasConfig>) => void;
  zoom: number;
  setZoom: (z: number | ((prev: number) => number)) => void;
  resetZoomPan: () => void;
  onOpenExportModal: () => void;
  onGoToDashboard: () => void;
  saveStatus?: 'saved' | 'saving' | 'idle';
  loadedFonts: LoadedFont[];
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  projectName,
  onUpdateProjectName,
  canvasConfig,
  setCanvasConfig,
  zoom,
  setZoom,
  resetZoomPan,
  onOpenExportModal,
  onGoToDashboard,
  saveStatus = 'saved',
  loadedFonts,
  canUndo,
  canRedo,
  onUndo,
  onRedo
}) => {
  const [showCustomRes, setShowCustomRes] = useState(canvasConfig.preset === 'custom');
  // String-based inputs to avoid leading-zero bug and allow empty-field fallback
  const [customWStr, setCustomWStr] = useState(String(canvasConfig.width));
  const [customHStr, setCustomHStr] = useState(String(canvasConfig.height));

  // Sync local inputs when canvasConfig prop changes (e.g., project loaded or preset changed)
  React.useEffect(() => {
    setCustomWStr(String(canvasConfig.width));
    setCustomHStr(String(canvasConfig.height));
    setShowCustomRes(canvasConfig.preset === 'custom');
  }, [canvasConfig.width, canvasConfig.height, canvasConfig.preset]);

  const handleCustomWChange = (val: string) => {
    const stripped = val.replace(/^0+(?=\d)/, '');
    setCustomWStr(stripped);
    const num = parseInt(stripped, 10);
    if (!isNaN(num) && num >= 100) {
      setCanvasConfig(prev => ({ ...prev, preset: 'custom', width: num }));
    }
  };

  const handleCustomWBlur = () => {
    const num = parseInt(customWStr, 10);
    const fallback = isNaN(num) || num < 100 ? 500 : num;
    setCustomWStr(String(fallback));
    setCanvasConfig(prev => ({ ...prev, preset: 'custom', width: fallback }));
  };

  const handleCustomHChange = (val: string) => {
    const stripped = val.replace(/^0+(?=\d)/, '');
    setCustomHStr(stripped);
    const num = parseInt(stripped, 10);
    if (!isNaN(num) && num >= 100) {
      setCanvasConfig(prev => ({ ...prev, preset: 'custom', height: num }));
    }
  };

  const handleCustomHBlur = () => {
    const num = parseInt(customHStr, 10);
    const fallback = isNaN(num) || num < 100 ? 500 : num;
    setCustomHStr(String(fallback));
    setCanvasConfig(prev => ({ ...prev, preset: 'custom', height: fallback }));
  };

  const handlePresetChange = (preset: CanvasPreset) => {
    if (preset === 'square') {
      setCanvasConfig(prev => ({ ...prev, preset, width: 1080, height: 1080 }));
      setCustomWStr('1080'); setCustomHStr('1080');
      setShowCustomRes(false);
    } else if (preset === 'landscape') {
      setCanvasConfig(prev => ({ ...prev, preset, width: 1920, height: 1080 }));
      setCustomWStr('1920'); setCustomHStr('1080');
      setShowCustomRes(false);
    } else if (preset === 'portrait') {
      setCanvasConfig(prev => ({ ...prev, preset, width: 1080, height: 1920 }));
      setCustomWStr('1080'); setCustomHStr('1920');
      setShowCustomRes(false);
    } else {
      setShowCustomRes(true);
      setCanvasConfig(prev => ({ ...prev, preset: 'custom' }));
    }
  };

  return (
    <header className="h-14 bg-[#121318] border-b border-[#22242d] px-4 flex items-center justify-between gap-4 select-none shrink-0 z-30">
      {/* Left: Dashboard Button & Project Name */}
      <div className="flex items-center gap-3">
        <button
          onClick={onGoToDashboard}
          className="flex items-center gap-2 px-2.5 py-1.5 bg-[#1c1e27] hover:bg-[#252834] text-zinc-300 hover:text-white rounded-lg text-xs font-semibold border border-[#2e303a] transition-all cursor-pointer"
          title="Return to Projects Dashboard"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-indigo-400" />
          <span className="hidden sm:inline">Projects</span>
        </button>

        <div className="h-4 w-px bg-[#22242d]" />

        {/* App Branding & Editable Title */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-md">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <input
            type="text"
            value={projectName}
            onChange={(e) => onUpdateProjectName(e.target.value)}
            className="bg-transparent text-xs font-bold text-white outline-none hover:bg-[#1c1e27]/60 focus:bg-[#1c1e27] px-2 py-1 rounded transition-colors w-36 sm:w-48 truncate"
          />
        </div>
      </div>

      {/* Center: Canvas Resolution & FPS Controls */}
      <div className="hidden md:flex items-center gap-2 bg-[#09090b] p-1 rounded-lg border border-[#22242d]">
        <Monitor className="w-4 h-4 text-zinc-400 ml-2" />
        <select
          value={canvasConfig.preset}
          onChange={(e) => handlePresetChange(e.target.value as CanvasPreset)}
          className="bg-transparent text-xs text-zinc-200 font-medium border-none outline-none cursor-pointer py-1 px-1"
        >
          <option value="square" className="bg-[#121318]">1:1 Square (1080x1080)</option>
          <option value="landscape" className="bg-[#121318]">16:9 Landscape (1920x1080)</option>
          <option value="portrait" className="bg-[#121318]">9:16 Story/Reel (1080x1920)</option>
          <option value="custom" className="bg-[#121318]">Custom Resolution...</option>
        </select>

        {showCustomRes && (
          <div className="flex items-center gap-1.5 text-xs text-zinc-400 pl-1 border-l border-[#22242d]">
            <span className="text-[10px] text-zinc-500 font-medium">W</span>
            <input
              type="text"
              inputMode="numeric"
              value={customWStr}
              onChange={(e) => handleCustomWChange(e.target.value)}
              onBlur={handleCustomWBlur}
              className="w-14 bg-[#16171d] text-center text-zinc-200 rounded border border-[#2e303a] px-1 py-0.5 text-xs outline-none"
              placeholder="500"
              title="Width (px)"
            />
            <span className="text-zinc-600">×</span>
            <span className="text-[10px] text-zinc-500 font-medium">H</span>
            <input
              type="text"
              inputMode="numeric"
              value={customHStr}
              onChange={(e) => handleCustomHChange(e.target.value)}
              onBlur={handleCustomHBlur}
              className="w-14 bg-[#16171d] text-center text-zinc-200 rounded border border-[#2e303a] px-1 py-0.5 text-xs outline-none"
              placeholder="500"
              title="Height (px)"
            />
          </div>
        )}

        <div className="h-4 w-px bg-[#22242d] mx-1" />

        {/* FPS selector */}
        <div className="flex items-center gap-1">
          <Film className="w-3.5 h-3.5 text-zinc-400 ml-1" />
          <select
            value={canvasConfig.fps}
            onChange={(e) => setCanvasConfig(prev => ({ ...prev, fps: Number(e.target.value) as 24 | 30 | 60 }))}
            className="bg-transparent text-xs text-zinc-200 font-medium border-none outline-none cursor-pointer py-1 pr-2"
          >
            <option value={24} className="bg-[#121318]">24 FPS</option>
            <option value={30} className="bg-[#121318]">30 FPS</option>
            <option value={60} className="bg-[#121318]">60 FPS</option>
          </select>
        </div>
      </div>

      {/* Right: Undo/Redo, Zoom, Save & Export Buttons */}
      <div className="flex items-center gap-3">
        {/* Undo & Redo Buttons */}
        <div className="flex items-center bg-[#09090b] p-1 rounded-lg border border-[#22242d]">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className={`p-1 rounded transition-colors ${
              canUndo
                ? 'hover:bg-[#1c1e27] text-zinc-300 hover:text-white cursor-pointer'
                : 'text-zinc-600 cursor-not-allowed opacity-40'
            }`}
            title="Undo (Ctrl+Z / Cmd+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className={`p-1 rounded transition-colors ${
              canRedo
                ? 'hover:bg-[#1c1e27] text-zinc-300 hover:text-white cursor-pointer'
                : 'text-zinc-600 cursor-not-allowed opacity-40'
            }`}
            title="Redo (Ctrl+Y / Cmd+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="hidden lg:flex items-center bg-[#09090b] p-1 rounded-lg border border-[#22242d]">
          <button
            onClick={() => setZoom(z => Math.max(0.2, z - 0.1))}
            className="p-1 hover:bg-[#1c1e27] rounded text-zinc-400 hover:text-white transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs text-zinc-300 w-12 text-center font-mono font-medium">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom(z => Math.min(3.0, z + 0.1))}
            className="p-1 hover:bg-[#1c1e27] rounded text-zinc-400 hover:text-white transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={resetZoomPan}
            className="p-1 hover:bg-[#1c1e27] rounded text-zinc-400 hover:text-white transition-colors ml-1 border-l border-[#22242d]"
            title="Reset Zoom & Center View"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Auto Save Status Indicator */}
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#09090b] text-zinc-400 rounded-lg text-xs font-mono border border-[#22242d]" title="Changes are automatically saved to your local workspace">
          {saveStatus === 'saving' ? (
            <>
              <Cloud className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
              <span className="text-amber-300">Saving...</span>
            </>
          ) : (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-zinc-400">Saved</span>
            </>
          )}
        </div>

        {/* Multi-format Export Trigger */}
        <button
          onClick={onOpenExportModal}
          className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-lg text-xs font-semibold shadow-lg shadow-indigo-500/25 transition-all active:scale-95 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export Motion</span>
        </button>
      </div>
    </header>
  );
};
