import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { 
  CanvasConfig, 
  Layer, 
  LayerType, 
  ShapeType, 
  Keyframe, 
  AnimatableProperty, 
  LoadedFont 
} from './types/motion';
import { DEFAULT_FONTS } from './utils/fonts';
import { 
  getSavedProjects, 
  saveProject, 
  deleteProject, 
  duplicateProject, 
  renameProject,
  MotionProject 
} from './utils/storage';
import { Dashboard } from './components/Dashboard';
import { Header } from './components/Header';
import { LeftPanel } from './components/LeftPanel';
import { RightPanel } from './components/RightPanel';
import type { EditorMode } from './components/RightPanel';
import { TimelinePanel } from './components/TimelinePanel';
import { ViewportCanvas, ViewportCanvasRef } from './components/ViewportCanvas';
import { FontUploaderModal } from './components/FontUploaderModal';
import { ExportModal } from './components/ExportModal';

export const App: React.FC = () => {
  // Navigation View state ('dashboard' or 'editor')
  const [currentView, setCurrentView] = useState<'dashboard' | 'editor'>('dashboard');

  // Saved Projects List
  const [projects, setProjects] = useState<MotionProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string>('My Motion Graphic');

  // Canvas Resolution & Motion Configuration
  const [canvasConfig, setCanvasConfig] = useState<CanvasConfig>({
    preset: 'square',
    width: 1080,
    height: 1080,
    fps: 60,
    duration: 5,
    backgroundColor: '#0e0e12',
  });

  // Viewport Zoom state
  const [zoom, setZoom] = useState<number>(0.55);
  const [editorMode, setEditorMode] = useState<EditorMode>('design');

  // Timecode & Playback state
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(true);

  // Font Registry State
  const [loadedFonts, setLoadedFonts] = useState<LoadedFont[]>(DEFAULT_FONTS);

  // Modals state
  const [isFontModalOpen, setIsFontModalOpen] = useState<boolean>(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);

  // Layers state & Undo/Redo History (tracks layers AND canvasConfig for resolution undo/redo)
  interface HistoryState {
    layers: Layer[];
    canvasConfig: CanvasConfig;
  }

  const [layers, setLayers] = useState<Layer[]>([]);
  const [past, setPast] = useState<HistoryState[]>([]);
  const [future, setFuture] = useState<HistoryState[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const viewportRef = useRef<ViewportCanvasRef>(null);

  // Auto-save status state
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'idle'>('saved');
  const isInitialMountRef = useRef(true);

  const lastHistoryTimeRef = useRef<number>(0);

  // Helper to push history state on layer mutations with smart throttling for drag operations
  const updateLayers = useCallback((updater: (prev: Layer[]) => Layer[]) => {
    setLayers((currentLayers) => {
      const nextLayers = updater(currentLayers);
      if (JSON.stringify(currentLayers) === JSON.stringify(nextLayers)) {
        return currentLayers;
      }
      const now = Date.now();
      if (now - lastHistoryTimeRef.current > 400) {
        setPast((prevPast) => [...prevPast, { layers: currentLayers, canvasConfig }].slice(-50));
        setFuture([]);
      }
      lastHistoryTimeRef.current = now;
      return nextLayers;
    });
  }, [canvasConfig]);

  // Helper to update canvasConfig and record history for resolution undo/redo
  const updateCanvasConfig = useCallback((updater: React.SetStateAction<CanvasConfig>) => {
    setCanvasConfig((prevConfig) => {
      const nextConfig = typeof updater === 'function' ? updater(prevConfig) : updater;
      if (JSON.stringify(prevConfig) === JSON.stringify(nextConfig)) {
        return prevConfig;
      }
      setPast((prevPast) => [...prevPast, { layers, canvasConfig: prevConfig }].slice(-50));
      setFuture([]);
      return nextConfig;
    });
  }, [layers]);

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      const newPast = prevPast.slice(0, prevPast.length - 1);
      setFuture((prevFuture) => [{ layers, canvasConfig }, ...prevFuture]);
      setLayers(previous.layers);
      setCanvasConfig(previous.canvasConfig);
      return newPast;
    });
  }, [layers, canvasConfig]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      const newFuture = prevFuture.slice(1);
      setPast((prevPast) => [...prevPast, { layers, canvasConfig }]);
      setLayers(next.layers);
      setCanvasConfig(next.canvasConfig);
      return newFuture;
    });
  }, [layers, canvasConfig]);

  // Debounced Auto-Save Effect
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    if (!activeProjectId || currentView !== 'editor') return;

    setSaveStatus('saving');

    const timer = setTimeout(() => {
      const projToSave: MotionProject = {
        id: activeProjectId,
        name: projectName,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        canvasConfig,
        layers,
      };

      saveProject(projToSave);
      setProjects(getSavedProjects());
      setSaveStatus('saved');
    }, 1000);

    return () => clearTimeout(timer);
  }, [canvasConfig, layers, projectName, activeProjectId, currentView]);

  // Load saved projects on initial render
  useEffect(() => {
    const saved = getSavedProjects();
    setProjects(saved);
  }, []);

  // Open existing project from dashboard
  const handleOpenProject = (project: MotionProject) => {
    setActiveProjectId(project.id);
    setProjectName(project.name);
    setCanvasConfig(project.canvasConfig);
    setLayers(project.layers);
    setPast([]);
    setFuture([]);
    setSelectedLayerId(project.layers[0]?.id || null);
    setCurrentTime(0);
    setIsPlaying(false);
    setCurrentView('editor');
  };

  // Create new project from dashboard / modal
  const handleCreateProject = (config: CanvasConfig, name: string) => {
    const newProj: MotionProject = {
      id: `proj_${Date.now()}`,
      name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      canvasConfig: config,
      layers: [],
    };

    saveProject(newProj);
    const updatedList = getSavedProjects();
    setProjects(updatedList);
    handleOpenProject(newProj);
  };

  // Save current project state
  const handleSaveCurrentProject = () => {
    if (!activeProjectId) return;

    const projToSave: MotionProject = {
      id: activeProjectId,
      name: projectName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      canvasConfig,
      layers,
    };

    saveProject(projToSave);
    setProjects(getSavedProjects());
  };

  // Duplicate, Delete & Rename project from dashboard
  const handleDuplicateProject = (id: string) => {
    const updated = duplicateProject(id);
    setProjects(updated);
  };

  const handleRenameProject = (id: string, newName: string) => {
    const updated = renameProject(id, newName);
    setProjects(updated);
    if (activeProjectId === id) {
      setProjectName(newName);
    }
  };

  const handleDeleteProject = (id: string) => {
    const updated = deleteProject(id);
    setProjects(updated);
    if (activeProjectId === id) {
      setActiveProjectId(null);
      setCurrentView('dashboard');
    }
  };

  // Animation Loop Tick Engine
  const lastTickTimeRef = useRef<number>(performance.now());

  useEffect(() => {
    let animationFrameId: number;

    const tick = (now: number) => {
      const deltaSec = (now - lastTickTimeRef.current) / 1000;
      lastTickTimeRef.current = now;

      if (isPlaying && currentView === 'editor') {
        setCurrentTime((prev) => {
          const nextTime = prev + deltaSec;
          if (nextTime >= canvasConfig.duration) {
            if (isLooping) return 0;
            setIsPlaying(false);
            return canvasConfig.duration;
          }
          return nextTime;
        });
      }

      animationFrameId = requestAnimationFrame(tick);
    };

    lastTickTimeRef.current = performance.now();
    animationFrameId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(animationFrameId);
  }, [isPlaying, isLooping, canvasConfig.duration, currentView]);

  // Clamp current playback time when project duration is adjusted
  useEffect(() => {
    if (currentTime > canvasConfig.duration) {
      setCurrentTime(canvasConfig.duration);
    }
  }, [canvasConfig.duration, currentTime]);

  // Keyboard Shortcuts (Undo/Redo & Spacebar Play/Pause)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (currentView !== 'editor') return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0 || navigator.userAgent.includes('Mac');
      const isCmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;

      if (isCmdOrCtrl && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if (isCmdOrCtrl && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === 'Escape') {
        setSelectedLayerId(null);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedLayerId) {
          const sel = layers.find((l) => l.id === selectedLayerId);
          if (sel && !sel.locked) {
            e.preventDefault();
            handleDeleteLayer(selectedLayerId);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentView, handleUndo, handleRedo, selectedLayerId, layers]);

  // Layer CRUD Operations
  const handleAddLayer = (
    type: LayerType,
    shapeType: ShapeType = 'rect',
    imageSrc?: string,
    customW?: number,
    customH?: number
  ) => {
    const id = `layer_${Date.now()}`;
    const newLayer: Layer = {
      id,
      name: type === 'text' ? 'New Text' : type === 'image' ? 'Image' : `New ${shapeType}`,
      type,
      shapeType,
      visible: true,
      locked: false,
      x: canvasConfig.width / 2,
      y: canvasConfig.height / 2,
      width: customW || (type === 'text' ? 500 : 250),
      height: customH || (type === 'text' ? 80 : 250),
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 1,
      fillColor: type === 'text' ? '#ffffff' : '#6366f1',
      text: type === 'text' ? 'Motion Text' : undefined,
      fontSize: 48,
      fontFamily: 'Inter',
      textAlign: 'center',
      src: imageSrc,
      tracks: [],
    };

    updateLayers((prev) => [...prev, newLayer]);
    setSelectedLayerId(id);
    setEditorMode('design');
  };

  const handleUpdateLayer = (id: string, updates: Partial<Layer>) => {
    updateLayers((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
    );
  };

  const handleDeleteLayer = (id: string) => {
    updateLayers((prev) => prev.filter((l) => l.id !== id));
    if (selectedLayerId === id) setSelectedLayerId(null);
  };

  const handleDuplicateLayer = (id: string) => {
    const layerToDup = layers.find((l) => l.id === id);
    if (!layerToDup) return;

    const newId = `layer_${Date.now()}`;
    const duplicated: Layer = {
      ...layerToDup,
      id: newId,
      name: `${layerToDup.name} Copy`,
      x: layerToDup.x + 30,
      y: layerToDup.y + 30,
      tracks: JSON.parse(JSON.stringify(layerToDup.tracks || [])),
    };

    updateLayers((prev) => [...prev, duplicated]);
    setSelectedLayerId(newId);
  };

  const handleReorderLayer = (id: string, direction: 'up' | 'down') => {
    updateLayers((prev) => {
      const idx = prev.findIndex((l) => l.id === id);
      if (idx < 0) return prev;
      const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;

      const newLayers = [...prev];
      const temp = newLayers[idx];
      newLayers[idx] = newLayers[targetIdx];
      newLayers[targetIdx] = temp;
      return newLayers;
    });
  };

  // Keyframe Management
  const handleAddKeyframe = (
    layerId: string,
    property: AnimatableProperty,
    time: number,
    value: number | string,
    easing: Keyframe['easing'] = 'power2.inOut'
  ) => {
    updateLayers((prev) =>
      prev.map((layer) => {
        if (layer.id !== layerId) return layer;

        const tracks = layer.tracks ? [...layer.tracks] : [];
        let track = tracks.find((t) => t.property === property);

        if (!track) {
          track = { property, keyframes: [] };
          tracks.push(track);
        }

        const existingIdx = track.keyframes.findIndex((k) => Math.abs(k.time - time) < 0.05);
        const newKf: Keyframe = {
          id: `kf_${Date.now()}`,
          time: Number(time.toFixed(2)),
          value,
          easing,
        };

        if (existingIdx >= 0) {
          track.keyframes[existingIdx] = newKf;
        } else {
          track.keyframes.push(newKf);
        }

        track.keyframes.sort((a, b) => a.time - b.time);

        return { ...layer, tracks };
      })
    );
  };

  const handleUpdateKeyframe = (
    layerId: string,
    property: AnimatableProperty,
    keyframeId: string,
    updates: Partial<Keyframe>
  ) => {
    updateLayers((prev) =>
      prev.map((layer) => {
        if (layer.id !== layerId) return layer;
        const tracks = layer.tracks?.map((track) => {
          if (track.property !== property) return track;
          const keyframes = track.keyframes.map((kf) =>
            kf.id === keyframeId ? { ...kf, ...updates } : kf
          );
          return { ...track, keyframes };
        });
        return { ...layer, tracks };
      })
    );
  };

  const handleDeleteKeyframe = (
    layerId: string,
    property: AnimatableProperty,
    keyframeId: string
  ) => {
    updateLayers((prev) =>
      prev.map((layer) => {
        if (layer.id !== layerId) return layer;
        const tracks = layer.tracks?.map((track) => {
          if (track.property !== property) return track;
          return {
            ...track,
            keyframes: track.keyframes.filter((kf) => kf.id !== keyframeId),
          };
        });
        return { ...layer, tracks };
      })
    );
  };

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) || null;

  return (
    <div className="flex flex-col h-screen w-screen bg-[#09090b] text-zinc-100 overflow-hidden font-sans select-none">
      {currentView === 'dashboard' ? (
        <Dashboard
          projects={projects}
          onOpenProject={handleOpenProject}
          onCreateProject={handleCreateProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onRenameProject={handleRenameProject}
        />
      ) : (
        <>
          {/* Top Header Navigation Bar */}
          <Header
            projectName={projectName}
            onUpdateProjectName={setProjectName}
            canvasConfig={canvasConfig}
            setCanvasConfig={updateCanvasConfig}
            zoom={zoom}
            setZoom={setZoom}
            resetZoomPan={() => viewportRef.current?.resetZoomPan()}
            onOpenExportModal={() => setIsExportModalOpen(true)}
            onGoToDashboard={() => {
              handleSaveCurrentProject();
              setCurrentView('dashboard');
            }}
            saveStatus={saveStatus}
            loadedFonts={loadedFonts}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
          />

          {/* Main Workspace Area (Left Panel + Viewport + Right Inspector) */}
          <div className="flex-1 flex overflow-hidden relative">
            <LeftPanel
              layers={layers}
              selectedLayerId={selectedLayerId}
              onSelectLayer={setSelectedLayerId}
              onAddLayer={handleAddLayer}
              onUpdateLayer={handleUpdateLayer}
              onDeleteLayer={handleDeleteLayer}
              onDuplicateLayer={handleDuplicateLayer}
              onReorderLayer={handleReorderLayer}
            />

            <ViewportCanvas
              ref={viewportRef}
              canvasConfig={canvasConfig}
              layers={layers}
              selectedLayerId={selectedLayerId}
              currentTime={currentTime}
              zoom={zoom}
              setZoom={setZoom}
              onSelectLayer={setSelectedLayerId}
              onUpdateLayer={handleUpdateLayer}
              editorMode={editorMode}
            />

            <RightPanel
              layer={selectedLayer}
              currentTime={currentTime}
              onUpdateLayer={handleUpdateLayer}
              editorMode={editorMode}
              onEditorModeChange={setEditorMode}
              onAddKeyframe={(layerId, property, time, value, easing) => {
                handleAddKeyframe(layerId, property, time, value, easing);
                setEditorMode('animate');
              }}
              loadedFonts={loadedFonts}
              onOpenFontModal={() => setIsFontModalOpen(true)}
              canvasConfig={canvasConfig}
              onUpdateCanvasConfig={updateCanvasConfig}
            />
          </div>

          {/* Bottom Motion Timeline Scrubber Panel — hidden in Design mode like Jitter.video */}
          {editorMode === 'animate' && (
            <TimelinePanel
              layers={layers}
              selectedLayerId={selectedLayerId}
              currentTime={currentTime}
              setCurrentTime={setCurrentTime}
              isPlaying={isPlaying}
              setIsPlaying={setIsPlaying}
              isLooping={isLooping}
              setIsLooping={setIsLooping}
              canvasConfig={canvasConfig}
              setCanvasConfig={setCanvasConfig}
              onAddKeyframe={handleAddKeyframe}
              onUpdateKeyframe={handleUpdateKeyframe}
              onDeleteKeyframe={handleDeleteKeyframe}
              onUpdateLayer={handleUpdateLayer}
              editorMode={editorMode}
            />
          )}

          {/* Custom Font Uploader Modal */}
          <FontUploaderModal
            isOpen={isFontModalOpen}
            onClose={() => setIsFontModalOpen(false)}
            loadedFonts={loadedFonts}
            onFontLoaded={(newFont) => setLoadedFonts((prev) => [newFont, ...prev])}
          />

          {/* Multi-Format Export Engine Modal */}
          <ExportModal
            isOpen={isExportModalOpen}
            onClose={() => setIsExportModalOpen(false)}
            canvasConfig={canvasConfig}
            layers={layers}
            renderPixiFrame={(t) => {
              if (!viewportRef.current) throw new Error('Viewport not mounted');
              return viewportRef.current.renderFrameAtTime(t);
            }}
          />
        </>
      )}
    </div>
  );
};

export default App;
