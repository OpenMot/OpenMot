import React, { useEffect, useRef, useState, useCallback, useImperativeHandle, forwardRef } from 'react';
import { Application, Container, Graphics, Text, TextStyle, Sprite, Texture, Assets, BlurFilter } from 'pixi.js';
import type { Layer, CanvasConfig } from '../types/motion';
import { evaluateLayerAtTime } from '../utils/animationEngine';
import type { EditorMode } from './RightPanel';

interface ViewportCanvasProps {
  canvasConfig: CanvasConfig;
  layers: Layer[];
  selectedLayerId: string | null;
  currentTime: number;
  zoom: number;
  setZoom: (z: number | ((prev: number) => number)) => void;
  onSelectLayer: (id: string | null) => void;
  onUpdateLayer: (id: string, updates: Partial<Layer>) => void;
  editorMode?: EditorMode;
}

export interface ViewportCanvasRef {
  renderFrameAtTime: (time: number) => Promise<HTMLCanvasElement>;
  resetZoomPan: () => void;
}

// Memoized hex color parser to prevent string regex overhead during 60 FPS loop
const colorCache = new Map<string, number>();
function hexToNumber(hex: string): number {
  if (!hex) return 0xffffff;
  let cached = colorCache.get(hex);
  if (cached !== undefined) return cached;
  cached = parseInt(hex.replace('#', ''), 16);
  colorCache.set(hex, cached);
  return cached;
}

// Handle positions for resize
type HandlePosition = 'tl' | 'tr' | 'bl' | 'br' | 'tm' | 'bm' | 'ml' | 'mr';

function getShapePoints(shapeType: string | undefined, w: number, h: number, borderRadius: number = 0): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  const rx = w / 2;
  const ry = h / 2;

  switch (shapeType) {
    case 'circle': {
      const count = 64;
      for (let i = 0; i <= count; i++) {
        const angle = (2 * Math.PI * i) / count;
        pts.push({ x: Math.cos(angle) * rx, y: Math.sin(angle) * ry });
      }
      break;
    }
    case 'star': {
      const numPoints = 5;
      const innerRx = rx * 0.4;
      const innerRy = ry * 0.4;
      for (let i = 0; i <= numPoints * 2; i++) {
        const angle = (Math.PI / numPoints) * i - Math.PI / 2;
        const currentRx = i % 2 === 0 ? rx : innerRx;
        const currentRy = i % 2 === 0 ? ry : innerRy;
        pts.push({ x: Math.cos(angle) * currentRx, y: Math.sin(angle) * currentRy });
      }
      break;
    }
    case 'hexagon': {
      for (let i = 0; i <= 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 2;
        pts.push({ x: Math.cos(angle) * rx, y: Math.sin(angle) * ry });
      }
      break;
    }
    case 'pentagon': {
      for (let i = 0; i <= 5; i++) {
        const angle = ((2 * Math.PI) / 5) * i - Math.PI / 2;
        pts.push({ x: Math.cos(angle) * rx, y: Math.sin(angle) * ry });
      }
      break;
    }
    case 'diamond': {
      pts.push({ x: 0, y: -ry }, { x: rx, y: 0 }, { x: 0, y: ry }, { x: -rx, y: 0 }, { x: 0, y: -ry });
      break;
    }
    case 'triangle': {
      pts.push({ x: 0, y: -ry }, { x: rx, y: ry }, { x: -rx, y: ry }, { x: 0, y: -ry });
      break;
    }
    case 'heart': {
      const count = 64;
      for (let i = 0; i <= count; i++) {
        const t = (2 * Math.PI * i) / count;
        const x = 16 * Math.pow(Math.sin(t), 3);
        const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        pts.push({ x: (x / 16) * rx, y: (y / 17) * ry });
      }
      break;
    }
    default: {
      if (!borderRadius || borderRadius <= 0) {
        pts.push({ x: -rx, y: -ry }, { x: rx, y: -ry }, { x: rx, y: ry }, { x: -rx, y: ry }, { x: -rx, y: -ry });
      } else {
        const r = Math.min(borderRadius, rx, ry);
        const segs = 8;
        for (let i = 0; i <= segs; i++) {
          const a = -Math.PI / 2 + (Math.PI / 2) * (i / segs);
          pts.push({ x: rx - r + r * Math.cos(a), y: -ry + r + r * Math.sin(a) });
        }
        for (let i = 0; i <= segs; i++) {
          const a = (Math.PI / 2) * (i / segs);
          pts.push({ x: rx - r + r * Math.cos(a), y: ry - r + r * Math.sin(a) });
        }
        for (let i = 0; i <= segs; i++) {
          const a = Math.PI / 2 + (Math.PI / 2) * (i / segs);
          pts.push({ x: -rx + r + r * Math.cos(a), y: ry - r + r * Math.sin(a) });
        }
        for (let i = 0; i <= segs; i++) {
          const a = Math.PI + (Math.PI / 2) * (i / segs);
          pts.push({ x: -rx + r + r * Math.cos(a), y: -ry + r + r * Math.sin(a) });
        }
      }
      break;
    }
  }
  return pts;
}

function drawStrokeForShape(
  graphics: any,
  shapeType: string | undefined,
  w: number,
  h: number,
  strokeColor: number,
  strokeWidth: number,
  strokeStyle: 'solid' | 'dotted' | 'dashed' = 'solid',
  borderRadius: number = 0
) {
  graphics.clear();
  if (!strokeWidth || strokeWidth <= 0) return;

  const pts = getShapePoints(shapeType, w, h, borderRadius);

  if (strokeStyle === 'solid' || !strokeStyle) {
    if (shapeType === 'circle') {
      graphics.ellipse(0, 0, w / 2, h / 2);
    } else if (shapeType === 'square' || shapeType === 'rect' || shapeType === 'rectangle' || !shapeType) {
      const maxR = Math.min(w, h) / 2;
      const r = Math.min(borderRadius || 0, maxR);
      graphics.roundRect(-w / 2, -h / 2, w, h, r);
    } else {
      const flatPts = pts.flatMap(p => [p.x, p.y]);
      graphics.poly(flatPts);
    }
    graphics.stroke({ color: strokeColor, width: strokeWidth, alpha: 1 });
  } else if (strokeStyle === 'dotted') {
    const dotRadius = Math.max(1, strokeWidth / 2);
    const spacing = strokeWidth * 2.5;

    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) continue;

      let d = 0;
      while (d < dist) {
        const ratio = d / dist;
        const x = p1.x + dx * ratio;
        const y = p1.y + dy * ratio;
        graphics.ellipse(x, y, dotRadius, dotRadius);
        graphics.fill({ color: strokeColor });
        d += spacing;
      }
    }
  } else if (strokeStyle === 'dashed') {
    const dashLen = strokeWidth * 3;
    const gapLen = strokeWidth * 2;
    let isDash = true;
    let remaining = isDash ? dashLen : gapLen;

    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const segLen = Math.hypot(dx, dy);
      if (segLen === 0) continue;

      let segPos = 0;
      while (segPos < segLen) {
        const step = Math.min(remaining, segLen - segPos);
        const r1 = segPos / segLen;
        const r2 = (segPos + step) / segLen;
        const x1 = p1.x + dx * r1;
        const y1 = p1.y + dy * r1;
        const x2 = p1.x + dx * r2;
        const y2 = p1.y + dy * r2;

        if (isDash) {
          graphics.moveTo(x1, y1);
          graphics.lineTo(x2, y2);
          graphics.stroke({ color: strokeColor, width: strokeWidth, alpha: 1 });
        }

        segPos += step;
        remaining -= step;
        if (remaining <= 0) {
          isDash = !isDash;
          remaining = isDash ? dashLen : gapLen;
        }
      }
    }
  }
}

// Draw all shape types into a Graphics node — shapes are drawn centered at (0,0)
function drawShapeIntoGraphics(
  node: any,
  shapeType: string | undefined,
  w: number,
  h: number,
  fillColor: number,
  borderRadius?: number,
  cx: number = 0,
  cy: number = 0,
  skipClear: boolean = false
) {
  if (!skipClear) node.clear();

  switch (shapeType) {
    case 'circle':
      node.ellipse(cx, cy, w / 2, h / 2);
      break;

    case 'star': {
      const pts: number[] = [];
      const numPoints = 5;
      const rx = w / 2;
      const ry = h / 2;
      const innerRx = rx * 0.4;
      const innerRy = ry * 0.4;
      for (let i = 0; i < numPoints * 2; i++) {
        const angle = (Math.PI / numPoints) * i - Math.PI / 2;
        const currentRx = i % 2 === 0 ? rx : innerRx;
        const currentRy = i % 2 === 0 ? ry : innerRy;
        pts.push(cx + Math.cos(angle) * currentRx, cy + Math.sin(angle) * currentRy);
      }
      node.poly(pts);
      break;
    }

    case 'triangle':
      node.poly([cx - w / 2, cy + h / 2, cx, cy - h / 2, cx + w / 2, cy + h / 2]);
      break;

    case 'hexagon': {
      const pts: number[] = [];
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 2;
        pts.push(cx + Math.cos(angle) * (w / 2), cy + Math.sin(angle) * (h / 2));
      }
      node.poly(pts);
      break;
    }

    case 'pentagon': {
      const pts: number[] = [];
      for (let i = 0; i < 5; i++) {
        const angle = ((2 * Math.PI) / 5) * i - Math.PI / 2;
        pts.push(cx + Math.cos(angle) * (w / 2), cy + Math.sin(angle) * (h / 2));
      }
      node.poly(pts);
      break;
    }

    case 'diamond':
      node.poly([cx, cy - h / 2, cx + w / 2, cy, cx, cy + h / 2, cx - w / 2, cy]);
      break;

    case 'heart': {
      const sx = w / 200;
      const sy = h / 200;
      node.moveTo(cx, cy - 30 * sy);
      node.bezierCurveTo(cx - 50 * sx, cy - 80 * sy, cx - 100 * sx, cy - 20 * sy, cx, cy + 50 * sy);
      node.moveTo(cx, cy - 30 * sy);
      node.bezierCurveTo(cx + 50 * sx, cy - 80 * sy, cx + 100 * sx, cy - 20 * sy, cx, cy + 50 * sy);
      break;
    }

    case 'ring': {
      const outerRx = w / 2;
      const outerRy = h / 2;
      const innerRx = outerRx * 0.6;
      const innerRy = outerRy * 0.6;
      node.ellipse(cx, cy, outerRx, outerRy);
      node.fill({ color: fillColor });
      node.ellipse(cx, cy, innerRx, innerRy);
      node.cut();
      return; // skip the fill below since ring uses cut
    }

    case 'arrow': {
      const bodyW = w * 0.5;
      const bodyH = h * 0.35;
      const headW = w / 2;
      const headH = h / 2;
      node.poly([
        cx - headW, cy - bodyH / 2,
        cx + bodyW * 0.3, cy - bodyH / 2,
        cx + bodyW * 0.3, cy - headH,
        cx + headW, cy,
        cx + bodyW * 0.3, cy + headH,
        cx + bodyW * 0.3, cy + bodyH / 2,
        cx - headW, cy + bodyH / 2,
      ]);
      break;
    }

    case 'square':
    case 'rectangle':
    case 'rect':
    default: {
      const maxRadius = Math.min(w, h) / 2;
      const radius = Math.min(borderRadius || 0, maxRadius);
      node.roundRect(cx - w / 2, cy - h / 2, w, h, radius);
      break;
    }
  }

  node.fill({ color: fillColor });
}

function drawShadowForLayer(
  shadowNode: any,
  innerShadowMask: any,
  layerContainer: any,
  node: any,
  layer: Layer,
  w: number,
  h: number,
  maskW: number,
  maskH: number
) {
  if (!shadowNode) return;
  shadowNode.clear();
  if (innerShadowMask) innerShadowMask.clear();
  shadowNode.filters = [];

  if (!layer.shadowEnabled) return;

  const colorNum = hexToNumber(layer.shadowColor || '#000000');
  const opacity = layer.shadowOpacity ?? 0.5;
  const offX = layer.shadowOffsetX ?? 0;
  const offY = layer.shadowOffsetY ?? 4;
  const blur = layer.shadowBlur ?? 8;
  const type = layer.shadowType || 'out';

  const shape = layer.type === 'shape'
    ? layer.shapeType
    : (layer.cropShape && layer.cropShape !== 'none' ? layer.cropShape : 'rect');

  // Compute padding that accounts for both blur spread and offset distance
  const absOffX = Math.abs(offX);
  const absOffY = Math.abs(offY);
  const maxOffset = Math.max(absOffX, absOffY);
  const filterPadding = Math.max(40, blur * 3 + maxOffset + 20);

  if (type === 'out') {
    // === SHADOW OUT (Drop Shadow) ===
    // Draw shadow shape at origin, then position the entire node via x/y offset
    shadowNode.x = offX;
    shadowNode.y = offY;
    shadowNode.alpha = opacity;
    shadowNode.mask = null;

    drawShapeIntoGraphics(shadowNode, shape, maskW, maskH, colorNum, layer.borderRadius);

    if (blur > 0) {
      try {
        const filter = new BlurFilter({ strength: blur });
        filter.padding = filterPadding;
        shadowNode.filters = [filter];
      } catch (e) {
        // ignore
      }
    }

    if (layerContainer.children.includes(shadowNode)) {
      layerContainer.setChildIndex(shadowNode, 0);
    }
  } else {
    // === SHADOW IN (Inner Shadow) ===
    shadowNode.x = 0;
    shadowNode.y = 0;
    shadowNode.alpha = opacity;

    if (innerShadowMask) {
      drawShapeIntoGraphics(innerShadowMask, shape, maskW, maskH, 0xffffff, layer.borderRadius);
      shadowNode.mask = innerShadowMask;
    }

    const pad = Math.max(80, blur * 4 + maxOffset + 40);
    shadowNode.rect(-maskW / 2 - pad, -maskH / 2 - pad, maskW + pad * 2, maskH + pad * 2);
    shadowNode.fill({ color: colorNum });

    // Inner cutout shape at (offX, offY)
    drawShapeIntoGraphics(shadowNode, shape, maskW, maskH, colorNum, layer.borderRadius, offX, offY, true);
    shadowNode.cut();

    if (blur > 0) {
      try {
        const filter = new BlurFilter({ strength: blur });
        filter.padding = filterPadding;
        shadowNode.filters = [filter];
      } catch (e) {
        // ignore
      }
    }

    if (layerContainer.children.includes(shadowNode)) {
      layerContainer.setChildIndex(shadowNode, layerContainer.children.length - 1);
    }
  }
}

export const ViewportCanvas = forwardRef<ViewportCanvasRef, ViewportCanvasProps>(({
  canvasConfig,
  layers,
  selectedLayerId,
  currentTime,
  zoom,
  setZoom,
  onSelectLayer,
  onUpdateLayer,
  editorMode = 'animate',
}, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pixiAppRef = useRef<any>(null);
  const pixiContainerRef = useRef<any>(null);
  const backgroundGraphicsRef = useRef<any>(null);
  const isAppReadyRef = useRef<boolean>(false);
  const currentTimeRef = useRef<number>(currentTime);

  // Keep currentTimeRef in sync
  currentTimeRef.current = currentTime;

  // Persistent Display Object Registry for zero GC allocation during 60 FPS playback
  const displayNodesRef = useRef<Map<string, { container: any; node: any; shadowNode?: any; innerShadowMask?: any; strokeNode?: any; maskNode?: any; type: string }>>(new Map());
  const textureCacheRef = useRef<Map<string, any>>(new Map());

  // Pan offset state
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const startPanRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Canvas inline text editing state
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);

  // Dragging element state
  const [isDraggingElement, setIsDraggingElement] = useState(false);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; elemX: number; elemY: number }>({
    mouseX: 0,
    mouseY: 0,
    elemX: 0,
    elemY: 0,
  });

  // Rotation state
  const [isRotating, setIsRotating] = useState(false);
  const rotateStartRef = useRef<{
    initialRotation: number;
    initialMouseAngle: number;
    centerScreenX: number;
    centerScreenY: number;
  }>({
    initialRotation: 0,
    initialMouseAngle: 0,
    centerScreenX: 0,
    centerScreenY: 0,
  });

  // Resizing state
  const [isResizing, setIsResizing] = useState(false);
  const resizeStartRef = useRef<{
    mouseX: number;
    mouseY: number;
    origW: number;
    origH: number;
    origFontSize: number;
    origX: number;
    origY: number;
    handle: HandlePosition;
  }>({
    mouseX: 0, mouseY: 0,
    origW: 0, origH: 0,
    origFontSize: 48,
    origX: 0, origY: 0,
    handle: 'br',
  });

  // Force re-render counter (used when async textures load)
  const [, setRenderTick] = useState(0);

  // Async texture loader for image layers
  const loadTextureAsync = useCallback(async (src: string): Promise<any> => {
    let tex = textureCacheRef.current.get(src);
    if (tex) return tex;

    try {
      // Use a unique asset key based on a hash of the src to avoid PixiJS warnings
      const assetKey = `img_${hashCode(src)}`;
      // Check if already loaded in Assets cache
      const cached = Assets.cache.get(assetKey);
      if (cached) {
        textureCacheRef.current.set(src, cached);
        return cached;
      }
      // Add and load the asset
      Assets.add({ alias: assetKey, src });
      tex = await Assets.load(assetKey);
      if (tex) {
        textureCacheRef.current.set(src, tex);
      }
      return tex;
    } catch (e) {
      console.warn('Failed to load image texture:', e);
      return null;
    }
  }, []);

  // High Performance Render Scene Graph (reuses existing PixiJS nodes)
  const renderSceneGraph = useCallback((t: number) => {
    const app = pixiAppRef.current;
    const root = pixiContainerRef.current;
    const bg = backgroundGraphicsRef.current;
    if (!app || !root || !bg) return;

    // Render Background
    bg.clear();
    if (canvasConfig.backgroundColor) {
      bg.rect(0, 0, canvasConfig.width, canvasConfig.height);
      bg.fill({ color: hexToNumber(canvasConfig.backgroundColor) });
    }

    const activeIds = new Set(layers.map((l) => l.id));

    // Destroy display nodes for deleted layers
    displayNodesRef.current.forEach(({ container }, id) => {
      if (!activeIds.has(id)) {
        root.removeChild(container);
        try {
          container.destroy({ children: true });
        } catch (e) {
          // ignore
        }
        displayNodesRef.current.delete(id);
      }
    });

    // Update or create nodes in exact layer stack order
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      let entry = displayNodesRef.current.get(layer.id);

      // Create new display node entry if not exists or layer type changed
      if (!entry || entry.type !== layer.type) {
        if (entry) {
          root.removeChild(entry.container);
          entry.container.destroy({ children: true });
        }

        const layerContainer = new Container();
        let node: any = null;
        const shadowNode = new Graphics();
        const innerShadowMask = new Graphics();
        const strokeNode = new Graphics();
        const maskNode = new Graphics();

        layerContainer.addChild(shadowNode);
        layerContainer.addChild(innerShadowMask);

        if (layer.type === 'text') {
          const style = new TextStyle({
            fontFamily: layer.fontFamily || 'Inter, sans-serif',
            fontSize: layer.fontSize || 48,
            fill: layer.fillColor || '#ffffff',
            align: layer.textAlign || 'center',
            wordWrap: true,
            wordWrapWidth: layer.width || 600,
            stroke: layer.strokeWidth && layer.strokeWidth > 0 ? {
              color: layer.strokeColor || '#ffffff',
              width: layer.strokeWidth,
              join: 'round',
            } : undefined,
          });
          node = new Text({
            text: layer.text || '',
            style,
          });
          const alignX = layer.textAlign === 'left' ? 0 : layer.textAlign === 'right' ? 1 : 0.5;
          node.anchor.set(alignX, 0.5);
          node.x = (alignX - 0.5) * (layer.width || 600);
          layerContainer.addChild(node);
          layerContainer.addChild(strokeNode);
        } else if (layer.type === 'shape') {
          node = new Graphics();
          layerContainer.addChild(node);
          layerContainer.addChild(strokeNode);
        } else if (layer.type === 'image') {
          // Start with a placeholder sprite; texture loaded async below
          node = new Sprite(Texture.WHITE);
          node.anchor.set(0.5, 0.5);
          // Make invisible until real texture loads
          node.visible = false;
          layerContainer.addChild(node);
          layerContainer.addChild(maskNode);
          layerContainer.addChild(strokeNode);

          // Kick off async texture load
          if (layer.src) {
            const layerId = layer.id;
            loadTextureAsync(layer.src).then((tex) => {
              const currentEntry = displayNodesRef.current.get(layerId);
              if (currentEntry && currentEntry.node && !currentEntry.node.destroyed && tex) {
                currentEntry.node.texture = tex;
                currentEntry.node.scale.set(1, 1);
                currentEntry.node.visible = true;
                if (pixiAppRef.current) {
                  renderSceneGraph(currentTimeRef.current);
                }
              }
            });
          }
        }

        root.addChild(layerContainer);
        entry = { container: layerContainer, node, shadowNode, innerShadowMask, strokeNode, maskNode, type: layer.type };
        displayNodesRef.current.set(layer.id, entry);
      }

      const { container, node } = entry;

      // Update z-index order in Pixi stage container
      root.setChildIndex(container, i + 1); // +1 because background is 0

      // Visibility & Layer Locks
      container.visible = layer.visible;
      if (!layer.visible) continue;

      // Evaluate animated properties at timestamp t (in design mode, use static/base values)
      const evalProps = editorMode === 'design'
        ? { x: layer.x, y: layer.y, scaleX: layer.scaleX, scaleY: layer.scaleY, rotation: layer.rotation, opacity: layer.opacity, fillColor: layer.fillColor }
        : evaluateLayerAtTime(layer, t);

      container.x = evalProps.x;
      container.y = evalProps.y;
      container.scale.set(evalProps.scaleX, evalProps.scaleY);
      container.rotation = (evalProps.rotation * Math.PI) / 180;
      container.alpha = evalProps.opacity;

      // Update node-specific properties
      if (layer.type === 'text' && node) {
        // Apply text transform before rendering
        let displayText = layer.text || '';
        switch (layer.textTransform) {
          case 'uppercase':
            displayText = displayText.toUpperCase();
            break;
          case 'lowercase':
            displayText = displayText.toLowerCase();
            break;
          case 'capitalize':
            displayText = displayText.replace(/\b\w/g, char => char.toUpperCase());
            break;
          default:
            // 'none' - use original text
            break;
        }
        node.text = displayText;

        node.style.fontFamily = layer.fontFamily || 'Inter, sans-serif';
        node.style.fontSize = layer.fontSize || 48;
        node.style.fill = evalProps.fillColor || '#ffffff';
        node.style.align = layer.textAlign || 'center';
        node.style.wordWrapWidth = layer.width || 600;
        
        // Apply text stroke
        if (layer.strokeWidth && layer.strokeWidth > 0) {
          node.style.stroke = {
            color: layer.strokeColor || '#ffffff',
            width: layer.strokeWidth,
            join: 'round',
          };
        } else {
          node.style.stroke = null;
        }

        // Apply letter spacing
        if (layer.letterSpacing !== undefined && layer.letterSpacing !== 0) {
          node.style.letterSpacing = layer.letterSpacing;
        } else {
          node.style.letterSpacing = 0;
        }

        // Parse and apply font style (weight, italic, underline, strikethrough)
        const fontStyle = layer.fontStyle || 'default';
        const parts = fontStyle.split('-');
        const weight = parts[0];
        const decoration = parts[1];

        // Map weight names to CSS font-weight values
        const weightMap: Record<string, string> = {
          'thin': '100',
          'default': '400',
          'medium': '600',
          'bold': '800',
        };

        node.style.fontWeight = weightMap[weight] || '400';
        node.style.fontStyle = decoration === 'italic' ? 'italic' : 'normal';

        const alignX = layer.textAlign === 'left' ? 0 : layer.textAlign === 'right' ? 1 : 0.5;
        node.anchor.x = alignX;
        node.x = (alignX - 0.5) * (layer.width || 600);

        // Draw Underline or Strikethrough graphics on strokeNode if text has decoration
        if (entry.strokeNode) {
          entry.strokeNode.clear();
          if (decoration === 'underline' || decoration === 'strikethrough') {
            const textW = node.width;
            const textH = node.height || layer.fontSize || 48;
            const startX = node.x - alignX * textW;
            const endX = startX + textW;
            const lineThickness = Math.max(2, Math.round((layer.fontSize || 48) / 18));
            const strokeColorNum = hexToNumber(evalProps.fillColor || '#ffffff');

            const lineY = decoration === 'underline' ? textH * 0.38 : 0;

            entry.strokeNode.moveTo(startX, lineY);
            entry.strokeNode.lineTo(endX, lineY);
            entry.strokeNode.stroke({ color: strokeColorNum, width: lineThickness, alpha: 1 });
          }
        }

        if (layer.shadowEnabled && layer.shadowType !== 'in') {
          node.style.dropShadow = {
            alpha: layer.shadowOpacity ?? 0.5,
            angle: Math.atan2(layer.shadowOffsetY ?? 4, layer.shadowOffsetX ?? 0),
            blur: layer.shadowBlur ?? 8,
            color: layer.shadowColor || '#000000',
            distance: Math.hypot(layer.shadowOffsetX ?? 0, layer.shadowOffsetY ?? 4),
          };
        } else {
          node.style.dropShadow = false;
        }

        if (entry.shadowNode) {
          if (layer.shadowEnabled && layer.shadowType === 'in') {
            const w = layer.width || 600;
            const h = node.height || layer.fontSize || 48;
            drawShadowForLayer(
              entry.shadowNode,
              entry.innerShadowMask,
              container,
              node,
              layer,
              w,
              h,
              w,
              h
            );
          } else {
            entry.shadowNode.clear();
            if (entry.innerShadowMask) entry.innerShadowMask.clear();
          }
        }
      } else if (layer.type === 'shape' && node) {
        const w = layer.width || 200;
        const h = layer.height || 200;
        const fillColorNum = hexToNumber(evalProps.fillColor);
        drawShapeIntoGraphics(node, layer.shapeType, w, h, fillColorNum, layer.borderRadius);

        if (entry.shadowNode) {
          drawShadowForLayer(
            entry.shadowNode,
            entry.innerShadowMask,
            container,
            node,
            layer,
            w,
            h,
            w,
            h
          );
        }

        if (entry.strokeNode) {
          if (layer.strokeWidth && layer.strokeWidth > 0) {
            const strokeColorNum = hexToNumber(layer.strokeColor || '#ffffff');
            drawStrokeForShape(
              entry.strokeNode,
              layer.shapeType,
              w,
              h,
              strokeColorNum,
              layer.strokeWidth,
              layer.strokeStyle || 'solid',
              layer.borderRadius
            );
          } else {
            entry.strokeNode.clear();
          }
        }
      } else if (layer.type === 'image' && node && layer.src) {
        const w = layer.width || 300;
        const h = layer.height || 300;
        const cropZoom = layer.cropZoom || 1;
        const rawOffsetX = layer.cropOffsetX || 0;
        const rawOffsetY = layer.cropOffsetY || 0;

        // Symmetric crop shapes (square, circle, star, hexagon, pentagon, diamond, heart) use 1:1 aspect ratio mask
        const isSymmetricShape = layer.cropShape && layer.cropShape !== 'none' && layer.cropShape !== 'rectangle';
        const maskW = isSymmetricShape ? Math.min(w, h) : w;
        const maskH = isSymmetricShape ? Math.min(w, h) : h;

        // Check if texture is cached and assign immediately before calculating cover size
        let tex = node.texture;
        if ((!tex || tex === Texture.WHITE) && layer.src) {
          const cached = textureCacheRef.current.get(layer.src);
          if (cached) {
            node.texture = cached;
            node.scale.set(1, 1);
            tex = cached;
          }
        }

        // Calculate cover image size inside mask (preserving natural aspect ratio)
        let coverW = maskW;
        let coverH = maskH;

        if (tex && tex.width && tex.height && tex.width > 1 && tex.height > 1) {
          const imgW = tex.width;
          const imgH = tex.height;
          const scale = Math.max(maskW / imgW, maskH / imgH);
          coverW = imgW * scale;
          coverH = imgH * scale;
        }

        node.width = coverW * cropZoom;
        node.height = coverH * cropZoom;
        node.x = rawOffsetX * (maskW / 200);
        node.y = rawOffsetY * (maskH / 200);

        // Mask for image cropping
        if (entry.maskNode) {
          if (layer.cropShape && layer.cropShape !== 'none') {
            drawShapeIntoGraphics(entry.maskNode, layer.cropShape, maskW, maskH, 0xffffff, layer.borderRadius);
            node.mask = entry.maskNode;
          } else {
            entry.maskNode.clear();
            node.mask = null;
          }
        }

        if (entry.shadowNode) {
          drawShadowForLayer(
            entry.shadowNode,
            entry.innerShadowMask,
            container,
            node,
            layer,
            w,
            h,
            maskW,
            maskH
          );
        }

        // Custom Stroke for image (crop contour or rectangular border)
        if (entry.strokeNode) {
          if (layer.strokeWidth && layer.strokeWidth > 0) {
            const strokeColorNum = hexToNumber(layer.strokeColor || '#ffffff');
            const borderShape = (layer.cropShape && layer.cropShape !== 'none') ? layer.cropShape : 'rect';
            drawStrokeForShape(
              entry.strokeNode,
              borderShape,
              maskW,
              maskH,
              strokeColorNum,
              layer.strokeWidth,
              layer.strokeStyle || 'solid',
              layer.borderRadius
            );
          } else {
            entry.strokeNode.clear();
          }
        }

        const cachedTex = textureCacheRef.current.get(layer.src);
        if (cachedTex && node.texture !== Texture.WHITE) {
          node.visible = true;
        } else if (!cachedTex) {
          const layerId = layer.id;
          loadTextureAsync(layer.src).then((tex) => {
            const currentEntry = displayNodesRef.current.get(layerId);
            if (currentEntry && currentEntry.node && !currentEntry.node.destroyed && tex) {
              currentEntry.node.texture = tex;
              currentEntry.node.scale.set(1, 1);
              currentEntry.node.visible = true;
              if (pixiAppRef.current) {
                renderSceneGraph(currentTimeRef.current);
              }
            }
          });
        }
      }
    }

    app.render();
  }, [canvasConfig, layers, loadTextureAsync]);

  // Initialize PixiJS Application v8 (once on mount)
  useEffect(() => {
    let mounted = true;
    const app = new Application();

    async function initPixi() {
      if (!containerRef.current) return;

      await app.init({
        width: canvasConfig.width,
        height: canvasConfig.height,
        backgroundAlpha: 0,
        antialias: true,
        resolution: 1,
        autoDensity: false,
      });

      if (!mounted) {
        app.destroy(true);
        return;
      }

      pixiAppRef.current = app;
      const rootContainer = new Container();
      app.stage.addChild(rootContainer);
      pixiContainerRef.current = rootContainer;

      // Background Graphics Node
      const bg = new Graphics();
      rootContainer.addChild(bg);
      backgroundGraphicsRef.current = bg;

      // Attach pixi canvas to DOM
      const canvasEl = app.canvas as HTMLCanvasElement;
      canvasEl.style.display = 'block';
      canvasEl.style.width = `${canvasConfig.width}px`;
      canvasEl.style.height = `${canvasConfig.height}px`;

      const canvasWrapper = document.getElementById('pixi-canvas-wrapper');
      if (canvasWrapper) {
        canvasWrapper.innerHTML = '';
        canvasWrapper.appendChild(canvasEl);
      }

      isAppReadyRef.current = true;
      // Immediately render initial frame once WebGL context is initialized
      renderSceneGraph(currentTimeRef.current);
    }

    initPixi();

    return () => {
      mounted = false;
      isAppReadyRef.current = false;
      const nodes = displayNodesRef.current;
      const currentApp = pixiAppRef.current;

      nodes.forEach(({ container }) => {
        try {
          container.destroy({ children: true });
        } catch {
          // ignore
        }
      });
      nodes.clear();

      if (currentApp) {
        try {
          currentApp.destroy(true, { children: true, texture: false });
        } catch {
          // ignore
        }
        pixiAppRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reactive canvas renderer resize on canvasConfig.width or height change
  useEffect(() => {
    const app = pixiAppRef.current;
    if (!app || !isAppReadyRef.current) return;

    app.renderer.resize(canvasConfig.width, canvasConfig.height);
    if (app.canvas) {
      const canvasEl = app.canvas as HTMLCanvasElement;
      canvasEl.style.width = `${canvasConfig.width}px`;
      canvasEl.style.height = `${canvasConfig.height}px`;
    }
    renderSceneGraph(currentTimeRef.current);

    // === DIAGNOSTIC: trace dimensions at every pipeline stage ===
    requestAnimationFrame(() => {
      const canvasEl = app.canvas as HTMLCanvasElement;
      const wrapper = document.getElementById('pixi-canvas-wrapper');
      const container = containerRef.current;
      console.group(`[VIEWPORT DIAGNOSTIC] canvasConfig: ${canvasConfig.width}x${canvasConfig.height}`);
      console.log('1. canvasConfig:', canvasConfig.width, 'x', canvasConfig.height);
      console.log('2. app.renderer.width/height:', app.renderer.width, 'x', app.renderer.height);
      console.log('3. canvas element .width/.height:', canvasEl?.width, 'x', canvasEl?.height);
      console.log('4. canvas element style.width/height:', canvasEl?.style.width, canvasEl?.style.height);
      console.log('5. canvas getBoundingClientRect:', canvasEl?.getBoundingClientRect());
      console.log('6. wrapper getBoundingClientRect:', wrapper?.getBoundingClientRect());
      console.log('7. wrapper computed style:', wrapper ? getComputedStyle(wrapper).width + ' x ' + getComputedStyle(wrapper).height : 'N/A');
      console.log('8. container getBoundingClientRect:', container?.getBoundingClientRect());
      // Walk up from canvas to find what constrains it
      let el: HTMLElement | null = canvasEl;
      let depth = 0;
      while (el && depth < 8) {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        console.log(`  DOM[${depth}] tag=${el.tagName} id=${el.id} class="${el.className?.toString().slice(0,60)}" rect=${Math.round(r.width)}x${Math.round(r.height)} overflow=${cs.overflow} display=${cs.display} position=${cs.position}`);
        el = el.parentElement;
        depth++;
      }
      console.groupEnd();
    });
  }, [canvasConfig.width, canvasConfig.height, renderSceneGraph]);

  // Non-passive Wheel Listener for smooth zoom & pan without Chrome console warnings
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
        setZoom((prev) => Math.max(0.2, Math.min(3.0, prev * zoomFactor)));
      } else {
        setPanOffset((prev) => ({
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    };

    el.addEventListener('wheel', handleWheelNative, { passive: false });
    return () => el.removeEventListener('wheel', handleWheelNative);
  }, [setZoom]);
  // Auto-fit zoom calculator to ensure canvas always fits visible container bounds without clipping
  const handleAutoFitZoom = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const containerW = rect.width || 1000;
    const containerH = rect.height || 600;

    const availW = Math.max(200, containerW - 80);
    const availH = Math.max(200, containerH - 80);

    const scaleX = availW / canvasConfig.width;
    const scaleY = availH / canvasConfig.height;

    const fitScale = Math.min(scaleX, scaleY);
    const fitZoom = Math.max(0.1, Math.min(3.0, Number(fitScale.toFixed(3))));
    setZoom(fitZoom);
    setPanOffset({ x: 0, y: 0 });
  }, [canvasConfig.width, canvasConfig.height, setZoom]);

  // Auto-fit zoom on mount or when project resolution changes
  useEffect(() => {
    handleAutoFitZoom();
  }, [handleAutoFitZoom]);

  // Render on timestamp, layers, or backgroundColor change
  useEffect(() => {
    if (isAppReadyRef.current) {
      renderSceneGraph(currentTime);
    }
  }, [currentTime, layers, canvasConfig.backgroundColor, renderSceneGraph]);

  // Expose deterministic frame-by-frame renderer & resetZoomPan to parent
  useImperativeHandle(ref, () => ({
    renderFrameAtTime: async (t: number) => {
      renderSceneGraph(t);
      const app = pixiAppRef.current;
      if (!app) throw new Error('Pixi app not ready');
      return app.canvas as HTMLCanvasElement;
    },
    resetZoomPan: () => {
      handleAutoFitZoom();
    },
  }));

  const handleMouseDownCanvas = (e: React.MouseEvent) => {
    // If middle click or alt key -> pan canvas
    if (e.button === 1 || e.buttons === 4 || e.altKey) {
      setIsPanning(true);
      startPanRef.current = { x: e.clientX - panOffset.x, y: e.clientY - panOffset.y };
    } else if (e.button === 0) {
      // Left click on empty canvas background deselects element
      onSelectLayer(null);
    }
  };

  const handleMouseMoveCanvas = (e: React.MouseEvent) => {
    if (isPanning) {
      setPanOffset({
        x: e.clientX - startPanRef.current.x,
        y: e.clientY - startPanRef.current.y,
      });
      return;
    }

    if (isRotating && selectedLayerId) {
      const { initialRotation, initialMouseAngle, centerScreenX, centerScreenY } = rotateStartRef.current;
      const currentAngleRad = Math.atan2(e.clientY - centerScreenY, e.clientX - centerScreenX);
      const currentAngleDeg = (currentAngleRad * 180) / Math.PI;

      let deltaAngle = currentAngleDeg - initialMouseAngle;

      // Normalize delta angle to [-180, 180] for smooth seam crossing
      while (deltaAngle > 180) deltaAngle -= 360;
      while (deltaAngle < -180) deltaAngle += 360;

      let newRotation = initialRotation + deltaAngle;

      if (e.shiftKey) {
        // Snap to 15-degree increments when Shift key is held
        newRotation = Math.round(newRotation / 15) * 15;
      }

      // Normalize final angle to [0, 360) range
      newRotation = ((Math.round(newRotation) % 360) + 360) % 360;

      onUpdateLayer(selectedLayerId, { rotation: newRotation });
      return;
    }

    if (isResizing && selectedLayerId) {
      const rsRef = resizeStartRef.current;
      const dx = (e.clientX - rsRef.mouseX) / zoom;
      const dy = (e.clientY - rsRef.mouseY) / zoom;

      let newW = rsRef.origW;
      let newH = rsRef.origH;
      let newX = rsRef.origX;
      let newY = rsRef.origY;

      const minSize = 10;

      switch (rsRef.handle) {
        case 'br':
          newW = Math.max(minSize, rsRef.origW + dx);
          newH = Math.max(minSize, rsRef.origH + dy);
          newX = rsRef.origX + (newW - rsRef.origW) / 2;
          newY = rsRef.origY + (newH - rsRef.origH) / 2;
          break;
        case 'bl':
          newW = Math.max(minSize, rsRef.origW - dx);
          newH = Math.max(minSize, rsRef.origH + dy);
          newX = rsRef.origX - (newW - rsRef.origW) / 2;
          newY = rsRef.origY + (newH - rsRef.origH) / 2;
          break;
        case 'tr':
          newW = Math.max(minSize, rsRef.origW + dx);
          newH = Math.max(minSize, rsRef.origH - dy);
          newX = rsRef.origX + (newW - rsRef.origW) / 2;
          newY = rsRef.origY - (newH - rsRef.origH) / 2;
          break;
        case 'tl':
          newW = Math.max(minSize, rsRef.origW - dx);
          newH = Math.max(minSize, rsRef.origH - dy);
          newX = rsRef.origX - (newW - rsRef.origW) / 2;
          newY = rsRef.origY - (newH - rsRef.origH) / 2;
          break;
        case 'tm':
          newH = Math.max(minSize, rsRef.origH - dy);
          newY = rsRef.origY - (newH - rsRef.origH) / 2;
          break;
        case 'bm':
          newH = Math.max(minSize, rsRef.origH + dy);
          newY = rsRef.origY + (newH - rsRef.origH) / 2;
          break;
        case 'ml':
          newW = Math.max(minSize, rsRef.origW - dx);
          newX = rsRef.origX - (newW - rsRef.origW) / 2;
          break;
        case 'mr':
          newW = Math.max(minSize, rsRef.origW + dx);
          newX = rsRef.origX + (newW - rsRef.origW) / 2;
          break;
      }

      const sl = layers.find((l) => l.id === selectedLayerId);
      if (sl && sl.type === 'text') {
        const scaleFactor = newH / (rsRef.origH || 1);
        const newFontSize = Math.max(10, Math.round((rsRef.origFontSize || 48) * scaleFactor));
        onUpdateLayer(selectedLayerId, {
          width: Math.round(newW),
          height: Math.round(newH),
          fontSize: newFontSize,
          x: Math.round(newX),
          y: Math.round(newY),
        });
      } else {
        onUpdateLayer(selectedLayerId, {
          width: Math.round(newW),
          height: Math.round(newH),
          x: Math.round(newX),
          y: Math.round(newY),
        });
      }
      return;
    }

    if (isDraggingElement && selectedLayerId) {
      const dx = (e.clientX - dragStartRef.current.mouseX) / zoom;
      const dy = (e.clientY - dragStartRef.current.mouseY) / zoom;

      onUpdateLayer(selectedLayerId, {
        x: dragStartRef.current.elemX + dx,
        y: dragStartRef.current.elemY + dy,
      });
    }
  };

  const handleMouseUpCanvas = () => {
    setIsPanning(false);
    setIsDraggingElement(false);
    setIsResizing(false);
    setIsRotating(false);
  };

  const selectedLayer = layers.find((l) => l.id === selectedLayerId);
  const evalSelected = selectedLayer
    ? (editorMode === 'design'
      ? { x: selectedLayer.x, y: selectedLayer.y, scaleX: selectedLayer.scaleX, scaleY: selectedLayer.scaleY, rotation: selectedLayer.rotation, opacity: selectedLayer.opacity, fillColor: selectedLayer.fillColor }
      : evaluateLayerAtTime(selectedLayer, currentTime))
    : null;

  const handleRotateStart = (e: React.MouseEvent) => {
    if (!selectedLayerId || !evalSelected || !containerRef.current) return;
    e.stopPropagation();
    e.preventDefault();
    setIsRotating(true);

    const rect = containerRef.current.getBoundingClientRect();
    const canvasCenterScreenX = rect.left + rect.width / 2 + panOffset.x;
    const canvasCenterScreenY = rect.top + rect.height / 2 + panOffset.y;
    const centerScreenX = canvasCenterScreenX + (evalSelected.x - canvasConfig.width / 2) * zoom;
    const centerScreenY = canvasCenterScreenY + (evalSelected.y - canvasConfig.height / 2) * zoom;

    const initialAngleRad = Math.atan2(e.clientY - centerScreenY, e.clientX - centerScreenX);
    const initialAngleDeg = (initialAngleRad * 180) / Math.PI;

    rotateStartRef.current = {
      initialRotation: evalSelected.rotation,
      initialMouseAngle: initialAngleDeg,
      centerScreenX,
      centerScreenY,
    };
  };

  const handleResizeStart = (e: React.MouseEvent, handle: HandlePosition) => {
    if (!selectedLayerId) return;
    const sl = layers.find((l) => l.id === selectedLayerId);
    if (!sl || sl.locked) return;

    e.stopPropagation();
    e.preventDefault();
    setIsResizing(true);

    const initialTextH = sl.type === 'text'
      ? Math.round((sl.fontSize || 48) * 1.25)
      : (sl.height || 200);

    resizeStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      origW: sl.width || (sl.type === 'text' ? 500 : 200),
      origH: initialTextH,
      origFontSize: sl.fontSize || 48,
      origX: sl.x,
      origY: sl.y,
      handle,
    };
  };

  // Get cursor style for each handle
  const getHandleCursor = (handle: HandlePosition): string => {
    switch (handle) {
      case 'tl': case 'br': return 'nwse-resize';
      case 'tr': case 'bl': return 'nesw-resize';
      case 'tm': case 'bm': return 'ns-resize';
      case 'ml': case 'mr': return 'ew-resize';
      default: return 'pointer';
    }
  };

  // Corner & edge handle definitions
  const handles: { pos: HandlePosition; style: React.CSSProperties }[] = [
    // Corners
    { pos: 'tl', style: { top: -5, left: -5 } },
    { pos: 'tr', style: { top: -5, right: -5 } },
    { pos: 'bl', style: { bottom: -5, left: -5 } },
    { pos: 'br', style: { bottom: -5, right: -5 } },
    // Edges
    { pos: 'tm', style: { top: -5, left: '50%', transform: 'translateX(-50%)' } },
    { pos: 'bm', style: { bottom: -5, left: '50%', transform: 'translateX(-50%)' } },
    { pos: 'ml', style: { left: -5, top: '50%', transform: 'translateY(-50%)' } },
    { pos: 'mr', style: { right: -5, top: '50%', transform: 'translateY(-50%)' } },
  ];

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDownCanvas}
      onMouseMove={handleMouseMoveCanvas}
      onMouseUp={handleMouseUpCanvas}
      onMouseLeave={handleMouseUpCanvas}
      className={`flex-1 bg-[#09090b] relative overflow-hidden flex items-center justify-center select-none ${
        isResizing ? '' : isDraggingElement ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Canvas Viewport Box with Pan/Zoom transforms */}
      <div
        className="relative shadow-2xl transition-transform duration-75 shrink-0"
        style={{
          width: canvasConfig.width,
          height: canvasConfig.height,
          transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Canvas Checkerboard Transparent Background Grid */}
        <div className="absolute inset-0 bg-checkerboard rounded-sm border border-[#22242d] pointer-events-none" />

        {/* PixiJS WebGL Canvas Container */}
        <div id="pixi-canvas-wrapper" className="absolute inset-0 overflow-hidden rounded-sm" />

        {/* Layer Bounding Boxes & Selection Overlays */}
        {layers.map((l) => {
          if (!l.visible) return null;
          const isSelected = l.id === selectedLayerId;
          const evalL = editorMode === 'design'
            ? { x: l.x, y: l.y, scaleX: l.scaleX, scaleY: l.scaleY, rotation: l.rotation, opacity: l.opacity, fillColor: l.fillColor }
            : evaluateLayerAtTime(l, currentTime);
          const entry = displayNodesRef.current.get(l.id);
          const measuredTextH = entry?.node?.height
            ? Math.max(10, Math.round(entry.node.height))
            : Math.round((l.fontSize || 48) * 1.25);
          const isSymmetricCrop = l.type === 'image' && l.cropShape && l.cropShape !== 'none' && l.cropShape !== 'rectangle';
          const cropDim = isSymmetricCrop ? Math.min(l.width || 200, l.height || 200) : null;
          const layerW = cropDim || l.width || (l.type === 'text' ? 500 : 200);
          const layerH = cropDim || (l.type === 'text' ? measuredTextH : (l.height || 200));

          return (
            <div
              key={l.id}
              onMouseDown={(e) => {
                if (l.locked) return;
                if (editingLayerId === l.id) return;
                e.stopPropagation();
                onSelectLayer(l.id);
                setIsDraggingElement(true);
                dragStartRef.current = {
                  mouseX: e.clientX,
                  mouseY: e.clientY,
                  elemX: evalL.x,
                  elemY: evalL.y,
                };
              }}
              onDoubleClick={(e) => {
                if (l.locked) return;
                if (l.type === 'text') {
                  e.stopPropagation();
                  onSelectLayer(l.id);
                  setEditingLayerId(l.id);
                }
              }}
              className={`absolute pointer-events-auto cursor-move group transition-shadow ${
                isSelected ? 'border-2 border-indigo-500 rounded-sm' : 'border border-transparent hover:border-indigo-500/30'
              }`}
              style={{
                width: layerW,
                height: layerH,
                left: `${evalL.x}px`,
                top: `${evalL.y}px`,
                transform: `translate(-50%, -50%) rotate(${evalL.rotation}deg) scale(${evalL.scaleX}, ${evalL.scaleY})`,
              }}
            >
              {editingLayerId === l.id ? (
                <textarea
                  autoFocus
                  value={l.text || ''}
                  onChange={(e) => onUpdateLayer(l.id, { text: e.target.value })}
                  onBlur={() => setEditingLayerId(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setEditingLayerId(null);
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      setEditingLayerId(null);
                    }
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  onFocus={(e) => e.target.select()}
                  className="w-full h-full bg-black/60 text-white rounded outline-none ring-2 ring-indigo-500 p-1 resize-none overflow-hidden"
                  style={{
                    fontFamily: l.fontFamily || 'Inter, sans-serif',
                    fontSize: `${l.fontSize || 48}px`,
                    color: l.fillColor || '#ffffff',
                    textAlign: l.textAlign || 'center',
                    letterSpacing: `${l.letterSpacing || 0}px`,
                    fontWeight: (function() {
                      const weightMap: Record<string, string> = {
                        'thin': '100',
                        'default': '400',
                        'medium': '600',
                        'bold': '800',
                      };
                      const parts = (l.fontStyle || 'default').split('-');
                      return weightMap[parts[0]] || '400';
                    })(),
                    fontStyle: (l.fontStyle || '').includes('italic') ? 'italic' : 'normal',
                    textDecoration: (l.fontStyle || '').includes('underline') ? 'underline' : (l.fontStyle || '').includes('strikethrough') ? 'line-through' : 'none',
                    textTransform: l.textTransform || 'none',
                    lineHeight: '1.25',
                  }}
                />
              ) : (
                <>
                  {isSelected && (
                    <>
                      {/* 8 Resize Handles (4 corners + 4 edge midpoints) */}
                      {handles.map(({ pos, style }) => {
                        const isCorner = ['tl', 'tr', 'bl', 'br'].includes(pos);
                        return (
                          <div
                            key={pos}
                            onMouseDown={(e) => handleResizeStart(e, pos)}
                            className={`absolute z-10 pointer-events-auto ${
                              isCorner
                                ? 'w-[10px] h-[10px] bg-white border-2 border-indigo-600 rounded-full shadow-md hover:bg-indigo-200 hover:scale-125 transition-all'
                                : 'w-[8px] h-[8px] bg-indigo-400 border border-indigo-600 rounded-sm shadow hover:bg-indigo-200 hover:scale-125 transition-all'
                            }`}
                            style={{
                              ...style,
                              cursor: getHandleCursor(pos),
                            }}
                          />
                        );
                      })}

                      {/* Rotation handle */}
                      <div
                        onMouseDown={handleRotateStart}
                        className="absolute -top-6 left-1/2 -translate-x-1/2 w-3 h-3 bg-indigo-500 rounded-full shadow cursor-grab hover:bg-indigo-400 hover:scale-125 transition-all pointer-events-auto"
                      />
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 h-6 w-0.5 bg-indigo-500/60 -z-10" />

                      {/* Label */}
                      <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-[10px] font-mono px-1.5 py-0.5 rounded shadow opacity-90 whitespace-nowrap pointer-events-none">
                        {l.name} · {Math.round(layerW)}×{Math.round(layerH)}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Resolution Indicator Pill at bottom left of viewport */}
      <div className="absolute bottom-4 left-4 bg-[#121318]/80 backdrop-blur-md border border-[#22242d] px-3 py-1.5 rounded-lg text-xs font-mono text-zinc-400 pointer-events-none flex items-center gap-2 shadow-lg">
        <span className="w-2 h-2 rounded-full bg-emerald-400" />
        <span>
          {canvasConfig.width} x {canvasConfig.height} px ({canvasConfig.fps} FPS)
        </span>
      </div>
    </div>
  );
});

// Simple string hash for creating unique asset keys from data URLs
function hashCode(str: string): string {
  let hash = 0;
  const len = Math.min(str.length, 200); // Only hash first 200 chars for performance
  for (let i = 0; i < len; i++) {
    const chr = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}
