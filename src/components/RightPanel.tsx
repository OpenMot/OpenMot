import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  Move,
  Palette,
  Plus,
  Sliders,
  Sparkles,
  Type,
  Upload,
  Zap
} from 'lucide-react';
import type { AnimatableProperty, EasingType, Layer, LoadedFont } from '../types/motion';
import { EASING_OPTIONS } from '../utils/easings';

export type EditorMode = 'design' | 'animate';

interface RightPanelProps {
  layer: Layer | null;
  currentTime: number;
  editorMode: EditorMode;
  onEditorModeChange: (mode: EditorMode) => void;
  onUpdateLayer: (id: string, updates: Partial<Layer>) => void;
  onAddKeyframe: (layerId: string, property: AnimatableProperty, time: number, value: number | string, easing?: EasingType) => void;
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

  return (
    <input
      type="text"
      inputMode="decimal"
      value={str}
      onChange={(e) => {
        const val = e.target.value;
        setStr(val);
        if (val.trim() !== '' && !isNaN(Number(val))) onChange(Number(val));
      }}
      onBlur={() => {
        if (str.trim() === '' || isNaN(Number(str))) {
          setStr(String(fallback));
          onChange(fallback);
        }
      }}
      className={className}
    />
  );
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="space-y-1 text-[11px] text-zinc-500">
    <span>{label}</span>
    {children}
  </label>
);

export const RightPanel: React.FC<RightPanelProps> = ({
  layer,
  currentTime,
  editorMode,
  onEditorModeChange,
  onUpdateLayer,
  onAddKeyframe,
  loadedFonts,
  onOpenFontModal
}) => {
  const [selectedEase, setSelectedEase] = React.useState<EasingType>('power2.inOut');
  const [showEaseGrid, setShowEaseGrid] = React.useState(false);

  const addAnimation = (property: AnimatableProperty, from: number | string, to: number | string) => {
    if (!layer) return;
    const start = currentTime;
    const end = Math.min(start + 0.7, Math.max(start + 0.1, 5));
    onAddKeyframe(layer.id, property, start, from, selectedEase);
    onAddKeyframe(layer.id, property, end, to, selectedEase);
  };

  return (
    <aside className="w-[300px] bg-white border-l border-zinc-200 flex flex-col h-full overflow-y-auto select-none shrink-0 z-20 text-zinc-900">
      <div className="grid grid-cols-2 gap-1 p-2 bg-zinc-100 border-b border-zinc-200">
        {(['design', 'animate'] as EditorMode[]).map((mode) => (
          <button
            key={mode}
            onClick={() => onEditorModeChange(mode)}
            className={`py-2 text-xs font-bold transition-colors ${editorMode === mode ? 'bg-[#18151f] text-white' : 'bg-white text-zinc-500 hover:text-zinc-900'}`}
          >
            {mode === 'design' ? 'Design' : 'Animate'}
          </button>
        ))}
      </div>

      {!layer ? (
        <div className="p-6 flex flex-1 flex-col items-center justify-center text-center text-zinc-400 text-xs">
          <Sliders className="w-8 h-8 mb-2" />
          <p className="font-semibold text-zinc-600">No Element Selected</p>
          <p className="mt-1">Select a layer from canvas or left panel to edit properties.</p>
        </div>
      ) : editorMode === 'animate' ? (
        <div className="text-xs">
          <div className="p-4 border-b border-zinc-200 flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold"><Sparkles className="w-4 h-4 text-purple-600" />{layer.name}</div>
            <button className="px-2 py-1 rounded bg-zinc-100 text-[10px] font-semibold">•••</button>
          </div>

          <section className="p-4 space-y-4 border-b border-zinc-200">
            <h3 className="font-bold text-[11px] uppercase">Initial value</h3>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Width"><NumInput value={layer.width} onChange={() => undefined} className="w-full bg-zinc-50 px-3 py-2 outline-none" /></Field>
              <Field label="Height"><NumInput value={layer.height} onChange={() => undefined} className="w-full bg-zinc-50 px-3 py-2 outline-none" /></Field>
            </div>
          </section>

          <section className="p-4 space-y-4 border-b border-zinc-200">
            <h3 className="font-bold text-[11px] uppercase">To</h3>
            <div className="grid grid-cols-2 gap-2">
              <Field label="X"><NumInput value={Math.round(layer.x + 160)} onChange={(val) => addAnimation('x', layer.x, val)} className="w-full bg-zinc-50 px-3 py-2 outline-none" /></Field>
              <Field label="Opacity"><NumInput value={100} onChange={(val) => addAnimation('opacity', layer.opacity, val / 100)} className="w-full bg-zinc-50 px-3 py-2 outline-none" /></Field>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-bold text-[11px]">Anchor point</span>
              <button className="flex items-center gap-2 px-3 py-2 bg-zinc-50"><span>Center</span><ChevronDown className="w-3 h-3" /></button>
            </div>
          </section>

          <section className="p-4 space-y-4 border-b border-zinc-200 relative">
            <div className="flex items-center justify-between"><h3 className="font-bold text-[11px] uppercase">Animation</h3><button>•••</button></div>
            <Field label="Duration"><NumInput value={0.7} onChange={() => undefined} className="w-full bg-zinc-50 px-3 py-2 outline-none" /></Field>
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-zinc-500">Easing</span>
              <button onClick={() => setShowEaseGrid((v) => !v)} className="w-32 flex justify-between items-center px-3 py-2 bg-zinc-50 font-semibold">
                {EASING_OPTIONS.find((e) => e.value === selectedEase)?.shortLabel || 'Smooth'} <Sliders className="w-3 h-3" />
              </button>
            </div>
            {showEaseGrid && (
              <div className="absolute right-[300px] top-0 w-48 bg-[#18151f] text-white p-4 grid grid-cols-2 gap-2 shadow-2xl z-40">
                {EASING_OPTIONS.map((ease) => (
                  <button key={ease.value} onClick={() => { setSelectedEase(ease.value); setShowEaseGrid(false); }} className={`h-16 rounded-sm flex flex-col items-center justify-center gap-1 ${selectedEase === ease.value ? 'bg-sky-400' : 'bg-[#282430]'}`}>
                    <span className="text-xl leading-none">⌁</span><span className="text-[10px]">{ease.shortLabel}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <div className="p-3 space-y-2">
            <button onClick={() => addAnimation('opacity', 0, layer.opacity)} className="w-full bg-[#813cf4] hover:bg-[#7130dd] text-white font-bold py-3">New Animation</button>
            <button onClick={() => addAnimation('scaleX', 0, layer.scaleX)} className="w-full bg-purple-100 text-[#813cf4] font-bold py-3"><Plus className="inline w-4 h-4 mr-1" />Add animation</button>
          </div>
        </div>
      ) : (
        <div className="p-4 space-y-5 text-xs">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
            <div className="flex items-center gap-2 font-bold"><Zap className="w-4 h-4 text-purple-600" />Scene 1</div>
            <button className="px-2 py-1 bg-zinc-50">•••</button>
          </div>

          <section className="space-y-3">
            <h3 className="font-bold">Layout</h3>
            <div className="grid grid-cols-2 gap-2">
              <Field label="X"><NumInput value={Math.round(layer.x)} onChange={(val) => onUpdateLayer(layer.id, { x: val })} className="w-full bg-zinc-50 px-3 py-2 outline-none" /></Field>
              <Field label="Y"><NumInput value={Math.round(layer.y)} onChange={(val) => onUpdateLayer(layer.id, { y: val })} className="w-full bg-zinc-50 px-3 py-2 outline-none" /></Field>
              <Field label="Width"><NumInput value={layer.width} onChange={(val) => onUpdateLayer(layer.id, { width: val })} className="w-full bg-zinc-50 px-3 py-2 outline-none" /></Field>
              <Field label="Height"><NumInput value={layer.height} onChange={(val) => onUpdateLayer(layer.id, { height: val })} className="w-full bg-zinc-50 px-3 py-2 outline-none" /></Field>
              <Field label="Scale"><NumInput value={layer.scaleX} onChange={(val) => onUpdateLayer(layer.id, { scaleX: val, scaleY: val })} className="w-full bg-zinc-50 px-3 py-2 outline-none" fallback={1} /></Field>
              <Field label="Rotation"><NumInput value={Math.round(layer.rotation)} onChange={(val) => onUpdateLayer(layer.id, { rotation: val })} className="w-full bg-zinc-50 px-3 py-2 outline-none" /></Field>
            </div>
          </section>

          <section className="space-y-3 pt-4 border-t border-zinc-200">
            <div className="flex items-center gap-2 font-bold"><Palette className="w-4 h-4 text-purple-600" />Fill</div>
            <div className="flex items-center gap-3">
              <input type="color" value={layer.fillColor} onChange={(e) => onUpdateLayer(layer.id, { fillColor: e.target.value })} />
              <input type="text" value={layer.fillColor} onChange={(e) => onUpdateLayer(layer.id, { fillColor: e.target.value })} className="flex-1 bg-zinc-50 px-3 py-2 outline-none" />
            </div>
            <Field label="Opacity"><input type="range" min="0" max="1" step="0.01" value={layer.opacity} onChange={(e) => onUpdateLayer(layer.id, { opacity: Number(e.target.value) })} className="w-full accent-[#813cf4]" /></Field>
          </section>

          {layer.type === 'text' && (
            <section className="space-y-3 pt-4 border-t border-zinc-200">
              <div className="flex items-center gap-2 font-bold"><Type className="w-4 h-4 text-purple-600" />Text</div>
              <textarea value={layer.text || ''} onChange={(e) => onUpdateLayer(layer.id, { text: e.target.value })} className="w-full bg-zinc-50 p-3 outline-none" />
              <div className="flex items-center justify-between"><span className="text-zinc-500">Font Family</span><button onClick={onOpenFontModal} className="text-purple-600 flex items-center gap-1"><Upload className="w-3 h-3" />Upload</button></div>
              <select value={layer.fontFamily || 'Inter'} onChange={(e) => onUpdateLayer(layer.id, { fontFamily: e.target.value })} className="w-full bg-zinc-50 p-2 outline-none">{loadedFonts.map((f) => <option key={f.family} value={f.family}>{f.family}</option>)}</select>
              <div className="flex gap-2"><button onClick={() => onUpdateLayer(layer.id, { textAlign: 'left' })}><AlignLeft /></button><button onClick={() => onUpdateLayer(layer.id, { textAlign: 'center' })}><AlignCenter /></button><button onClick={() => onUpdateLayer(layer.id, { textAlign: 'right' })}><AlignRight /></button></div>
            </section>
          )}
        </div>
      )}
    </aside>
  );
};
