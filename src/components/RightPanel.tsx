import React from 'react';
import { 
  Type, 
  Sliders, 
  Palette, 
  Move, 
  Diamond as KeyframeIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Upload
} from 'lucide-react';
import type { Layer, AnimatableProperty, LoadedFont } from '../types/motion';

interface RightPanelProps {
  layer: Layer | null;
  currentTime: number;
  onUpdateLayer: (id: string, updates: Partial<Layer>) => void;
  onAddKeyframe: (layerId: string, property: AnimatableProperty, time: number, value: number | string) => void;
  loadedFonts: LoadedFont[];
  onOpenFontModal: () => void;
}

interface NumInputProps {
  value: number;
  onChange: (val: number) => void;
  className?: string;
  fallback?: number;
}

const NumInput: React.FC<NumInputProps> = ({ value, onChange, className, fallback = 0 }) => {
  const [str, setStr] = React.useState<string>(String(value));

  React.useEffect(() => {
    setStr(String(value));
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setStr(val);
    if (val.trim() !== '' && !isNaN(Number(val))) {
      onChange(Number(val));
    }
  };

  const handleBlur = () => {
    if (str.trim() === '' || isNaN(Number(str))) {
      setStr(String(fallback));
      onChange(fallback);
    }
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      value={str}
      onChange={handleChange}
      onBlur={handleBlur}
      className={className}
    />
  );
};

export const RightPanel: React.FC<RightPanelProps> = ({
  layer,
  currentTime,
  onUpdateLayer,
  onAddKeyframe,
  loadedFonts,
  onOpenFontModal
}) => {
  if (!layer) {
    return (
      <aside className="w-72 bg-[#121318] border-l border-[#22242d] p-6 flex flex-col items-center justify-center text-center text-zinc-500 text-xs select-none shrink-0">
        <Sliders className="w-8 h-8 text-zinc-600 mb-2" />
        <p className="font-medium text-zinc-400">No Element Selected</p>
        <p className="text-[11px] text-zinc-600 mt-1">Select a layer from canvas or left panel to edit properties.</p>
      </aside>
    );
  }

  const isKeyframed = (prop: AnimatableProperty) => {
    return layer.tracks?.some((t) => t.property === prop && t.keyframes.length > 0);
  };

  const handleKeyframeAdd = (property: AnimatableProperty, val: number | string) => {
    onAddKeyframe(layer.id, property, currentTime, val);
  };

  return (
    <aside className="w-72 bg-[#121318] border-l border-[#22242d] flex flex-col h-full overflow-y-auto select-none shrink-0 z-20">
      {/* Header Info */}
      <div className="p-3 border-b border-[#22242d] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-indigo-400" />
          <span className="text-xs font-bold text-zinc-200 uppercase tracking-wider">{layer.name}</span>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 bg-[#1c1e27] text-zinc-400 rounded border border-[#2e303a]">
          {layer.type}
        </span>
      </div>

      <div className="p-4 space-y-5 text-xs text-zinc-300">
        {/* Transform Group */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-zinc-400 font-semibold text-[11px] uppercase tracking-wider">
            <div className="flex items-center gap-1">
              <Move className="w-3.5 h-3.5 text-indigo-400" />
              <span>Position & Transform</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {/* Position X */}
            <div className="bg-[#16171d] p-2 rounded-lg border border-[#22242d]">
              <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                <span>X Position</span>
                <button
                  onClick={() => handleKeyframeAdd('x', layer.x)}
                  className={`p-0.5 rounded hover:bg-[#2e303a] ${isKeyframed('x') ? 'text-indigo-400 font-bold' : 'text-zinc-500'}`}
                  title="Add Keyframe at current timestamp"
                >
                  <KeyframeIcon className="w-3 h-3" />
                </button>
              </div>
              <NumInput
                value={Math.round(layer.x)}
                onChange={(val) => onUpdateLayer(layer.id, { x: val })}
                className="w-full bg-[#09090b] text-white font-mono text-xs rounded border border-[#2e303a] px-2 py-1 outline-none"
              />
            </div>

            {/* Position Y */}
            <div className="bg-[#16171d] p-2 rounded-lg border border-[#22242d]">
              <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                <span>Y Position</span>
                <button
                  onClick={() => handleKeyframeAdd('y', layer.y)}
                  className={`p-0.5 rounded hover:bg-[#2e303a] ${isKeyframed('y') ? 'text-indigo-400 font-bold' : 'text-zinc-500'}`}
                  title="Add Keyframe at current timestamp"
                >
                  <KeyframeIcon className="w-3 h-3" />
                </button>
              </div>
              <NumInput
                value={Math.round(layer.y)}
                onChange={(val) => onUpdateLayer(layer.id, { y: val })}
                className="w-full bg-[#09090b] text-white font-mono text-xs rounded border border-[#2e303a] px-2 py-1 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {/* Scale X */}
            <div className="bg-[#16171d] p-2 rounded-lg border border-[#22242d]">
              <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                <span>Scale X</span>
                <button
                  onClick={() => handleKeyframeAdd('scaleX', layer.scaleX)}
                  className={`p-0.5 rounded hover:bg-[#2e303a] ${isKeyframed('scaleX') ? 'text-indigo-400 font-bold' : 'text-zinc-500'}`}
                  title="Add Keyframe"
                >
                  <KeyframeIcon className="w-3 h-3" />
                </button>
              </div>
              <NumInput
                value={layer.scaleX}
                onChange={(val) => onUpdateLayer(layer.id, { scaleX: val })}
                className="w-full bg-[#09090b] text-white font-mono text-xs rounded border border-[#2e303a] px-2 py-1 outline-none"
                fallback={1}
              />
            </div>

            {/* Rotation */}
            <div className="bg-[#16171d] p-2 rounded-lg border border-[#22242d]">
              <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                <span>Rotation (deg)</span>
                <button
                  onClick={() => handleKeyframeAdd('rotation', layer.rotation)}
                  className={`p-0.5 rounded hover:bg-[#2e303a] ${isKeyframed('rotation') ? 'text-indigo-400 font-bold' : 'text-zinc-500'}`}
                  title="Add Keyframe"
                >
                  <KeyframeIcon className="w-3 h-3" />
                </button>
              </div>
              <NumInput
                value={Math.round(layer.rotation)}
                onChange={(val) => onUpdateLayer(layer.id, { rotation: val })}
                className="w-full bg-[#09090b] text-white font-mono text-xs rounded border border-[#2e303a] px-2 py-1 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Opacity & Fill Color */}
        <div className="space-y-3 pt-2 border-t border-[#22242d]">
          <div className="flex items-center justify-between text-zinc-400 font-semibold text-[11px] uppercase tracking-wider">
            <div className="flex items-center gap-1">
              <Palette className="w-3.5 h-3.5 text-pink-400" />
              <span>Appearance & Color</span>
            </div>
          </div>

          {/* Opacity Slider */}
          <div className="bg-[#16171d] p-2 rounded-lg border border-[#22242d] space-y-1">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Opacity</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-zinc-200">{Math.round(layer.opacity * 100)}%</span>
                <button
                  onClick={() => handleKeyframeAdd('opacity', layer.opacity)}
                  className={`p-0.5 rounded hover:bg-[#2e303a] ${isKeyframed('opacity') ? 'text-indigo-400 font-bold' : 'text-zinc-500'}`}
                  title="Add Opacity Keyframe"
                >
                  <KeyframeIcon className="w-3 h-3" />
                </button>
              </div>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={layer.opacity}
              onChange={(e) => onUpdateLayer(layer.id, { opacity: Number(e.target.value) })}
              className="w-full accent-indigo-500 cursor-pointer"
            />
          </div>

          {/* Fill Color */}
          <div className="bg-[#16171d] p-2 rounded-lg border border-[#22242d] flex items-center justify-between">
            <span className="text-[11px] text-zinc-400">Fill Color</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={layer.fillColor}
                onChange={(e) => onUpdateLayer(layer.id, { fillColor: e.target.value })}
                className="w-6 h-6 rounded bg-transparent cursor-pointer border-none"
              />
              <input
                type="text"
                value={layer.fillColor}
                onChange={(e) => onUpdateLayer(layer.id, { fillColor: e.target.value })}
                className="w-20 bg-[#09090b] text-white font-mono text-xs rounded border border-[#2e303a] px-2 py-0.5 outline-none"
              />
              <button
                onClick={() => handleKeyframeAdd('fillColor', layer.fillColor)}
                className={`p-0.5 rounded hover:bg-[#2e303a] ${isKeyframed('fillColor') ? 'text-indigo-400 font-bold' : 'text-zinc-500'}`}
                title="Add Fill Color Keyframe"
              >
                <KeyframeIcon className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Text Layer Specific Properties */}
        {layer.type === 'text' && (
          <div className="space-y-3 pt-2 border-t border-[#22242d]">
            <div className="flex items-center justify-between text-zinc-400 font-semibold text-[11px] uppercase tracking-wider">
              <div className="flex items-center gap-1">
                <Type className="w-3.5 h-3.5 text-purple-400" />
                <span>Text Properties</span>
              </div>
            </div>

            {/* Text Content */}
            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400">Text Content</label>
              <textarea
                rows={2}
                value={layer.text || ''}
                onChange={(e) => onUpdateLayer(layer.id, { text: e.target.value })}
                className="w-full bg-[#09090b] text-white text-xs rounded border border-[#2e303a] p-2 outline-none resize-none"
              />
            </div>

            {/* Font Family Selector (includes Custom Uploaded Fonts!) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label className="text-zinc-400">Font Family</label>
                <button
                  onClick={onOpenFontModal}
                  className="text-purple-400 hover:text-purple-300 flex items-center gap-1 text-[10px]"
                >
                  <Upload className="w-3 h-3" />
                  <span>Upload Font</span>
                </button>
              </div>
              <select
                value={layer.fontFamily || 'Inter'}
                onChange={(e) => onUpdateLayer(layer.id, { fontFamily: e.target.value })}
                className="w-full bg-[#09090b] text-white text-xs rounded border border-[#2e303a] p-2 outline-none cursor-pointer"
              >
                <optgroup label="Custom Uploaded Fonts">
                  {loadedFonts.filter(f => f.custom).map(f => (
                    <option key={f.family} value={f.family}>
                      ✨ {f.family}
                    </option>
                  ))}
                  {loadedFonts.filter(f => f.custom).length === 0 && (
                    <option disabled value="">(No custom fonts uploaded yet)</option>
                  )}
                </optgroup>
                <optgroup label="System Fonts">
                  {loadedFonts.filter(f => !f.custom).map(f => (
                    <option key={f.family} value={f.family}>
                      {f.family}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {/* Font Size & Alignment */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Font Size (px)</label>
                <NumInput
                  value={layer.fontSize || 48}
                  onChange={(val) => {
                    const estimatedH = Math.round(val * 1.25);
                    onUpdateLayer(layer.id, {
                      fontSize: val,
                      height: estimatedH,
                    });
                  }}
                  className="w-full bg-[#09090b] text-white font-mono text-xs rounded border border-[#2e303a] px-2 py-1 outline-none"
                  fallback={48}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Align</label>
                <div className="flex bg-[#09090b] p-1 rounded border border-[#2e303a] justify-around">
                  <button
                    onClick={() => onUpdateLayer(layer.id, { textAlign: 'left' })}
                    className={`p-1 rounded ${layer.textAlign === 'left' ? 'bg-[#2e303a] text-white' : 'text-zinc-500'}`}
                  >
                    <AlignLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onUpdateLayer(layer.id, { textAlign: 'center' })}
                    className={`p-1 rounded ${layer.textAlign === 'center' || !layer.textAlign ? 'bg-[#2e303a] text-white' : 'text-zinc-500'}`}
                  >
                    <AlignCenter className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onUpdateLayer(layer.id, { textAlign: 'right' })}
                    className={`p-1 rounded ${layer.textAlign === 'right' ? 'bg-[#2e303a] text-white' : 'text-zinc-500'}`}
                  >
                    <AlignRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Shape Layer Specific Properties */}
        {layer.type === 'shape' && (
          <div className="space-y-3 pt-2 border-t border-[#22242d]">
            <div className="flex items-center justify-between text-zinc-400 font-semibold text-[11px] uppercase tracking-wider">
              <span>Shape Options</span>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400">Width x Height</label>
              <div className="grid grid-cols-2 gap-2">
                <NumInput
                  value={layer.width}
                  onChange={(val) => onUpdateLayer(layer.id, { width: val })}
                  className="w-full bg-[#09090b] text-white font-mono text-xs rounded border border-[#2e303a] px-2 py-1 outline-none"
                  fallback={100}
                />
                <NumInput
                  value={layer.height}
                  onChange={(val) => onUpdateLayer(layer.id, { height: val })}
                  className="w-full bg-[#09090b] text-white font-mono text-xs rounded border border-[#2e303a] px-2 py-1 outline-none"
                  fallback={100}
                />
              </div>
            </div>

            {layer.shapeType === 'rect' && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-zinc-400">
                  <span>Corner Radius</span>
                  <span className="font-mono">{layer.borderRadius || 0}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={layer.borderRadius || 0}
                  onChange={(e) => onUpdateLayer(layer.id, { borderRadius: Number(e.target.value) })}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
