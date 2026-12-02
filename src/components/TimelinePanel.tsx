import React, { useRef, useState, useCallback } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Trash2,
  Zap
} from 'lucide-react';
import type { AnimatableProperty, AnimationPreset, CanvasConfig, Keyframe, Layer } from '../types/motion';
import { EASING_OPTIONS } from '../utils/easings';
import type { EditorMode } from './RightPanel';

interface TimelinePanelProps {
  layers: Layer[];
  selectedLayerId: string | null;
  currentTime: number;
  setCurrentTime: (time: number | ((prev: number) => number)) => void;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean | ((prev: boolean) => boolean)) => void;
  isLooping: boolean;
  setIsLooping: (looping: boolean | ((prev: boolean) => boolean)) => void;
  canvasConfig: CanvasConfig;
  setCanvasConfig: React.Dispatch<React.SetStateAction<CanvasConfig>>;
  onAddKeyframe: (layerId: string, property: AnimatableProperty, time: number, value: number | string) => void;
  onUpdateKeyframe: (layerId: string, property: AnimatableProperty, keyframeId: string, updates: Partial<Keyframe>) => void;
  onDeleteKeyframe: (layerId: string, property: AnimatableProperty, keyframeId: string) => void;
  onDuplicateAnimation?: (layerId: string, property: AnimatableProperty) => void;
  onDeleteAnimation?: (layerId: string, property: AnimatableProperty) => void;
  onUpdateLayer?: (layerId: string, updates: Partial<Layer>) => void;
  editorMode?: EditorMode;
}

const PRESET_LABELS: Record<string, string> = {
  fade: 'Fade',
  slide: 'Slide',
  scale: 'Scale',
  blur: 'Blur',
  bounce: 'Bounce',
};

const PROPERTY_LABELS: Record<AnimatableProperty, string> = {
  x: 'Move X',
  y: 'Move Y',
  scaleX: 'Resize',
  scaleY: 'Resize',
  rotation: 'Rotate',
  opacity: 'Fade in',
  fillColor: 'Color'
};

const formatTimecode = (sec: number) => {
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  const millis = Math.floor((sec % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(2, '0')}`;
};

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  layers,
  selectedLayerId,
  currentTime,
  setCurrentTime,
  isPlaying,
  setIsPlaying,
  isLooping,
  setIsLooping,
  canvasConfig,
  setCanvasConfig,
  onUpdateKeyframe,
  onDeleteKeyframe,
  onDuplicateAnimation,
  onDeleteAnimation,
  onUpdateLayer,
  editorMode = 'animate'
}) => {
  const [selectedKeyframe, setSelectedKeyframe] = useState<{ layerId: string; property: AnimatableProperty; keyframe: Keyframe } | null>(null);
  const [durationStr, setDurationStr] = useState<string>(String(canvasConfig.duration));
  const [isScrubbing, setIsScrubbing] = useState(false);
  const timelineRef = useRef<HTMLDivElement>(null);

  // Drag state for animation bars
  const [dragState, setDragState] = useState<{
    layerId: string;
    property: AnimatableProperty;
    mode: 'move' | 'resize-left' | 'resize-right';
    startMouseX: number;
    originalKeyframes: Keyframe[];
  } | null>(null);

  // Drag state for preset animation bars
  const [presetDragState, setPresetDragState] = useState<{
    layerId: string;
    mode: 'move' | 'resize-left' | 'resize-right';
    startMouseX: number;
    originalOffset: number;
    originalDuration: number;
  } | null>(null);

  React.useEffect(() => setDurationStr(String(canvasConfig.duration)), [canvasConfig.duration]);

  const duration = canvasConfig.duration;
  const fps = canvasConfig.fps;
  const selectedLayer = layers.find((layer) => layer.id === selectedLayerId);
  const animatedRows = layers.flatMap((layer) =>
    (layer.tracks || [])
      .filter((track) => track.keyframes.length > 0)
      .map((track) => ({ layer, track }))
  );

  // Layers with animation presets
  const presetRows = layers.filter((layer) => !!layer.animation);

  // Build combined row list for reordering (preset rows first, then keyframe rows)
  // Each row gets an index for move-up/move-down
  const allRows = [
    ...presetRows.map((layer) => ({ kind: 'preset' as const, layer, track: null as any })),
    ...animatedRows.map(({ layer, track }) => ({ kind: 'keyframe' as const, layer, track })),
  ];

  const setTimeFromPointer = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    setCurrentTime(Math.max(0, Math.min(duration, (clickX / rect.width) * duration)));
  };

  const handleDurationChange = (val: string) => {
    const stripped = val.replace(/^0+(?=\d)/, '');
    setDurationStr(stripped);
    const num = parseInt(stripped, 10);
    if (!isNaN(num) && num >= 5) setCanvasConfig((prev) => ({ ...prev, duration: num }));
  };

  const handleDurationBlur = () => {
    const num = parseInt(durationStr, 10);
    const fallback = isNaN(num) || num < 5 ? 5 : num;
    setDurationStr(String(fallback));
    setCanvasConfig((prev) => ({ ...prev, duration: fallback }));
  };

  // Handle bar drag start
  const handleBarMouseDown = (
    e: React.MouseEvent,
    layerId: string,
    property: AnimatableProperty,
    track: { keyframes: Keyframe[] },
    mode: 'move' | 'resize-left' | 'resize-right'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    setDragState({
      layerId,
      property,
      mode,
      startMouseX: e.clientX,
      originalKeyframes: track.keyframes.map(kf => ({ ...kf }))
    });
  };

  // Global mouse move/up for bar drag
  React.useEffect(() => {
    if (!dragState) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!timelineRef.current) return;
      const rect = timelineRef.current.getBoundingClientRect();
      const dx = e.clientX - dragState.startMouseX;
      const dtSec = (dx / rect.width) * duration;

      const origKfs = dragState.originalKeyframes;
      const first = origKfs[0];
      const last = origKfs[origKfs.length - 1];

      if (dragState.mode === 'move') {
        // Move all keyframes by the same offset
        const minTime = first.time;
        const maxTime = last.time;
        let offset = dtSec;
        // Clamp so nothing goes below 0 or above duration
        if (minTime + offset < 0) offset = -minTime;
        if (maxTime + offset > duration) offset = duration - maxTime;

        origKfs.forEach((origKf) => {
          const newTime = Math.max(0, Math.min(duration, Number((origKf.time + offset).toFixed(2))));
          onUpdateKeyframe(dragState.layerId, dragState.property, origKf.id, { time: newTime });
        });
      } else if (dragState.mode === 'resize-left') {
        // Move only the first keyframe
        const newTime = Math.max(0, Math.min(last.time - 0.05, Number((first.time + dtSec).toFixed(2))));
        onUpdateKeyframe(dragState.layerId, dragState.property, first.id, { time: newTime });
      } else if (dragState.mode === 'resize-right') {
        // Move only the last keyframe
        const newTime = Math.max(first.time + 0.05, Math.min(duration, Number((last.time + dtSec).toFixed(2))));
        onUpdateKeyframe(dragState.layerId, dragState.property, last.id, { time: newTime });
      }
    };

    const handleMouseUp = () => {
      setDragState(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragState, duration, onUpdateKeyframe]);

  // Global mouse move/up for preset bar drag
  React.useEffect(() => {
    if (!presetDragState || !onUpdateLayer) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!timelineRef.current) return;
      const rect = timelineRef.current.getBoundingClientRect();
      const dx = e.clientX - presetDragState.startMouseX;
      const dtSec = (dx / rect.width) * duration;
      const layer = layers.find(l => l.id === presetDragState.layerId);
      if (!layer?.animation) return;

      if (presetDragState.mode === 'move') {
        const newOffset = Math.max(0, Math.min(
          duration - presetDragState.originalDuration,
          Number((presetDragState.originalOffset + dtSec).toFixed(2))
        ));
        onUpdateLayer(presetDragState.layerId, {
          animation: { ...layer.animation, offset: newOffset },
        });
      } else if (presetDragState.mode === 'resize-left') {
        const endTime = presetDragState.originalOffset + presetDragState.originalDuration;
        const newOffset = Math.max(0, Math.min(endTime - 0.05, Number((presetDragState.originalOffset + dtSec).toFixed(2))));
        const newDuration = Number((endTime - newOffset).toFixed(2));
        onUpdateLayer(presetDragState.layerId, {
          animation: { ...layer.animation, offset: newOffset, duration: newDuration },
        });
      } else if (presetDragState.mode === 'resize-right') {
        const newDuration = Math.max(0.05, Math.min(
          duration - presetDragState.originalOffset,
          Number((presetDragState.originalDuration + dtSec).toFixed(2))
        ));
        onUpdateLayer(presetDragState.layerId, {
          animation: { ...layer.animation, duration: newDuration },
        });
      }
    };

    const handleMouseUp = () => {
      setPresetDragState(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [presetDragState, duration, layers, onUpdateLayer]);

  const handlePresetBarMouseDown = (
    e: React.MouseEvent,
    layerId: string,
    animation: AnimationPreset,
    mode: 'move' | 'resize-left' | 'resize-right'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    setPresetDragState({
      layerId,
      mode,
      startMouseX: e.clientX,
      originalOffset: animation.offset,
      originalDuration: animation.duration,
    });
  };

  // Delete selected animation track (all keyframes in the track)
  const handleDeleteTrack = (layerId: string, property: AnimatableProperty) => {
    const layer = layers.find(l => l.id === layerId);
    if (!layer) return;
    const track = layer.tracks?.find(t => t.property === property);
    if (!track) return;
    // Delete all keyframes in this track
    [...track.keyframes].forEach(kf => {
      onDeleteKeyframe(layerId, property, kf.id);
    });
    setSelectedKeyframe(null);
  };

  // Toggle animation preset disabled state (show/hide)
  const handleTogglePresetDisabled = (layerId: string) => {
    if (!onUpdateLayer) return;
    const layer = layers.find(l => l.id === layerId);
    if (!layer?.animation) return;
    onUpdateLayer(layerId, {
      animation: { ...layer.animation, disabled: !layer.animation.disabled },
    });
  };

  // Duplicate/copy animation
  const handleCopyTrack = (layerId: string, property: AnimatableProperty) => {
    if (onDuplicateAnimation) {
      onDuplicateAnimation(layerId, property);
    }
  };

  // Keyboard handler for Delete/Escape to remove selected animation row
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedKeyframe) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) return;

      if (e.key === 'Delete' || e.key === 'Escape') {
        // Delete the selected keyframe
        if (selectedKeyframe) {
          onDeleteKeyframe(selectedKeyframe.layerId, selectedKeyframe.property, selectedKeyframe.keyframe.id);
          setSelectedKeyframe(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedKeyframe, onDeleteKeyframe]);

  return (
    <div className="h-44 bg-[#0d0e13] border-t border-[#22242d] flex flex-col select-none shrink-0 z-30 text-zinc-100">
      {/* Toolbar */}
      <div className="h-10 border-b border-[#22242d] px-5 flex items-center justify-between bg-[#121318]">
        <div className="flex items-center gap-5">
          <button onClick={() => setIsPlaying((p) => !p)} className="text-zinc-300 hover:text-indigo-400 transition-colors">
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          </button>
          <button onClick={() => setCurrentTime(0)} className="text-zinc-500 hover:text-zinc-300 transition-colors"><RotateCcw className="w-4 h-4" /></button>
          <button onClick={() => setIsLooping((l) => !l)} className={`transition-colors ${isLooping ? 'text-indigo-400' : 'text-zinc-600'}`}><Repeat className="w-4 h-4" /></button>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
            <Clock className="w-3.5 h-3.5" />
            <span className="text-zinc-300">{formatTimecode(currentTime)}</span>
            <span className="text-zinc-600">F: {Math.round(currentTime * fps)} / {Math.round(duration * fps)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          {selectedKeyframe && (
            <div className="flex items-center gap-2 bg-[#1c1e27] px-3 py-1 border border-[#2e303a] rounded">
              <span className="font-semibold text-indigo-400">Easing</span>
              <select
                value={selectedKeyframe.keyframe.easing}
                onChange={(e) => {
                  const easing = e.target.value as Keyframe['easing'];
                  onUpdateKeyframe(selectedKeyframe.layerId, selectedKeyframe.property, selectedKeyframe.keyframe.id, { easing });
                  setSelectedKeyframe((prev) => prev ? { ...prev, keyframe: { ...prev.keyframe, easing } } : null);
                }}
                className="bg-[#0d0e13] text-zinc-200 outline-none border border-[#2e303a] rounded px-1 py-0.5 text-[11px]"
              >
                {EASING_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.shortLabel}</option>)}
              </select>
              <button
                onClick={() => { onDeleteKeyframe(selectedKeyframe.layerId, selectedKeyframe.property, selectedKeyframe.keyframe.id); setSelectedKeyframe(null); }}
                className="text-red-400 hover:text-red-300 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <span className="text-zinc-500">Duration</span>
          <input
            type="number" min="5" max="600"
            value={durationStr}
            onChange={(e) => handleDurationChange(e.target.value)}
            onBlur={handleDurationBlur}
            className="w-12 bg-[#1c1e27] text-zinc-200 px-2 py-1 text-center outline-none border border-[#2e303a] rounded text-[11px]"
          />
          <span className="text-zinc-600">s</span>
        </div>
      </div>

      {/* Timeline body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: track labels */}
        <div className="w-52 border-r border-[#22242d] bg-[#121318] overflow-y-auto">
          {/* Preset animation rows */}
          {presetRows.map((layer, rowIdx) => {
            const anim = layer.animation!;
            const presetLabel = PRESET_LABELS[anim.type] || anim.type;
            const modeLabel = anim.mode === 'in' ? 'In' : 'Out';
            const isDisabled = !!anim.disabled;
            return (
              <div
                key={`preset-${layer.id}`}
                className={`h-8 px-3 flex items-center gap-1.5 text-xs truncate border-b border-[#1a1c24] group ${
                  isDisabled ? 'opacity-50' : ''
                } ${layer.id === selectedLayerId ? 'text-purple-400 font-semibold' : 'text-zinc-500'}`}
              >
                <Zap className="w-3 h-3 shrink-0 text-purple-400" />
                <span className="truncate flex-1">{layer.name} · {presetLabel} {modeLabel}</span>

                {/* Action buttons: visibility toggle, move up/down, delete */}
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  {/* Move up */}
                  {rowIdx > 0 && (
                    <button
                      onClick={(e) => { e.stopPropagation(); /* reorder handled by layer order */ }}
                      className="p-0.5 text-zinc-600 hover:text-zinc-300 transition-colors"
                      title="Move up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                  )}
                  {/* Move down */}
                  {rowIdx < presetRows.length - 1 && (
                    <button
                      onClick={(e) => { e.stopPropagation(); /* reorder handled by layer order */ }}
                      className="p-0.5 text-zinc-600 hover:text-zinc-300 transition-colors"
                      title="Move down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  )}

                  {/* Show/Hide (disable/enable) toggle */}
                  <button
                    onClick={(e) => { e.stopPropagation(); handleTogglePresetDisabled(layer.id); }}
                    className={`p-0.5 transition-colors ${isDisabled ? 'text-zinc-600 hover:text-yellow-400' : 'text-zinc-600 hover:text-zinc-300'}`}
                    title={isDisabled ? 'Enable animation' : 'Disable animation'}
                  >
                    {isDisabled ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </button>

                  {/* Delete */}
                  {onUpdateLayer && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onUpdateLayer(layer.id, { animation: undefined }); }}
                      className="p-0.5 text-zinc-600 hover:text-red-400 transition-colors"
                      title="Remove preset animation"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Keyframe animation rows */}
          {animatedRows.length > 0 ? animatedRows.map(({ layer, track }, rowIdx) => (
            <div key={`${layer.id}-${track.property}`} className={`h-8 px-3 flex items-center gap-1.5 text-xs truncate border-b border-[#1a1c24] group ${layer.id === selectedLayerId ? 'text-indigo-400 font-semibold' : 'text-zinc-500'}`}>
              <Zap className="w-3 h-3 shrink-0" />
              <span className="truncate flex-1">{layer.name} · {PROPERTY_LABELS[track.property]}</span>

              {/* Action buttons */}
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                {/* Delete */}
                <button
                  onClick={(e) => { e.stopPropagation(); handleDeleteTrack(layer.id, track.property); }}
                  className="p-0.5 text-zinc-600 hover:text-red-400 transition-colors"
                  title="Delete animation"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
                {/* Copy */}
                <button
                  onClick={(e) => { e.stopPropagation(); handleCopyTrack(layer.id, track.property); }}
                  className="p-0.5 text-zinc-600 hover:text-indigo-400 transition-colors"
                  title="Copy animation"
                >
                  <Copy className="w-3 h-3" />
                </button>
              </div>
            </div>
          )) : presetRows.length === 0 ? (
            <div className="h-full flex items-center justify-center p-4 text-center text-xs text-zinc-600">
              {selectedLayer ? 'Click New Animation to create timeline rows' : 'Select a layer, then open Animate'}
            </div>
          ) : null}
        </div>

        {/* Right: timeline area */}
        <div className="flex-1 flex flex-col relative overflow-hidden bg-[#0d0e13]">
          {/* Time ruler */}
          <div
            ref={timelineRef}
            onMouseDown={(e) => { setIsScrubbing(true); setTimeFromPointer(e); }}
            onMouseMove={(e) => { if (isScrubbing) setTimeFromPointer(e); }}
            onMouseUp={() => setIsScrubbing(false)}
            onMouseLeave={() => setIsScrubbing(false)}
            className="h-8 border-b border-[#22242d] bg-[#121318] relative cursor-pointer"
          >
            {Array.from({ length: Math.ceil(duration) + 1 }).map((_, i) => (
              <div key={i} className="absolute top-0 bottom-0 border-l border-[#22242d] text-[10px] text-zinc-600 pl-1 pt-2 font-mono" style={{ left: `${(i / duration) * 100}%` }}>{i}s</div>
            ))}
            <div className="absolute top-0 bottom-0 w-0.5 bg-[#ff315a] z-30 pointer-events-none" style={{ left: `${(currentTime / duration) * 100}%` }}>
              <div className="w-10 -translate-x-1/2 rounded-full bg-[#ff315a] text-white text-[10px] font-bold text-center py-0.5 font-mono">{currentTime.toFixed(2)}</div>
            </div>
          </div>

          {/* Animation bars */}
          <div className="flex-1 relative bg-[linear-gradient(90deg,#1a1c24_1px,transparent_1px)] bg-[length:80px_100%] overflow-y-auto">
            <div className="absolute top-0 bottom-0 w-0.5 bg-[#ff315a] z-20 pointer-events-none" style={{ left: `${(currentTime / duration) * 100}%` }} />

            {/* Preset animation bars */}
            {presetRows.map((layer) => {
              const anim = layer.animation!;
              const left = (anim.offset / duration) * 100;
              const width = Math.max((anim.duration / duration) * 100, 1);
              const isSelected = layer.id === selectedLayerId;
              const presetLabel = PRESET_LABELS[anim.type] || anim.type;
              const modeLabel = anim.mode === 'in' ? 'in' : 'out';
              const isDisabled = !!anim.disabled;

              return (
                <div key={`preset-bar-${layer.id}`} className={`h-8 relative border-b border-[#1a1c24] ${isSelected ? 'bg-purple-500/5' : ''} ${isDisabled ? 'opacity-40' : ''}`}>
                  {/* Resize handle left */}
                  {!isDisabled && (
                    <div
                      onMouseDown={(e) => handlePresetBarMouseDown(e, layer.id, anim, 'resize-left')}
                      className="absolute top-1 bottom-1 w-2 cursor-col-resize z-10 group"
                      style={{ left: `calc(${left}% - 2px)` }}
                    >
                      <div className="h-full w-0.5 bg-transparent group-hover:bg-purple-400 rounded mx-auto transition-colors" />
                    </div>
                  )}

                  {/* Main preset bar */}
                  <div
                    onMouseDown={(e) => !isDisabled && handlePresetBarMouseDown(e, layer.id, anim, 'move')}
                    className={`absolute top-1.5 h-5 rounded-sm flex items-center gap-1 px-2 transition-colors overflow-hidden ${
                      isDisabled
                        ? 'bg-zinc-700/30 border border-zinc-600/30 cursor-not-allowed'
                        : isSelected
                          ? 'bg-gradient-to-r from-purple-600/70 to-purple-500/50 hover:from-purple-600/90 hover:to-purple-500/70 border border-purple-400/40 cursor-grab active:cursor-grabbing'
                          : 'bg-gradient-to-r from-purple-700/40 to-purple-600/30 hover:from-purple-600/60 hover:to-purple-500/40 border border-purple-500/20 cursor-grab active:cursor-grabbing'
                    }`}
                    style={{ left: `${left}%`, width: `${width}%`, minWidth: '24px' }}
                    title={`${layer.name} · ${presetLabel} ${modeLabel} (${anim.duration.toFixed(2)}s)${isDisabled ? ' [DISABLED]' : ' — drag to move, edges to resize'}`}
                  >
                    <Zap className={`w-2.5 h-2.5 shrink-0 ${isDisabled ? 'text-zinc-500/60' : 'text-purple-300/60'}`} />
                    <span className={`text-[9px] font-semibold truncate ${isDisabled ? 'text-zinc-500/60 line-through' : 'text-purple-200/80'}`}>{presetLabel} {modeLabel}</span>
                  </div>

                  {/* Resize handle right */}
                  {!isDisabled && (
                    <div
                      onMouseDown={(e) => handlePresetBarMouseDown(e, layer.id, anim, 'resize-right')}
                      className="absolute top-1 bottom-1 w-2 cursor-col-resize z-10 group"
                      style={{ left: `calc(${left}% + ${width}% - 2px)` }}
                    >
                      <div className="h-full w-0.5 bg-transparent group-hover:bg-purple-400 rounded mx-auto transition-colors" />
                    </div>
                  )}
                </div>
              );
            })}

            {/* Keyframe animation bars */}
            {animatedRows.map(({ layer, track }) => {
              const first = track.keyframes[0];
              const last = track.keyframes[track.keyframes.length - 1] || first;
              const left = (first.time / duration) * 100;
              const width = Math.max(((last.time - first.time) / duration) * 100, 2);
              const isSelected = layer.id === selectedLayerId;
              return (
                <div key={`${layer.id}-${track.property}-bar`} className={`h-8 relative border-b border-[#1a1c24] ${isSelected ? 'bg-indigo-500/5' : ''}`}>
                  {/* Resize handle left */}
                  <div
                    onMouseDown={(e) => handleBarMouseDown(e, layer.id, track.property, track, 'resize-left')}
                    className="absolute top-1 bottom-1 w-2 cursor-col-resize z-10 group"
                    style={{ left: `calc(${left}% - 2px)` }}
                  >
                    <div className="h-full w-0.5 bg-transparent group-hover:bg-indigo-400 rounded mx-auto transition-colors" />
                  </div>

                  {/* Main bar - draggable to move */}
                  <div
                    onMouseDown={(e) => handleBarMouseDown(e, layer.id, track.property, track, 'move')}
                    onClick={(e) => { e.stopPropagation(); setSelectedKeyframe({ layerId: layer.id, property: track.property, keyframe: last }); }}
                    className={`absolute top-1.5 h-5 rounded-sm flex items-center justify-center cursor-grab active:cursor-grabbing transition-colors ${
                      isSelected ? 'bg-indigo-500/60 hover:bg-indigo-500/80' : 'bg-zinc-700/60 hover:bg-indigo-500/50'
                    }`}
                    style={{ left: `${left}%`, width: `${width}%`, minWidth: '16px' }}
                    title={`${layer.name} - ${PROPERTY_LABELS[track.property]} (drag to move, edges to resize)`}
                  >
                    <GripVertical className="w-3 h-3 text-white/40 rotate-90" />
                  </div>

                  {/* Resize handle right */}
                  <div
                    onMouseDown={(e) => handleBarMouseDown(e, layer.id, track.property, track, 'resize-right')}
                    className="absolute top-1 bottom-1 w-2 cursor-col-resize z-10 group"
                    style={{ left: `calc(${left}% + ${width}% - 2px)` }}
                  >
                    <div className="h-full w-0.5 bg-transparent group-hover:bg-indigo-400 rounded mx-auto transition-colors" />
                  </div>

                  {/* Keyframe diamonds */}
                  {track.keyframes.map((kf) => (
                    <button
                      key={kf.id}
                      onClick={(e) => { e.stopPropagation(); setSelectedKeyframe({ layerId: layer.id, property: track.property, keyframe: kf }); }}
                      className={`absolute top-2 w-3 h-3 rotate-45 border-2 z-10 transition-colors ${
                        selectedKeyframe?.keyframe.id === kf.id
                          ? 'bg-indigo-400 border-indigo-300'
                          : 'bg-[#1c1e27] border-zinc-500 hover:border-indigo-400'
                      }`}
                      style={{ left: `calc(${(kf.time / duration) * 100}% - 6px)` }}
                      title={`${kf.time.toFixed(2)}s - ${kf.value}`}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
