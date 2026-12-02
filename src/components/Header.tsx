import React, { useState } from 'react';
import { 
  Download, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Sparkles,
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

        <div className="h-4 w-px bg-[#22242d]" />

        {/* Canvas size indicator (read-only, just display) */}
        <div className="hidden md:flex items-center gap-1.5 text-[11px] text-zinc-500 font-mono">
          <span>{canvasConfig.width}×{canvasConfig.height}</span>
          <span className="text-zinc-600">•</span>
          <span>{canvasConfig.fps}fps</span>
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
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
