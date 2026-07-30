import React, { useState, useRef } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Repeat, 
  Plus, 
  Trash2, 
  Diamond as KeyframeIcon,
  Clock
} from 'lucide-react';
import type { Layer, AnimatableProperty, Keyframe, CanvasConfig } from '../types/motion';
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
  onAddKeyframe,
  onUpdateKeyframe,
  onDeleteKeyframe
}) => {
  const selectedLayer = layers.find(l => l.id === selectedLayerId);
  const [selectedKeyframe, setSelectedKeyframe] = useState<{
    property: AnimatableProperty;
    keyframe: Keyframe;
  } | null>(null);

  const timelineRef = useRef<HTMLDivElement>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const duration = canvasConfig.duration;
  const [durationStr, setDurationStr] = useState<string>(String(duration));

  React.useEffect(() => {
    setDurationStr(String(canvasConfig.duration));
  }, [canvasConfig.duration]);

  const handleDurationChange = (val: string) => {
    const stripped = val.replace(/^0+(?=\d)/, '');
    setDurationStr(stripped);
    const num = parseInt(stripped, 10);
    if (!isNaN(num) && num >= 5) {
      setCanvasConfig(prev => ({ ...prev, duration: num }));
    }
  };

  const handleDurationBlur = () => {
    const num = parseInt(durationStr, 10);
    const fallback = isNaN(num) || num < 5 ? 5 : num;
    setDurationStr(String(fallback));
    setCanvasConfig(prev => ({ ...prev, duration: fallback }));
  };

  const fps = canvasConfig.fps;
  const currentFrame = Math.round(currentTime * fps);

  // Convert time (seconds) to formatted string 00:02.15
  const formatTimecode = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    const millis = Math.floor((sec % 1) * 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(2, '0')}`;
  };

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newTime = Math.max(0, Math.min(duration, (clickX / rect.width) * duration));
    setCurrentTime(newTime);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    setIsScrubbing(true);
    handleTimelineClick(e);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isScrubbing || !timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newTime = Math.max(0, Math.min(duration, (clickX / rect.width) * duration));
    setCurrentTime(newTime);
  };

  const handleMouseUp = () => {
    setIsScrubbing(false);
  };

  const trackLabels: { prop: AnimatableProperty; label: string }[] = [
    { prop: 'x', label: 'Position X' },
    { prop: 'y', label: 'Position Y' },
    { prop: 'scaleX', label: 'Scale X' },
    { prop: 'rotation', label: 'Rotation' },
    { prop: 'opacity', label: 'Opacity' },
    { prop: 'fillColor', label: 'Fill Color' },
  ];

  return (
    <div 
      className="h-64 bg-[#121318] border-t border-[#22242d] flex flex-col select-none shrink-0 z-30"
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Top Toolbar */}
      <div className="h-10 border-b border-[#22242d] px-4 flex items-center justify-between bg-[#16171d]">
        {/* Playback Controls */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setCurrentTime(0)}
            className="p-1.5 text-zinc-400 hover:text-white rounded hover:bg-[#22242d] transition-colors"
            title="Jump to Start (00:00.00)"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsPlaying(p => !p)}
            className="p-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full transition-all shadow-md shadow-indigo-600/30 active:scale-95"
            title={isPlaying ? "Pause (Spacebar)" : "Play (Spacebar)"}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white ml-0.5" />}
          </button>

          <button
            onClick={() => setIsLooping(l => !l)}
            className={`p-1.5 rounded transition-colors ${
              isLooping ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30' : 'text-zinc-500 hover:text-zinc-300'
            }`}
            title="Toggle Loop Playback"
          >
            <Repeat className="w-4 h-4" />
          </button>

          {/* Time & Frame Display */}
          <div className="flex items-center gap-2 pl-3 border-l border-[#2e303a] text-xs">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-mono text-zinc-200 font-semibold w-24">
              {formatTimecode(currentTime)}
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">
              F: {currentFrame} / {Math.round(duration * fps)}
            </span>
          </div>
        </div>

        {/* Selected Keyframe Easing Inspector & Timeline Duration Editor */}
        <div className="flex items-center gap-4">
          {selectedKeyframe && selectedLayer && (
            <div className="flex items-center gap-2 bg-[#09090b] px-3 py-1 rounded-lg border border-indigo-500/40">
              <KeyframeIcon className="w-3.5 h-3.5 text-indigo-400" />
              <span className="text-xs text-zinc-300 font-medium">Easing:</span>
              <select
                value={selectedKeyframe.keyframe.easing}
                onChange={(e) => {
                  const newEasing = e.target.value as any;
                  onUpdateKeyframe(selectedLayer.id, selectedKeyframe.property, selectedKeyframe.keyframe.id, { easing: newEasing });
                  setSelectedKeyframe(prev => prev ? { ...prev, keyframe: { ...prev.keyframe, easing: newEasing } } : null);
                }}
                className="bg-transparent text-xs text-indigo-300 font-semibold border-none outline-none cursor-pointer"
              >
                {EASING_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value} className="bg-[#121318]">
                    {opt.label}
                  </option>
                ))}
              </select>

              <button
                onClick={() => {
                  onDeleteKeyframe(selectedLayer.id, selectedKeyframe.property, selectedKeyframe.keyframe.id);
                  setSelectedKeyframe(null);
                }}
                className="p-1 hover:bg-[#22242d] rounded text-red-400 hover:text-red-300 ml-1"
                title="Delete Keyframe"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Timeline Duration Expander */}
          <div className="flex items-center gap-2 text-xs text-zinc-400 bg-[#09090b] px-2 py-1 rounded-lg border border-[#22242d]">
            <span>Duration:</span>
            <input
              type="number"
              min="5"
              max="600"
              step="1"
              value={durationStr}
              onChange={(e) => handleDurationChange(e.target.value)}
              onBlur={handleDurationBlur}
              className="w-12 bg-[#16171d] text-center text-zinc-200 font-mono rounded border border-[#2e303a] px-1 py-0.5 text-xs outline-none"
            />
            <span>s</span>
          </div>
        </div>
      </div>

      {/* Main Track & Scrubber Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Track Names */}
        <div className="w-56 border-r border-[#22242d] bg-[#121318] overflow-y-auto shrink-0">
          <div className="h-7 border-b border-[#22242d] px-3 flex items-center text-[11px] font-bold text-zinc-500 uppercase tracking-wider">
            <span>Property Tracks</span>
          </div>

          {selectedLayer ? (
            <div className="p-1 space-y-1">
              <div className="px-2 py-1 text-xs font-semibold text-indigo-300 flex items-center justify-between">
                <span>{selectedLayer.name}</span>
                <span className="text-[10px] text-zinc-500">{selectedLayer.type}</span>
              </div>

              {trackLabels.map(({ prop, label }) => {
                const track = selectedLayer.tracks?.find(t => t.property === prop);
                const hasKeyframes = track && track.keyframes.length > 0;
                return (
                  <div 
                    key={prop} 
                    className={`h-7 px-3 flex items-center justify-between text-xs rounded transition-colors ${
                      hasKeyframes ? 'bg-[#1a1c24] text-zinc-200' : 'text-zinc-400 hover:bg-[#16171d]'
                    }`}
                  >
                    <span>{label}</span>
                    <button
                      onClick={() => {
                        const currentVal = (selectedLayer as any)[prop] ?? 0;
                        onAddKeyframe(selectedLayer.id, prop, currentTime, currentVal);
                      }}
                      className="p-1 hover:bg-[#2a2d3a] rounded text-zinc-500 hover:text-indigo-400"
                      title={`Add ${label} Keyframe at ${currentTime.toFixed(2)}s`}
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 text-center text-xs text-zinc-500">
              Select a layer to view and edit motion tracks
            </div>
          )}
        </div>

        {/* Right Timeline Grid & Keyframe Track View */}
        <div className="flex-1 flex flex-col relative overflow-hidden bg-[#09090b]">
          {/* Ruler Header */}
          <div
            ref={timelineRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            className="h-7 border-b border-[#22242d] bg-[#16171d] relative cursor-pointer select-none"
          >
            {/* Time Ticks */}
            {Array.from({ length: Math.ceil(duration) + 1 }).map((_, i) => (
              <div
                key={i}
                className="absolute top-0 bottom-0 border-l border-[#292b36] flex items-end pb-1 pl-1 text-[10px] font-mono text-zinc-500 pointer-events-none"
                style={{ left: `${(i / duration) * 100}%` }}
              >
                {i}s
              </div>
            ))}

            {/* Red Playhead / Scrubber Needle */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-30 pointer-events-none"
              style={{ left: `${(currentTime / duration) * 100}%` }}
            >
              <div className="w-3 h-3 bg-red-500 rounded-b transform -translate-x-[5px] shadow-md shadow-red-500/50" />
            </div>
          </div>

          {/* Tracks Area */}
          <div 
            className="flex-1 overflow-y-auto relative bg-timeline-grid"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
          >
            {/* Red Scrubber Line down the tracks */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-red-500/60 z-20 pointer-events-none"
              style={{ left: `${(currentTime / duration) * 100}%` }}
            />

            {selectedLayer && (
              <div className="p-1 space-y-1">
                <div className="h-6" /> {/* Spacer for layer title header */}

                {trackLabels.map(({ prop }) => {
                  const track = selectedLayer.tracks?.find(t => t.property === prop);
                  const keyframes = track?.keyframes || [];

                  return (
                    <div key={prop} className="h-7 relative border-b border-[#1c1e27]/50">
                      {keyframes.map((kf) => {
                        const leftPercent = (kf.time / duration) * 100;
                        const isSelected = selectedKeyframe?.keyframe.id === kf.id;

                        return (
                          <div
                            key={kf.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedKeyframe({ property: prop, keyframe: kf });
                            }}
                            className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 transform rotate-45 cursor-pointer z-20 transition-transform hover:scale-125 border ${
                              isSelected
                                ? 'bg-indigo-400 border-white shadow-md shadow-indigo-500'
                                : 'bg-indigo-600 border-indigo-300 hover:bg-indigo-500'
                            }`}
                            style={{ left: `${leftPercent}%` }}
                            title={`Keyframe at ${kf.time.toFixed(2)}s (${kf.easing})`}
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
