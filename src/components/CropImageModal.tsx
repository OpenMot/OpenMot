import React, { useState, useRef, useEffect } from 'react';
import { X, Check, ZoomIn, RotateCcw, Move } from 'lucide-react';
import type { CropShapeType } from '../types/motion';

interface CropImageModalProps {
  isOpen: boolean;
  imageUrl: string;
  initialShape: CropShapeType;
  initialZoom?: number;
  initialOffsetX?: number;
  initialOffsetY?: number;
  onAccept: (shape: CropShapeType, zoom: number, offsetX: number, offsetY: number) => void;
  onCancel: () => void;
}

const CROP_SHAPES: { id: CropShapeType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'square', label: 'Square' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'circle', label: 'Circle' },
  { id: 'star', label: 'Star' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'pentagon', label: 'Pentagon' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'heart', label: 'Heart' },
];

export const CropImageModal: React.FC<CropImageModalProps> = ({
  isOpen,
  imageUrl,
  initialShape,
  initialZoom = 1,
  initialOffsetX = 0,
  initialOffsetY = 0,
  onAccept,
  onCancel,
}) => {
  const [selectedShape, setSelectedShape] = useState<CropShapeType>(initialShape);
  const [zoom, setZoom] = useState<number>(initialZoom);
  const [offsetX, setOffsetX] = useState<number>(initialOffsetX);
  const [offsetY, setOffsetY] = useState<number>(initialOffsetY);
  const [aspectRatio, setAspectRatio] = useState<number>(1);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; startOffX: number; startOffY: number }>({
    x: 0,
    y: 0,
    startOffX: 0,
    startOffY: 0,
  });

  useEffect(() => {
    if (isOpen) {
      setSelectedShape(initialShape === 'none' ? 'square' : initialShape);
      setZoom(initialZoom || 1);
      setOffsetX(initialOffsetX || 0);
      setOffsetY(initialOffsetY || 0);
    }
  }, [isOpen, initialShape, initialZoom, initialOffsetX, initialOffsetY]);

  useEffect(() => {
    if (imageUrl) {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth && img.naturalHeight) {
          setAspectRatio(img.naturalWidth / img.naturalHeight);
        }
      };
      img.src = imageUrl;
    }
  }, [imageUrl]);

  if (!isOpen) return null;

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startOffX: offsetX,
      startOffY: offsetY,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffsetX(dragStartRef.current.startOffX + dx);
    setOffsetY(dragStartRef.current.startOffY + dy);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const renderClipPath = (shape: CropShapeType) => {
    switch (shape) {
      case 'circle':
        return 'circle(50% at 50% 50%)';
      case 'square':
        return 'inset(0%)';
      case 'rectangle':
        return 'inset(10% 0%)';
      case 'star':
        return 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)';
      case 'hexagon':
        return 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';
      case 'pentagon':
        return 'polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)';
      case 'diamond':
        return 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)';
      case 'heart':
        return 'path("M 100,30 C 50,-20 0,40 100,110 C 200,40 150,-20 100,30 Z")';
      default:
        return 'none';
    }
  };

  // Calculate cover image dimensions inside 200x200 crop frame to avoid stretching
  const frameDim = 200;
  let imgStyleWidth = frameDim;
  let imgStyleHeight = frameDim;

  if (aspectRatio >= 1) {
    // Landscape image: height is frameDim, width expands by aspectRatio
    imgStyleHeight = frameDim;
    imgStyleWidth = frameDim * aspectRatio;
  } else {
    // Portrait image: width is frameDim, height expands by 1/aspectRatio
    imgStyleWidth = frameDim;
    imgStyleHeight = frameDim / aspectRatio;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 select-none">
      <div className="bg-[#181a20] border border-[#2e303a] rounded-xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden text-zinc-100 animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#22242d]">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-sm text-white">Adjust & Crop Image</h2>
            <span className="px-2 py-0.5 text-[10px] uppercase font-semibold bg-indigo-500/20 text-indigo-400 rounded-full">
              {selectedShape}
            </span>
          </div>
          <button
            onClick={onCancel}
            className="p-1 text-zinc-400 hover:text-white rounded hover:bg-[#2e303a] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Shape Switcher Bar */}
        <div className="px-4 py-3 bg-[#121318] border-b border-[#22242d] overflow-x-auto scrollbar-none flex items-center gap-1.5">
          {CROP_SHAPES.map((shape) => (
            <button
              key={shape.id}
              onClick={() => setSelectedShape(shape.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-all ${
                selectedShape === shape.id
                  ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/20 font-semibold'
                  : 'bg-[#1c1e27] text-zinc-400 hover:text-zinc-200 hover:bg-[#282a36]'
              }`}
            >
              {shape.label}
            </button>
          ))}
        </div>

        {/* Canvas / Crop Viewport */}
        <div
          className="relative w-full h-[280px] bg-[#0b0c0e] flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing border-b border-[#22242d]"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* Dimmed background reference image */}
          <div className="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
            <img
              src={imageUrl}
              alt="Crop Background"
              className="max-w-none transition-transform duration-75"
              style={{
                width: `${imgStyleWidth}px`,
                height: `${imgStyleHeight}px`,
                transform: `translate(${offsetX}px, ${offsetY}px) scale(${zoom})`,
              }}
            />
          </div>

          {/* Mask Frame Container (200x200) */}
          <div
            className="relative w-[200px] h-[200px] shadow-2xl border-2 border-indigo-500/80 bg-zinc-900/50 rounded flex items-center justify-center overflow-hidden"
            style={{
              clipPath: renderClipPath(selectedShape),
            }}
          >
            <img
              src={imageUrl}
              alt="Crop Target"
              className="max-w-none pointer-events-none transition-transform duration-75 shrink-0"
              style={{
                width: `${imgStyleWidth}px`,
                height: `${imgStyleHeight}px`,
                transform: `translate(${offsetX}px, ${offsetY}px) scale(${zoom})`,
              }}
            />
          </div>

          {/* Drag instruction overlay hint */}
          <div className="absolute bottom-3 left-3 bg-black/60 px-2.5 py-1 rounded text-[11px] text-zinc-400 flex items-center gap-1.5 pointer-events-none backdrop-blur-sm">
            <Move className="w-3 h-3 text-indigo-400" />
            <span>Drag image to adjust position</span>
          </div>
        </div>

        {/* Controls */}
        <div className="p-5 space-y-4 bg-[#14151b]">
          {/* Zoom Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-400 flex items-center gap-1">
                <ZoomIn className="w-3.5 h-3.5 text-indigo-400" /> Zoom
              </span>
              <span className="text-zinc-300 font-mono text-[11px]">{Math.round(zoom * 100)}%</span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="flex-1 accent-indigo-500 h-1.5 bg-[#22242d] rounded-lg cursor-pointer"
              />
              <button
                onClick={() => {
                  setZoom(1);
                  setOffsetX(0);
                  setOffsetY(0);
                }}
                className="p-1.5 text-zinc-400 hover:text-white bg-[#1c1e27] hover:bg-[#282a36] rounded border border-[#2e303a] transition-colors"
                title="Reset Crop"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#22242d]">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-[#1c1e27] border border-[#2e303a] rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => onAccept(selectedShape, zoom, offsetX, offsetY)}
              className="px-5 py-2 text-xs font-semibold bg-indigo-500 hover:bg-indigo-600 text-white rounded-lg shadow-lg shadow-indigo-500/25 flex items-center gap-1.5 transition-all"
            >
              <Check className="w-4 h-4" />
              Accept Crop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
