import React, { useRef, useState } from 'react';
import {
  Clock,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Trash2,
  Zap
} from 'lucide-react';
import type { AnimatableProperty, CanvasConfig, Keyframe, Layer } from '../types/motion';
import { EASING_OPTIONS } from '../utils/easings';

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
}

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
  onDeleteKeyframe
}) => {
  const [selectedKeyframe, setSelectedKeyframe] = useState<{ layerId: string; property: AnimatableProperty; keyframe: Keyframe } | null>(null);
  const [durationStr, setDurationStr] = useState<string>(String(canvasConfig.duration));
  const [isScrubbing, setIsScrubbing] = useState(false);
  const timelineRef = useRef<HTMLDivElement>(null);

  React.useEffect(() => setDurationStr(String(canvasConfig.duration)), [canvasConfig.duration]);

  const duration = canvasConfig.duration;
  const fps = canvasConfig.fps;
  const selectedLayer = layers.find((layer) => layer.id === selectedLayerId);
  const animatedRows = layers.flatMap((layer) =>
    (layer.tracks || [])
      .filter((track) => track.keyframes.length > 0)
      .map((track) => ({ layer, track }))
  );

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

  return (
    <div className="h-40 bg-[#f7f7f9] border-t border-zinc-200 flex flex-col select-none shrink-0 z-30 text-zinc-900">
      <div className="h-10 border-b border-zinc-200 px-5 flex items-center justify-between bg-white">
        <div className="flex items-center gap-5">
          <button onClick={() => setIsPlaying((p) => !p)} className="text-zinc-900 hover:text-[#813cf4]">
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          </button>
          <button onClick={() => setCurrentTime(0)} className="text-zinc-500 hover:text-zinc-900"><RotateCcw className="w-4 h-4" /></button>
          <button onClick={() => setIsLooping((l) => !l)} className={isLooping ? 'text-[#813cf4]' : 'text-zinc-400'}><Repeat className="w-4 h-4" /></button>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
            <Clock className="w-3.5 h-3.5" />
            <span>{formatTimecode(currentTime)}</span>
            <span>F: {Math.round(currentTime * fps)} / {Math.round(duration * fps)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          {selectedKeyframe && (
            <div className="flex items-center gap-2 bg-purple-50 px-3 py-1 border border-purple-100">
              <span className="font-semibold text-[#813cf4]">Easing</span>
              <select
                value={selectedKeyframe.keyframe.easing}
                onChange={(e) => {
                  const easing = e.target.value as Keyframe['easing'];
                  onUpdateKeyframe(selectedKeyframe.layerId, selectedKeyframe.property, selectedKeyframe.keyframe.id, { easing });
                  setSelectedKeyframe((prev) => prev ? { ...prev, keyframe: { ...prev.keyframe, easing } } : null);
                }}
                className="bg-white outline-none"
              >
                {EASING_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.shortLabel}</option>)}
              </select>
              <button onClick={() => { onDeleteKeyframe(selectedKeyframe.layerId, selectedKeyframe.property, selectedKeyframe.keyframe.id); setSelectedKeyframe(null); }}>
                <Trash2 className="w-3.5 h-3.5 text-red-500" />
              </button>
            </div>
          )}
          <span>Duration</span>
          <input type="number" min="5" max="600" value={durationStr} onChange={(e) => handleDurationChange(e.target.value)} onBlur={handleDurationBlur} className="w-12 bg-zinc-100 px-2 py-1 text-center outline-none" />
          <span>s</span>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-52 border-r border-zinc-200 bg-white overflow-y-auto">
          {animatedRows.length > 0 ? animatedRows.map(({ layer, track }) => (
            <div key={`${layer.id}-${track.property}`} className={`h-8 px-4 flex items-center gap-2 text-xs truncate ${layer.id === selectedLayerId ? 'text-[#813cf4] font-semibold' : 'text-zinc-600'}`}>
              <Zap className="w-3.5 h-3.5" />
              <span className="truncate">{layer.name} - {PROPERTY_LABELS[track.property]}</span>
            </div>
          )) : (
            <div className="h-full flex items-center justify-center p-4 text-center text-xs text-zinc-400">
              {selectedLayer ? 'Click New Animation to create timeline rows' : 'Select a layer, then open Animate'}
            </div>
          )}
        </div>

        <div className="flex-1 flex flex-col relative overflow-hidden bg-[#f7f7f9]">
          <div
            ref={timelineRef}
            onMouseDown={(e) => { setIsScrubbing(true); setTimeFromPointer(e); }}
            onMouseMove={(e) => { if (isScrubbing) setTimeFromPointer(e); }}
            onMouseUp={() => setIsScrubbing(false)}
            onMouseLeave={() => setIsScrubbing(false)}
            className="h-8 border-b border-zinc-200 bg-white relative cursor-pointer"
          >
            {Array.from({ length: Math.ceil(duration) + 1 }).map((_, i) => (
              <div key={i} className="absolute top-0 bottom-0 border-l border-zinc-200 text-[10px] text-zinc-400 pl-1 pt-2" style={{ left: `${(i / duration) * 100}%` }}>{i}s</div>
            ))}
            <div className="absolute top-0 bottom-0 w-0.5 bg-[#ff315a] z-30 pointer-events-none" style={{ left: `${(currentTime / duration) * 100}%` }}>
              <div className="w-10 -translate-x-1/2 rounded-full bg-[#ff315a] text-white text-[10px] font-bold text-center py-0.5">{currentTime.toFixed(2)}</div>
            </div>
          </div>

          <div className="flex-1 relative bg-[linear-gradient(90deg,#e4e4e7_1px,transparent_1px)] bg-[length:80px_100%] overflow-y-auto">
            <div className="absolute top-0 bottom-0 w-0.5 bg-[#ff315a] z-20 pointer-events-none" style={{ left: `${(currentTime / duration) * 100}%` }} />
            {animatedRows.map(({ layer, track }) => {
              const first = track.keyframes[0];
              const last = track.keyframes[track.keyframes.length - 1] || first;
              const left = (first.time / duration) * 100;
              const width = Math.max(((last.time - first.time) / duration) * 100, 8);
              return (
                <div key={`${layer.id}-${track.property}-bar`} className={`h-8 relative border-b border-zinc-200/80 ${layer.id === selectedLayerId ? 'bg-purple-100/60' : ''}`}>
                  <button
                    onClick={() => setSelectedKeyframe({ layerId: layer.id, property: track.property, keyframe: last })}
                    className="absolute top-1.5 h-5 rounded bg-zinc-300 hover:bg-[#813cf4] transition-colors"
                    style={{ left: `${left}%`, width: `${width}%` }}
                    title={`${layer.name} - ${PROPERTY_LABELS[track.property]}`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
