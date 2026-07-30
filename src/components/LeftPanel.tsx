import React, { useRef, useState } from 'react';
import { 
  Type, 
  Square, 
  Circle, 
  Star, 
  Triangle, 
  Image as ImageIcon, 
  Eye, 
  EyeOff, 
  Lock, 
  Unlock, 
  Trash2, 
  Copy, 
  ArrowUp, 
  ArrowDown, 
  Hexagon,
  Pentagon,
  Heart,
  Diamond,
  MoveRight,
  Layers,
  ChevronDown,
  X
} from 'lucide-react';
import type { Layer, LayerType, ShapeType } from '../types/motion';

interface LeftPanelProps {
  layers: Layer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onAddLayer: (type: LayerType, shapeType?: ShapeType, imageSrc?: string, customW?: number, customH?: number) => void;
  onUpdateLayer: (id: string, updates: Partial<Layer>) => void;
  onDeleteLayer: (id: string) => void;
  onDuplicateLayer: (id: string) => void;
  onReorderLayer: (id: string, direction: 'up' | 'down') => void;
}

// Shape registry for the picker grid
const SHAPE_OPTIONS: { type: ShapeType; label: string; icon: React.ReactNode }[] = [
  { type: 'rect', label: 'Rectangle', icon: <Square className="w-5 h-5" /> },
  { type: 'circle', label: 'Circle', icon: <Circle className="w-5 h-5" /> },
  { type: 'triangle', label: 'Triangle', icon: <Triangle className="w-5 h-5" /> },
  { type: 'star', label: 'Star', icon: <Star className="w-5 h-5" /> },
  { type: 'hexagon', label: 'Hexagon', icon: <Hexagon className="w-5 h-5" /> },
  { type: 'pentagon', label: 'Pentagon', icon: <Pentagon className="w-5 h-5" /> },
  { type: 'diamond', label: 'Diamond', icon: <Diamond className="w-5 h-5" /> },
  { type: 'heart', label: 'Heart', icon: <Heart className="w-5 h-5" /> },
  { type: 'ring', label: 'Ring', icon: (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
    </svg>
  )},
  { type: 'arrow', label: 'Arrow', icon: <MoveRight className="w-5 h-5" /> },
];

export const LeftPanel: React.FC<LeftPanelProps> = ({
  layers,
  selectedLayerId,
  onSelectLayer,
  onAddLayer,
  onUpdateLayer,
  onDeleteLayer,
  onDuplicateLayer,
  onReorderLayer
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showShapePicker, setShowShapePicker] = useState(false);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result as string;
      if (src) {
        const img = new Image();
        img.onload = () => {
          let w = img.naturalWidth || 400;
          let h = img.naturalHeight || 400;
          const maxDim = 500;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          onAddLayer('image', undefined, src, w, h);
        };
        img.src = src;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddShape = (shapeType: ShapeType) => {
    onAddLayer('shape', shapeType);
    setShowShapePicker(false);
  };

  const getLayerIcon = (layer: Layer) => {
    if (layer.type === 'text') return <Type className="w-4 h-4 text-purple-400" />;
    if (layer.type === 'image') return <ImageIcon className="w-4 h-4 text-emerald-400" />;
    if (layer.type === 'shape') {
      switch (layer.shapeType) {
        case 'circle': return <Circle className="w-4 h-4 text-amber-400" />;
        case 'star': return <Star className="w-4 h-4 text-yellow-400" />;
        case 'triangle': return <Triangle className="w-4 h-4 text-pink-400" />;
        case 'hexagon': return <Hexagon className="w-4 h-4 text-cyan-400" />;
        case 'pentagon': return <Pentagon className="w-4 h-4 text-teal-400" />;
        case 'diamond': return <Diamond className="w-4 h-4 text-rose-400" />;
        case 'heart': return <Heart className="w-4 h-4 text-red-400" />;
        case 'arrow': return <MoveRight className="w-4 h-4 text-orange-400" />;
        case 'ring': return <Circle className="w-4 h-4 text-violet-400" />;
        default: return <Square className="w-4 h-4 text-blue-400" />;
      }
    }
    return <Square className="w-4 h-4 text-zinc-400" />;
  };

  return (
    <aside className="w-64 bg-[#121318] border-r border-[#22242d] flex flex-col h-full select-none shrink-0 z-20">
      {/* Panel Header & Add Buttons */}
      <div className="p-3 border-b border-[#22242d] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-300 uppercase tracking-wider">
            <Layers className="w-4 h-4 text-indigo-400" />
            <span>Elements</span>
          </div>
          <span className="text-[11px] text-zinc-500 font-mono">{layers.length} items</span>
        </div>

        {/* 3 Main Action Buttons: Text, Shape, Image */}
        <div className="flex gap-1.5">
          {/* Text Button */}
          <button
            onClick={() => onAddLayer('text')}
            className="flex-1 flex flex-col items-center gap-1.5 px-2 py-2.5 bg-[#1c1e27] hover:bg-purple-500/15 hover:border-purple-500/40 text-zinc-300 hover:text-purple-300 text-[11px] font-medium rounded-lg border border-[#2e303a] transition-all duration-200 group"
          >
            <Type className="w-5 h-5 text-purple-400 group-hover:scale-110 transition-transform" />
            <span>Text</span>
          </button>

          {/* Shape Button (toggle picker) */}
          <button
            onClick={() => setShowShapePicker(!showShapePicker)}
            className={`flex-1 flex flex-col items-center gap-1.5 px-2 py-2.5 text-[11px] font-medium rounded-lg border transition-all duration-200 group ${
              showShapePicker
                ? 'bg-blue-500/15 border-blue-500/40 text-blue-300'
                : 'bg-[#1c1e27] hover:bg-blue-500/15 hover:border-blue-500/40 text-zinc-300 hover:text-blue-300 border-[#2e303a]'
            }`}
          >
            <Square className="w-5 h-5 text-blue-400 group-hover:scale-110 transition-transform" />
            <span className="flex items-center gap-0.5">
              Shape
              <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${showShapePicker ? 'rotate-180' : ''}`} />
            </span>
          </button>

          {/* Image Button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 flex flex-col items-center gap-1.5 px-2 py-2.5 bg-[#1c1e27] hover:bg-emerald-500/15 hover:border-emerald-500/40 text-zinc-300 hover:text-emerald-300 text-[11px] font-medium rounded-lg border border-[#2e303a] transition-all duration-200 group"
          >
            <ImageIcon className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform" />
            <span>Image</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageUpload}
            accept="image/*"
            className="hidden"
          />
        </div>

        {/* Shape Picker Grid (Expandable) */}
        {showShapePicker && (
          <div className="bg-[#16171d] border border-[#2e303a] rounded-lg p-2 animate-in slide-in-from-top-2 duration-200">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Choose Shape</span>
              <button
                onClick={() => setShowShapePicker(false)}
                className="p-0.5 hover:bg-[#2e303a] rounded text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {SHAPE_OPTIONS.map((shape) => (
                <button
                  key={shape.type}
                  onClick={() => handleAddShape(shape.type)}
                  className="flex flex-col items-center gap-1 p-2 rounded-md bg-[#1c1e27] hover:bg-indigo-500/20 hover:border-indigo-500/40 border border-transparent text-zinc-400 hover:text-indigo-300 transition-all duration-150 group/shape"
                  title={shape.label}
                >
                  <div className="group-hover/shape:scale-110 transition-transform">
                    {shape.icon}
                  </div>
                  <span className="text-[9px] font-medium truncate w-full text-center leading-none">
                    {shape.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Layer Tree List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {layers.length === 0 ? (
          <div className="h-40 flex flex-col items-center justify-center text-center p-4 text-zinc-500 text-xs">
            <p>No layers in canvas</p>
            <p className="text-[11px] mt-1 text-zinc-600">Click buttons above to add elements</p>
          </div>
        ) : (
          // Display in reverse order so top element in tree is top in canvas stack
          [...layers].reverse().map((layer) => {
            const isSelected = layer.id === selectedLayerId;
            return (
              <div
                key={layer.id}
                onClick={() => onSelectLayer(layer.id)}
                className={`group flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer border transition-all ${
                  isSelected
                    ? 'bg-indigo-500/15 border-indigo-500/50 text-white shadow-sm'
                    : 'bg-[#16171d] hover:bg-[#1c1e27] border-[#22242d] text-zinc-300'
                }`}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {getLayerIcon(layer)}
                  <input
                    type="text"
                    value={layer.name}
                    onChange={(e) => onUpdateLayer(layer.id, { name: e.target.value })}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-transparent text-xs text-zinc-200 font-medium outline-none truncate w-full hover:bg-[#22242d]/50 focus:bg-[#22242d] px-1 rounded"
                  />
                </div>

                {/* Layer Control Icons */}
                <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateLayer(layer.id, { visible: !layer.visible });
                    }}
                    className="p-1 hover:bg-[#2e303a] rounded text-zinc-400 hover:text-white"
                    title={layer.visible ? "Hide Layer" : "Show Layer"}
                  >
                    {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-zinc-600" />}
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateLayer(layer.id, { locked: !layer.locked });
                    }}
                    className="p-1 hover:bg-[#2e303a] rounded text-zinc-400 hover:text-white"
                    title={layer.locked ? "Unlock Layer" : "Lock Layer"}
                  >
                    {layer.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5 text-zinc-600" />}
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicateLayer(layer.id);
                    }}
                    className="p-1 hover:bg-[#2e303a] rounded text-zinc-400 hover:text-white"
                    title="Duplicate Layer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorderLayer(layer.id, 'up');
                    }}
                    className="p-1 hover:bg-[#2e303a] rounded text-zinc-400 hover:text-white"
                    title="Move Layer Up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorderLayer(layer.id, 'down');
                    }}
                    className="p-1 hover:bg-[#2e303a] rounded text-zinc-400 hover:text-white"
                    title="Move Layer Down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteLayer(layer.id);
                    }}
                    className="p-1 hover:bg-[#2e303a] rounded text-zinc-400 hover:text-red-400"
                    title="Delete Layer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
