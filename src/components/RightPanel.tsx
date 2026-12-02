import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  Image as ImageIcon,
  Monitor,
  MoreHorizontal,
  Palette,
  Plus,
  Settings,
  Sliders,
  Sparkles,
  Type,
  Upload,
  Zap,
  Crop
} from 'lucide-react';
import type { AnimatableProperty, AnimationPreset, AnimationPresetType, AnimationMode, CanvasConfig, CanvasPreset, EasingType, Layer, LoadedFont, CropShapeType, StrokeLineType, ShadowType } from '../types/motion';
import { EASING_OPTIONS } from '../utils/easings';
import { CropImageModal } from './CropImageModal';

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
  canvasConfig: CanvasConfig;
  onUpdateCanvasConfig: (updater: React.SetStateAction<CanvasConfig>) => void;
}

interface NumInputProps {
  value: number;
  onChange: (val: number) => void;
  className?: string;
  fallback?: number;
  suffix?: string;
}

const NumInput: React.FC<NumInputProps> = ({ value, onChange, className, fallback = 0, suffix }) => {
  const [str, setStr] = React.useState<string>(String(value));

  React.useEffect(() => {
    setStr(String(value));
  }, [value]);

  return (
    <div className="relative flex items-center">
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
      {suffix && <span className="absolute right-2 text-[10px] text-zinc-500 pointer-events-none">{suffix}</span>}
    </div>
  );
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="space-y-1 text-[11px] text-zinc-500 block">
    <span>{label}</span>
    {children}
  </label>
);

const SectionHeader: React.FC<{ title: string; checkbox?: boolean; checked?: boolean; onToggle?: () => void }> = ({ title, checkbox, checked, onToggle }) => (
  <div className="flex items-center justify-between">
    <h3 className="font-semibold text-[11px] text-zinc-300 uppercase tracking-wider">{title}</h3>
    {checkbox && (
      <button
        onClick={onToggle}
        className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${checked ? 'bg-indigo-500 border-indigo-500' : 'border-zinc-600 bg-transparent'}`}
      >
        {checked && <span className="text-white text-[10px]">✓</span>}
      </button>
    )}
  </div>
);

const inputClass = "w-full bg-[#1c1e27] text-zinc-200 px-3 py-2 outline-none rounded border border-[#2e303a] text-xs focus:border-indigo-500/50 transition-colors";

export const RightPanel: React.FC<RightPanelProps> = ({
  layer,
  currentTime,
  editorMode,
  onEditorModeChange,
  onUpdateLayer,
  onAddKeyframe,
  loadedFonts,
  onOpenFontModal,
  canvasConfig,
  onUpdateCanvasConfig
}) => {
  const [selectedEase, setSelectedEase] = React.useState<EasingType>('power2.inOut');
  const [animateSubTab, setAnimateSubTab] = React.useState<'none' | 'presets' | 'custom' | 'effects'>('none');
  const [isCropModalOpen, setIsCropModalOpen] = React.useState(false);
  const [pendingShape, setPendingShape] = React.useState<CropShapeType | null>(null);

  // Canvas resize state
  const [customWStr, setCustomWStr] = React.useState(String(canvasConfig.width));
  const [customHStr, setCustomHStr] = React.useState(String(canvasConfig.height));

  React.useEffect(() => {
    setCustomWStr(String(canvasConfig.width));
    setCustomHStr(String(canvasConfig.height));
  }, [canvasConfig.width, canvasConfig.height]);

  const handlePresetChange = (preset: CanvasPreset) => {
    if (preset === 'square') {
      onUpdateCanvasConfig(prev => ({ ...prev, preset, width: 1080, height: 1080 }));
    } else if (preset === 'landscape') {
      onUpdateCanvasConfig(prev => ({ ...prev, preset, width: 1920, height: 1080 }));
    } else if (preset === 'portrait') {
      onUpdateCanvasConfig(prev => ({ ...prev, preset, width: 1080, height: 1920 }));
    } else {
      onUpdateCanvasConfig(prev => ({ ...prev, preset: 'custom' }));
    }
  };

  const handleCustomW = (val: string) => {
    const stripped = val.replace(/^0+(?=\d)/, '');
    setCustomWStr(stripped);
    const num = parseInt(stripped, 10);
    if (!isNaN(num) && num >= 100) {
      onUpdateCanvasConfig(prev => ({ ...prev, preset: 'custom', width: num }));
    }
  };

  const handleCustomH = (val: string) => {
    const stripped = val.replace(/^0+(?=\d)/, '');
    setCustomHStr(stripped);
    const num = parseInt(stripped, 10);
    if (!isNaN(num) && num >= 100) {
      onUpdateCanvasConfig(prev => ({ ...prev, preset: 'custom', height: num }));
    }
  };

  const handleImageReplace = () => {
    if (!layer) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = ev.target?.result as string;
        if (dataUrl) {
          const img = new window.Image();
          img.onload = () => {
            onUpdateLayer(layer.id, { src: dataUrl, width: img.naturalWidth, height: img.naturalHeight });
          };
          img.src = dataUrl;
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleAlignPosition = (pos: 'top-left' | 'top-center' | 'top-right' | 'left' | 'center' | 'right' | 'bottom-left' | 'bottom-center' | 'bottom-right') => {
    if (!layer) return;
    const w = layer.width || 200;
    const h = layer.height || 200;
    const cW = canvasConfig.width;
    const cH = canvasConfig.height;

    let newX = layer.x;
    let newY = layer.y;

    if (pos.endsWith('left')) {
      newX = w / 2;
    } else if (pos.endsWith('right')) {
      newX = cW - w / 2;
    } else if (pos.endsWith('center') || pos === 'center') {
      newX = cW / 2;
    }

    if (pos.startsWith('top')) {
      newY = h / 2;
    } else if (pos.startsWith('bottom')) {
      newY = cH - h / 2;
    } else if (pos === 'left' || pos === 'center' || pos === 'right') {
      newY = cH / 2;
    }

    onUpdateLayer(layer.id, { x: Math.round(newX), y: Math.round(newY) });
  };

  const PRESET_OPTIONS: { type: AnimationPresetType; label: string; icon: string }[] = [
    { type: 'fade', label: 'Fade', icon: '◐' },
    { type: 'slide', label: 'Slide', icon: '→' },
    { type: 'scale', label: 'Scale', icon: '⊕' },
    { type: 'blur', label: 'Blur', icon: '◎' },
    { type: 'bounce', label: 'Bounce', icon: '⤵' },
  ];

  const handleApplyPreset = (presetType: AnimationPresetType) => {
    if (!layer) return;
    const existing = layer.animation;
    const newAnimation: AnimationPreset = {
      type: presetType,
      mode: existing?.mode || 'in',
      duration: existing?.duration || 0.44,
      offset: existing?.offset || 0,
      easing: existing?.easing || 'power2.inOut',
    };
    onUpdateLayer(layer.id, { animation: newAnimation });
    setAnimateSubTab('none'); // Go back to showing the configured animation
  };

  const handleUpdateAnimation = (updates: Partial<AnimationPreset>) => {
    if (!layer || !layer.animation) return;
    onUpdateLayer(layer.id, {
      animation: { ...layer.animation, ...updates },
    });
  };

  const handleRemoveAnimation = () => {
    if (!layer) return;
    onUpdateLayer(layer.id, { animation: undefined });
  };

  const renderAnimateSubTab = () => {
    if (animateSubTab === 'none') return null;

    if (animateSubTab === 'presets') {
      return (
        <div className="flex flex-col h-full">
          <div className="grid grid-cols-3 gap-1 p-2 border-b border-[#22242d]">
            {(['presets', 'custom', 'effects'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setAnimateSubTab(tab)}
                className={`py-2 text-[11px] font-semibold rounded transition-colors capitalize ${animateSubTab === tab ? 'bg-indigo-500 text-white' : 'text-zinc-500 hover:text-zinc-300 hover:bg-[#1c1e27]'}`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Preset Grid */}
          <div className="p-3 space-y-3 flex-1 overflow-y-auto">
            <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block">Animation Presets</span>
            <div className="grid grid-cols-2 gap-2">
              {PRESET_OPTIONS.map(({ type, label, icon }) => {
                const isActive = layer?.animation?.type === type;
                const isAvailable = type === 'fade'; // Only Fade implemented for now
                return (
                  <button
                    key={type}
                    onClick={() => isAvailable && handleApplyPreset(type)}
                    disabled={!isAvailable}
                    className={`relative py-4 px-3 rounded-lg border text-center transition-all ${
                      isActive
                        ? 'bg-indigo-500/20 border-indigo-500/60 text-indigo-300 shadow-lg shadow-indigo-500/10'
                        : isAvailable
                          ? 'bg-[#1c1e27] border-[#2e303a] text-zinc-300 hover:border-indigo-500/40 hover:bg-indigo-500/10 hover:text-indigo-300'
                          : 'bg-[#1c1e27]/50 border-[#2e303a]/50 text-zinc-600 cursor-not-allowed'
                    }`}
                  >
                    <span className="text-2xl block mb-1.5">{icon}</span>
                    <span className="text-xs font-semibold">{label}</span>
                    {!isAvailable && (
                      <span className="absolute top-1.5 right-1.5 text-[8px] bg-zinc-700/80 text-zinc-500 px-1.5 py-0.5 rounded-full font-semibold">SOON</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => setAnimateSubTab('none')}
            className="mx-3 mb-3 py-2.5 text-xs text-zinc-400 hover:text-zinc-200 border border-[#2e303a] rounded hover:bg-[#1c1e27] transition-colors"
          >
            ← Back
          </button>
        </div>
      );
    }

    // Custom & Effects tabs — coming soon placeholder
    return (
      <div className="flex flex-col h-full">
        <div className="grid grid-cols-3 gap-1 p-2 border-b border-[#22242d]">
          {(['presets', 'custom', 'effects'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setAnimateSubTab(tab)}
              className={`py-2 text-[11px] font-semibold rounded transition-colors capitalize ${animateSubTab === tab ? 'bg-indigo-500 text-white' : 'text-zinc-500 hover:text-zinc-300 hover:bg-[#1c1e27]'}`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <Sparkles className="w-8 h-8 text-zinc-600 mb-3" />
          <p className="text-xs text-zinc-500 font-medium">Coming soon</p>
          <p className="text-[11px] text-zinc-600 mt-1">Animation {animateSubTab} will be available here.</p>
        </div>

        <button
          onClick={() => setAnimateSubTab('none')}
          className="mx-3 mb-3 py-2.5 text-xs text-zinc-400 hover:text-zinc-200 border border-[#2e303a] rounded hover:bg-[#1c1e27] transition-colors"
        >
          ← Back
        </button>
      </div>
    );
  };

  // Render the configured animation details panel (shown when layer has animation and subTab is 'none')
  const renderAnimationDetails = () => {
    if (!layer?.animation) return null;
    const anim = layer.animation;
    const presetLabel = PRESET_OPTIONS.find(p => p.type === anim.type)?.label || anim.type;
    const presetIcon = PRESET_OPTIONS.find(p => p.type === anim.type)?.icon || '✦';

    return (
      <div className="flex-1 flex flex-col">
        <div className="p-4 space-y-4 text-xs">
          {/* Preset Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#22242d]">
            <div className="flex items-center gap-2 font-bold text-zinc-200">
              <span className="text-lg text-indigo-400">{presetIcon}</span>
              <span>{presetLabel}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setAnimateSubTab('presets')}
                className="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 px-3 py-1.5 rounded border border-indigo-500/30 transition-colors"
              >
                Change
              </button>
              <button
                onClick={handleRemoveAnimation}
                className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded border border-[#2e303a] hover:border-red-500/30 transition-colors"
                title="Remove animation"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Mode Toggle: In / Out */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Mode</span>
              <div className="flex bg-[#1c1e27] rounded border border-[#2e303a] overflow-hidden">
                {(['in', 'out'] as AnimationMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => handleUpdateAnimation({ mode })}
                    className={`px-5 py-1.5 text-[11px] font-bold capitalize transition-all ${
                      anim.mode === mode
                        ? 'bg-indigo-500 text-white shadow-inner'
                        : 'text-zinc-500 hover:text-zinc-300 hover:bg-[#22242d]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Animation Configuration */}
          <section className="space-y-3 pt-3 border-t border-[#22242d]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Animation</span>
              <button className="p-1 text-zinc-500 hover:text-zinc-300">
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Duration */}
            <Field label="Duration">
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0.05"
                  max="3"
                  step="0.01"
                  value={anim.duration}
                  onChange={(e) => handleUpdateAnimation({ duration: Number(e.target.value) })}
                  className="flex-1 accent-indigo-500 h-1.5"
                />
                <span className="text-zinc-300 font-mono text-[11px] bg-[#1c1e27] px-2 py-1 rounded border border-[#2e303a] min-w-[48px] text-center">
                  {anim.duration.toFixed(2)}s
                </span>
              </div>
            </Field>

            {/* Offset */}
            <Field label="Start Offset">
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="5"
                  step="0.01"
                  value={anim.offset}
                  onChange={(e) => handleUpdateAnimation({ offset: Number(e.target.value) })}
                  className="flex-1 accent-indigo-500 h-1.5"
                />
                <span className="text-zinc-300 font-mono text-[11px] bg-[#1c1e27] px-2 py-1 rounded border border-[#2e303a] min-w-[48px] text-center">
                  {anim.offset.toFixed(2)}s
                </span>
              </div>
            </Field>

            {/* Easing */}
            <Field label="Easing">
              <select
                value={anim.easing}
                onChange={(e) => handleUpdateAnimation({ easing: e.target.value as EasingType })}
                className={inputClass}
              >
                {EASING_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </Field>
          </section>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside className="w-[300px] bg-[#121318] border-l border-[#22242d] flex flex-col h-full overflow-y-auto select-none shrink-0 z-20 text-zinc-100">
        {/* Design / Animate tab switcher */}
        <div className="grid grid-cols-2 gap-1 p-2 bg-[#0d0e13] border-b border-[#22242d]">
          {(['design', 'animate'] as EditorMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => { onEditorModeChange(mode); setAnimateSubTab('none'); }}
              className={`py-2 text-xs font-bold rounded transition-colors ${editorMode === mode ? 'bg-[#1c1e27] text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
            >
              {mode === 'design' ? 'Design' : 'Animate'}
            </button>
          ))}
        </div>

        {/* === ANIMATE TAB === */}
        {editorMode === 'animate' ? (
          animateSubTab !== 'none' ? (
            renderAnimateSubTab()
          ) : (
            <div className="flex-1 flex flex-col">
              {!layer ? (
                <div className="p-6 flex flex-1 flex-col items-center justify-center text-center text-zinc-500 text-xs">
                  <Sparkles className="w-8 h-8 mb-2 text-zinc-600" />
                  <p className="font-semibold text-zinc-400">No Element Selected</p>
                  <p className="mt-1">Select a layer to create animations.</p>
                </div>
              ) : (
                <>
                  {/* Element name header — like Jitter.video */}
                  <div className="p-4 pb-0">
                    <div className="flex items-center justify-between pb-3 border-b border-[#22242d]">
                      <div className="flex items-center gap-2 font-bold text-zinc-200 text-xs">
                        {layer.type === 'image' ? <ImageIcon className="w-4 h-4 text-indigo-400" /> : <Zap className="w-4 h-4 text-indigo-400" />}
                        {layer.name}
                      </div>
                      <button className="p-1 text-zinc-500 hover:text-zinc-300">
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {layer.animation ? (
                    /* Layer already has an animation preset → show details panel */
                    renderAnimationDetails()
                  ) : (
                    <div className="flex-1 flex flex-col p-4 pt-4">
                      <button
                        onClick={() => setAnimateSubTab('presets')}
                        className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-bold py-3.5 rounded text-xs transition-colors shadow-lg shadow-indigo-500/20"
                      >
                        <Sparkles className="inline w-4 h-4 mr-2" />
                        New Animation
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )
        ) : (
          /* === DESIGN TAB === */
          !layer ? (
            /* No element selected → show Canvas controls */
            <div className="p-4 space-y-5 text-xs">
              <div className="flex items-center justify-between pb-3 border-b border-[#22242d]">
                <div className="flex items-center gap-2 font-bold text-zinc-200">
                  <Monitor className="w-4 h-4 text-indigo-400" />
                  Canvas
                </div>
                <button className="p-1 text-zinc-500 hover:text-zinc-300">
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              <section className="space-y-3">
                <SectionHeader title="Layout" />
                <Field label="Format">
                  <select
                    value={canvasConfig.preset}
                    onChange={(e) => handlePresetChange(e.target.value as CanvasPreset)}
                    className={inputClass}
                  >
                    <option value="square">1:1 Square (1080×1080)</option>
                    <option value="landscape">16:9 Landscape (1920×1080)</option>
                    <option value="portrait">9:16 Story/Reel (1080×1920)</option>
                    <option value="custom">Custom Resolution...</option>
                  </select>
                </Field>

                <div className="grid grid-cols-2 gap-2">
                  <Field label="Width">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={customWStr}
                      onChange={(e) => handleCustomW(e.target.value)}
                      onBlur={() => {
                        const num = parseInt(customWStr, 10);
                        const fb = isNaN(num) || num < 100 ? 500 : num;
                        setCustomWStr(String(fb));
                        onUpdateCanvasConfig(prev => ({ ...prev, preset: 'custom', width: fb }));
                      }}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Height">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={customHStr}
                      onChange={(e) => handleCustomH(e.target.value)}
                      onBlur={() => {
                        const num = parseInt(customHStr, 10);
                        const fb = isNaN(num) || num < 100 ? 500 : num;
                        setCustomHStr(String(fb));
                        onUpdateCanvasConfig(prev => ({ ...prev, preset: 'custom', height: fb }));
                      }}
                      className={inputClass}
                    />
                  </Field>
                </div>
              </section>

              {/* Canvas Fill (No checkbox) */}
              <section className="space-y-3 pt-4 border-t border-[#22242d]">
                <SectionHeader title="Fill" />
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <input
                      type="color"
                      value={canvasConfig.backgroundColor}
                      onChange={(e) => onUpdateCanvasConfig(prev => ({ ...prev, backgroundColor: e.target.value }))}
                      className="w-8 h-8 rounded border border-[#2e303a] cursor-pointer bg-transparent"
                    />
                  </div>
                  <input
                    type="text"
                    value={canvasConfig.backgroundColor.replace('#', '').toUpperCase()}
                    onChange={(e) => {
                      const hex = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
                      if (hex.length === 6) onUpdateCanvasConfig(prev => ({ ...prev, backgroundColor: `#${hex}` }));
                    }}
                    className={`flex-1 ${inputClass}`}
                  />
                </div>
              </section>

              <section className="space-y-3 pt-4 border-t border-[#22242d]">
                <SectionHeader title="Duration" />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="600"
                    value={canvasConfig.duration}
                    onChange={(e) => {
                      const num = parseInt(e.target.value, 10);
                      if (!isNaN(num) && num >= 1) onUpdateCanvasConfig(prev => ({ ...prev, duration: num }));
                    }}
                    className={`${inputClass} w-20`}
                  />
                  <span className="text-zinc-500 text-[11px]">seconds</span>
                </div>
              </section>
            </div>
          ) : (
            /* Element selected → show element properties */
            <div className="p-4 space-y-4 text-xs">
              {/* Element name header */}
              <div className="flex items-center justify-between pb-3 border-b border-[#22242d]">
                <div className="flex items-center gap-2 font-bold text-zinc-200">
                  {layer.type === 'image' ? <ImageIcon className="w-4 h-4 text-indigo-400" /> : <Zap className="w-4 h-4 text-indigo-400" />}
                  {layer.name}
                </div>
                <button className="p-1 text-zinc-500 hover:text-zinc-300">
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              {/* Adjust Position Text Buttons */}
              <div className="space-y-2 pb-3 border-b border-[#22242d]">
                <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block">Position Alignment</span>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { label: 'Top Left', pos: 'top-left' },
                    { label: 'Top Center', pos: 'top-center' },
                    { label: 'Top Right', pos: 'top-right' },
                    { label: 'Left', pos: 'left' },
                    { label: 'Center', pos: 'center' },
                    { label: 'Right', pos: 'right' },
                    { label: 'Bottom Left', pos: 'bottom-left' },
                    { label: 'Bottom Center', pos: 'bottom-center' },
                    { label: 'Bottom Right', pos: 'bottom-right' },
                  ].map(({ label, pos }) => (
                    <button
                      key={pos}
                      onClick={() => handleAlignPosition(pos as any)}
                      className="py-1.5 px-1 bg-[#1c1e27] hover:bg-indigo-500/20 hover:text-indigo-300 text-zinc-300 border border-[#2e303a] hover:border-indigo-500/50 rounded text-[10px] font-medium transition-all text-center truncate"
                      title={`Align ${label}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Layout section */}
              <section className="space-y-3">
                <SectionHeader title="Layout" />
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Position X">
                    <NumInput value={Math.round(layer.x)} onChange={(val) => onUpdateLayer(layer.id, { x: val })} className={inputClass} />
                  </Field>
                  <Field label="Position Y">
                    <NumInput value={Math.round(layer.y)} onChange={(val) => onUpdateLayer(layer.id, { y: val })} className={inputClass} />
                  </Field>
                  <Field label="Width">
                    <NumInput value={layer.width} onChange={(val) => onUpdateLayer(layer.id, { width: val })} className={inputClass} />
                  </Field>
                  <Field label="Height">
                    <NumInput value={layer.height} onChange={(val) => onUpdateLayer(layer.id, { height: val })} className={inputClass} />
                  </Field>
                </div>
                <Field label="Angle">
                  <NumInput value={Math.round(layer.rotation)} onChange={(val) => onUpdateLayer(layer.id, { rotation: val })} className={inputClass} suffix="°" />
                </Field>
              </section>

              {/* Image: Replace Media */}
              {layer.type === 'image' && (
                <section className="space-y-3 pt-3 border-t border-[#22242d]">
                  <SectionHeader title="Media" />
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleImageReplace}
                      className="flex-1 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 font-semibold py-2.5 rounded border border-indigo-500/30 transition-colors text-xs"
                    >
                      Replace Media
                    </button>
                    <button className="p-2 text-zinc-500 hover:text-zinc-300 hover:bg-[#1c1e27] rounded border border-[#2e303a] transition-colors">
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </section>
              )}

              {/* Text specific controls (Moved between Layout and Opacity) */}
              {layer.type === 'text' && (
                <>
                  <section className="space-y-3 pt-3 border-t border-[#22242d]">
                    <SectionHeader title="Text" />
                    <textarea
                      value={layer.text || ''}
                      onChange={(e) => onUpdateLayer(layer.id, { text: e.target.value })}
                      className={`${inputClass} min-h-[60px] resize-none`}
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 text-[11px]">Font Family</span>
                      <button onClick={onOpenFontModal} className="text-indigo-400 flex items-center gap-1 text-[11px] hover:text-indigo-300">
                        <Upload className="w-3 h-3" /> Upload
                      </button>
                    </div>
                    <select
                      value={layer.fontFamily || 'Inter'}
                      onChange={(e) => onUpdateLayer(layer.id, { fontFamily: e.target.value })}
                      className={inputClass}
                    >
                      {loadedFonts.map((f) => <option key={f.family} value={f.family}>{f.family}</option>)}
                    </select>
                    <div className="flex gap-1">
                      {[
                        { align: 'left' as const, Icon: AlignLeft },
                        { align: 'center' as const, Icon: AlignCenter },
                        { align: 'right' as const, Icon: AlignRight },
                      ].map(({ align, Icon }) => (
                        <button
                          key={align}
                          type="button"
                          onClick={() => onUpdateLayer(layer.id, { textAlign: align })}
                          className={`p-2 rounded transition-colors ${layer.textAlign === align ? 'bg-indigo-500/20 text-indigo-400' : 'text-zinc-500 hover:text-zinc-300 hover:bg-[#1c1e27]'}`}
                        >
                          <Icon className="w-4 h-4" />
                        </button>
                      ))}
                    </div>
                  </section>

                  {/* Text Adjustment Section */}
                  <section className="space-y-3 pt-3 border-t border-[#22242d]">
                    <SectionHeader title="Text Adjustment" />
                    
                    {/* Style Dropdown with Default, Thin, Medium, and Bold options */}
                    <Field label="Style">
                      <select
                        value={layer.fontStyle || 'default'}
                        onChange={(e) => onUpdateLayer(layer.id, { fontStyle: e.target.value })}
                        className={inputClass}
                      >
                        <optgroup label="Default">
                          <option value="default">Default</option>
                          <option value="default-italic">Default Italic</option>
                          <option value="default-underline">Default Underline</option>
                          <option value="default-strikethrough">Default Strikethrough</option>
                        </optgroup>
                        <optgroup label="Thin">
                          <option value="thin">Thin</option>
                          <option value="thin-italic">Thin Italic</option>
                          <option value="thin-underline">Thin Underline</option>
                          <option value="thin-strikethrough">Thin Strikethrough</option>
                        </optgroup>
                        <optgroup label="Medium">
                          <option value="medium">Medium</option>
                          <option value="medium-italic">Medium Italic</option>
                          <option value="medium-underline">Medium Underline</option>
                          <option value="medium-strikethrough">Medium Strikethrough</option>
                        </optgroup>
                        <optgroup label="Bold">
                          <option value="bold">Bold</option>
                          <option value="bold-italic">Bold Italic</option>
                          <option value="bold-underline">Bold Underline</option>
                          <option value="bold-strikethrough">Bold Strikethrough</option>
                        </optgroup>
                      </select>
                    </Field>

                    {/* Text Size */}
                    <Field label="Text Size">
                      <NumInput
                        value={layer.fontSize || 24}
                        onChange={(val) => onUpdateLayer(layer.id, { fontSize: val })}
                        className={inputClass}
                        fallback={24}
                        suffix="px"
                      />
                    </Field>

                    {/* Letter Spacing */}
                    <Field label="Letter Spacing">
                      <NumInput
                        value={layer.letterSpacing || 0}
                        onChange={(val) => onUpdateLayer(layer.id, { letterSpacing: val })}
                        className={inputClass}
                        fallback={0}
                        suffix="px"
                      />
                    </Field>

                    {/* Case Buttons: aa, AA, Aa */}
                    <Field label="Case">
                      <div className="flex gap-1">
                        {[
                          { value: 'none' as const, label: 'aa', title: 'Default' },
                          { value: 'uppercase' as const, label: 'AA', title: 'UPPERCASE' },
                          { value: 'capitalize' as const, label: 'Aa', title: 'Capitalize Each Word' },
                        ].map(({ value, label, title }) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => onUpdateLayer(layer.id, { textTransform: value })}
                            title={title}
                            className={`flex-1 py-1.5 px-2 rounded text-xs font-semibold border transition-all ${
                              (layer.textTransform || 'none') === value
                                ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/50 font-bold'
                                : 'bg-[#1c1e27] text-zinc-400 border-[#2e303a] hover:text-zinc-200 hover:border-zinc-500'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </Field>
                  </section>

                  {/* Fill for text */}
                  <section className="space-y-3 pt-3 border-t border-[#22242d]">
                    <SectionHeader title="Fill" />
                    <div className="flex items-center gap-3">
                      <input
                        type="color" value={layer.fillColor}
                        onChange={(e) => onUpdateLayer(layer.id, { fillColor: e.target.value })}
                        className="w-8 h-8 rounded border border-[#2e303a] cursor-pointer bg-transparent"
                      />
                      <input
                        type="text"
                        value={layer.fillColor.replace('#', '').toUpperCase()}
                        onChange={(e) => {
                          const hex = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
                          if (hex.length >= 3) onUpdateLayer(layer.id, { fillColor: `#${hex}` });
                        }}
                        className={`flex-1 ${inputClass}`}
                      />
                    </div>
                  </section>
                </>
              )}

              {/* Opacity */}
              <section className="space-y-3 pt-3 border-t border-[#22242d]">
                <div className="flex items-center justify-between">
                  <SectionHeader title="Opacity" />
                  <span className="text-[11px] text-zinc-400 font-medium">{Math.round(layer.opacity * 100)}%</span>
                </div>
                <input
                  type="range" min="0" max="1" step="0.01"
                  value={layer.opacity}
                  onChange={(e) => onUpdateLayer(layer.id, { opacity: Number(e.target.value) })}
                  className="w-full accent-indigo-500 h-1.5"
                />
              </section>

              {/* Corner (for shapes) */}
              {layer.type === 'shape' && (
                <section className="space-y-3 pt-3 border-t border-[#22242d]">
                  <SectionHeader title="Corner" />
                  <NumInput
                    value={layer.borderRadius || 0}
                    onChange={(val) => onUpdateLayer(layer.id, { borderRadius: val })}
                    className={inputClass}
                  />
                </section>
              )}

              {/* Corner (for images) */}
              {layer.type === 'image' && (
                <section className="space-y-3 pt-3 border-t border-[#22242d]">
                  <SectionHeader title="Corner" />
                  <NumInput
                    value={layer.borderRadius || 0}
                    onChange={(val) => onUpdateLayer(layer.id, { borderRadius: val })}
                    className={inputClass}
                  />
                </section>
              )}

              {/* Fill for shapes (No checkbox) */}
              {layer.type === 'shape' && (
                <section className="space-y-3 pt-3 border-t border-[#22242d]">
                  <SectionHeader title="Fill" />
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <input
                        type="color" value={layer.fillColor}
                        onChange={(e) => onUpdateLayer(layer.id, { fillColor: e.target.value })}
                        className="w-8 h-8 rounded border border-[#2e303a] cursor-pointer bg-transparent"
                      />
                    </div>
                    <input
                      type="text"
                      value={layer.fillColor.replace('#', '').toUpperCase()}
                      onChange={(e) => {
                        const hex = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
                        if (hex.length >= 3) onUpdateLayer(layer.id, { fillColor: `#${hex}` });
                      }}
                      className={`flex-1 ${inputClass}`}
                    />
                  </div>
                </section>
              )}

              {/* Crop Image Section (REPLACES Stroke for Image Element) */}
              {layer.type === 'image' ? (
                <section className="space-y-3 pt-3 border-t border-[#22242d]">
                  <SectionHeader
                    title="Crop Image"
                    checkbox
                    checked={(layer.cropShape && layer.cropShape !== 'none') || (!!layer.strokeWidth && layer.strokeWidth > 0)}
                    onToggle={() => {
                      const isCurrentlyActive = (layer.cropShape && layer.cropShape !== 'none') || (!!layer.strokeWidth && layer.strokeWidth > 0);
                      if (isCurrentlyActive) {
                        onUpdateLayer(layer.id, { cropShape: 'none', strokeWidth: 0 });
                      } else {
                        setPendingShape('square');
                        setIsCropModalOpen(true);
                      }
                    }}
                  />
                  {((layer.cropShape && layer.cropShape !== 'none') || (!!layer.strokeWidth && layer.strokeWidth > 0)) && (
                    <div className="space-y-3 pt-1">
                      <Field label="Crop Shape">
                        <div className="grid grid-cols-3 gap-1.5 pt-1">
                          {[
                            { id: 'none', label: 'None' },
                            { id: 'square', label: 'Square' },
                            { id: 'rectangle', label: 'Rectangle' },
                            { id: 'circle', label: 'Circle' },
                            { id: 'star', label: 'Star' },
                            { id: 'hexagon', label: 'Hexagon' },
                            { id: 'pentagon', label: 'Pentagon' },
                            { id: 'diamond', label: 'Diamond' },
                            { id: 'heart', label: 'Heart' },
                          ].map(({ id, label }) => {
                            const active = (layer.cropShape || 'none') === id;
                            return (
                              <button
                                key={id}
                                onClick={() => {
                                  if (id === 'none') {
                                    onUpdateLayer(layer.id, { cropShape: 'none' });
                                  } else {
                                    setPendingShape(id as CropShapeType);
                                    setIsCropModalOpen(true);
                                  }
                                }}
                                className={`py-1.5 text-[11px] font-medium rounded border transition-colors ${
                                  active
                                    ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/50 font-semibold'
                                    : 'bg-[#1c1e27] text-zinc-400 border-[#2e303a] hover:text-zinc-200 hover:border-zinc-500'
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </Field>

                      {layer.cropShape && layer.cropShape !== 'none' && (
                        <button
                          onClick={() => {
                            setPendingShape(layer.cropShape || 'square');
                            setIsCropModalOpen(true);
                          }}
                          className="w-full py-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 font-semibold text-xs rounded border border-indigo-500/30 transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Crop className="w-3.5 h-3.5" />
                          Adjust / Crop Image
                        </button>
                      )}

                      {/* Custom Stroke inside Crop Image section */}
                      <div className="space-y-2 pt-2 border-t border-[#22242d]">
                        <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block">Custom Stroke</span>
                        <div className="grid grid-cols-2 gap-2">
                          <Field label="Stroke Color">
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={layer.strokeColor || '#ffffff'}
                                onChange={(e) => onUpdateLayer(layer.id, { strokeColor: e.target.value })}
                                className="w-8 h-8 rounded border border-[#2e303a] cursor-pointer bg-transparent shrink-0"
                              />
                              <input
                                type="text"
                                value={(layer.strokeColor || '#ffffff').replace('#', '').toUpperCase()}
                                onChange={(e) => {
                                  const hex = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
                                  if (hex.length >= 3) onUpdateLayer(layer.id, { strokeColor: `#${hex}` });
                                }}
                                className={`flex-1 ${inputClass}`}
                              />
                            </div>
                          </Field>
                          <Field label="Stroke Size">
                            <NumInput
                              value={layer.strokeWidth || 0}
                              onChange={(val) => onUpdateLayer(layer.id, { strokeWidth: val })}
                              className={inputClass}
                              fallback={0}
                            />
                          </Field>
                        </div>

                        <Field label="Line Style">
                          <select
                            value={layer.strokeStyle || 'solid'}
                            onChange={(e) => onUpdateLayer(layer.id, { strokeStyle: e.target.value as StrokeLineType })}
                            className={inputClass}
                          >
                            <option value="solid">Default Stroke (Solid)</option>
                            <option value="dotted">Dotted Line</option>
                            <option value="dashed">Dashed Line</option>
                          </select>
                        </Field>
                      </div>
                    </div>
                  )}
                </section>
              ) : (
                /* Standard Stroke section for non-image elements */
                <section className="space-y-3 pt-3 border-t border-[#22242d]">
                  <SectionHeader
                    title="Stroke"
                    checkbox
                    checked={!!layer.strokeWidth && layer.strokeWidth > 0}
                    onToggle={() => {
                      if (layer.strokeWidth && layer.strokeWidth > 0) {
                        onUpdateLayer(layer.id, { strokeWidth: 0 });
                      } else {
                        onUpdateLayer(layer.id, { strokeWidth: 2, strokeColor: '#ffffff', strokeStyle: 'solid' });
                      }
                    }}
                  />
                  {!!layer.strokeWidth && layer.strokeWidth > 0 && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <Field label="Color">
                          <div className="flex items-center gap-2">
                            <input
                              type="color" value={layer.strokeColor || '#ffffff'}
                              onChange={(e) => onUpdateLayer(layer.id, { strokeColor: e.target.value })}
                              className="w-8 h-8 rounded border border-[#2e303a] cursor-pointer bg-transparent shrink-0"
                            />
                            <input
                              type="text"
                              value={(layer.strokeColor || '#ffffff').replace('#', '').toUpperCase()}
                              onChange={(e) => {
                                const hex = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
                                if (hex.length >= 3) onUpdateLayer(layer.id, { strokeColor: `#${hex}` });
                              }}
                              className={`flex-1 ${inputClass}`}
                            />
                          </div>
                        </Field>
                        <Field label="Size">
                          <NumInput value={layer.strokeWidth} onChange={(val) => onUpdateLayer(layer.id, { strokeWidth: val })} className={inputClass} fallback={1} />
                        </Field>
                      </div>
                      <Field label="Line Style">
                        <select
                          value={layer.strokeStyle || 'solid'}
                          onChange={(e) => onUpdateLayer(layer.id, { strokeStyle: e.target.value as StrokeLineType })}
                          className={inputClass}
                        >
                          <option value="solid">Default Stroke (Solid)</option>
                          <option value="dotted">Dotted Line</option>
                          <option value="dashed">Dashed Line</option>
                        </select>
                      </Field>
                    </div>
                  )}
                </section>
              )}

              {/* Shadow Section */}
              <section className="space-y-3 pt-3 border-t border-[#22242d]">
                <SectionHeader
                  title="Shadow"
                  checkbox
                  checked={!!layer.shadowEnabled}
                  onToggle={() => {
                    if (layer.shadowEnabled) {
                      onUpdateLayer(layer.id, { shadowEnabled: false });
                    } else {
                      onUpdateLayer(layer.id, {
                        shadowEnabled: true,
                        shadowType: layer.shadowType || 'out',
                        shadowColor: layer.shadowColor || '#000000',
                        shadowOffsetX: layer.shadowOffsetX ?? 0,
                        shadowOffsetY: layer.shadowOffsetY ?? 4,
                        shadowBlur: layer.shadowBlur ?? 8,
                        shadowOpacity: layer.shadowOpacity ?? 0.5,
                      });
                    }
                  }}
                />

                {layer.shadowEnabled && (
                  <div className="space-y-3 pt-1">
                    {/* Shadow Feature: Dropdown for Shadow Out vs Shadow In */}
                    <Field label="Shadow Feature">
                      <select
                        value={layer.shadowType || 'out'}
                        onChange={(e) => onUpdateLayer(layer.id, { shadowType: e.target.value as ShadowType })}
                        className={inputClass}
                      >
                        <option value="out">Shadow Out (Drop Shadow)</option>
                        <option value="in">Shadow In (Inner Shadow)</option>
                      </select>
                    </Field>

                    {/* Color and Opacity */}
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="Shadow Color">
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={layer.shadowColor || '#000000'}
                            onChange={(e) => onUpdateLayer(layer.id, { shadowColor: e.target.value })}
                            className="w-8 h-8 rounded border border-[#2e303a] cursor-pointer bg-transparent shrink-0"
                          />
                          <input
                            type="text"
                            value={(layer.shadowColor || '#000000').replace('#', '').toUpperCase()}
                            onChange={(e) => {
                              const hex = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
                              if (hex.length >= 3) onUpdateLayer(layer.id, { shadowColor: `#${hex}` });
                            }}
                            className={`flex-1 ${inputClass}`}
                          />
                        </div>
                      </Field>
                      <Field label="Opacity">
                        <NumInput
                          value={Math.round((layer.shadowOpacity ?? 0.5) * 100)}
                          onChange={(val) => onUpdateLayer(layer.id, { shadowOpacity: Math.min(1, Math.max(0, val / 100)) })}
                          className={inputClass}
                          suffix="%"
                          fallback={50}
                        />
                      </Field>
                    </div>

                    {/* Position Offset X and Offset Y */}
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="Offset X">
                        <NumInput
                          value={layer.shadowOffsetX ?? 0}
                          onChange={(val) => onUpdateLayer(layer.id, { shadowOffsetX: val })}
                          className={inputClass}
                          fallback={0}
                        />
                      </Field>
                      <Field label="Offset Y">
                        <NumInput
                          value={layer.shadowOffsetY ?? 4}
                          onChange={(val) => onUpdateLayer(layer.id, { shadowOffsetY: val })}
                          className={inputClass}
                          fallback={4}
                        />
                      </Field>
                    </div>

                    {/* Shadow Blur */}
                    <Field label="Blur">
                      <NumInput
                        value={layer.shadowBlur ?? 8}
                        onChange={(val) => onUpdateLayer(layer.id, { shadowBlur: val })}
                        className={inputClass}
                        fallback={8}
                      />
                    </Field>
                  </div>
                )}
              </section>

              {/* Layer blur (placeholder) */}
              <section className="pt-3 border-t border-[#22242d]">
                <SectionHeader title="Layer blur" checkbox checked={false} />
              </section>

              {/* Background blur (placeholder) */}
              <section className="pt-3 border-t border-[#22242d]">
                <SectionHeader title="Background blur" checkbox checked={false} />
              </section>
            </div>
          )
        )}
      </aside>

      {/* Crop Image Modal */}
      {layer && layer.type === 'image' && (
        <CropImageModal
          isOpen={isCropModalOpen}
          imageUrl={layer.src || ''}
          initialShape={pendingShape || layer.cropShape || 'square'}
          initialZoom={layer.cropZoom || 1}
          initialOffsetX={layer.cropOffsetX || 0}
          initialOffsetY={layer.cropOffsetY || 0}
          onAccept={(shape, zoom, offsetX, offsetY) => {
            onUpdateLayer(layer.id, {
              cropShape: shape,
              cropZoom: zoom,
              cropOffsetX: offsetX,
              cropOffsetY: offsetY,
              strokeWidth: layer.strokeWidth || 2,
              strokeColor: layer.strokeColor || '#ffffff',
            });
            setPendingShape(null);
            setIsCropModalOpen(false);
          }}
          onCancel={() => {
            setPendingShape(null);
            setIsCropModalOpen(false);
          }}
        />
      )}
    </>
  );
};
