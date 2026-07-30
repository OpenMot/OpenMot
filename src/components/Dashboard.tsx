import React, { useState } from 'react';
import { 
  Sparkles, 
  Plus, 
  Search, 
  Film, 
  Clock, 
  Monitor, 
  FolderOpen, 
  Copy, 
  Trash2, 
  X, 
  Check,
  Pencil
} from 'lucide-react';
import type { CanvasPreset, CanvasConfig, Layer } from '../types/motion';
import type { MotionProject } from '../utils/storage';

interface DashboardProps {
  projects: MotionProject[];
  onOpenProject: (project: MotionProject) => void;
  onCreateProject: (config: CanvasConfig, name: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onRenameProject: (id: string, newName: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  projects,
  onOpenProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onRenameProject,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Inline rename project state
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>('');

  const handleStartRename = (e: React.MouseEvent, proj: MotionProject) => {
    e.stopPropagation();
    setEditingProjectId(proj.id);
    setEditingName(proj.name);
  };

  const handleSaveRename = (e?: React.FormEvent | React.FocusEvent) => {
    if (e) e.stopPropagation();
    if (editingProjectId && editingName.trim()) {
      onRenameProject(editingProjectId, editingName.trim());
    }
    setEditingProjectId(null);
  };

  // New project modal form state
  const [projectName, setProjectName] = useState('Untitled Motion Project');
  const [preset, setPreset] = useState<CanvasPreset>('square');
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1080);
  // String-based state for custom dimension inputs to avoid leading-zero bug
  const [customWidthStr, setCustomWidthStr] = useState('1080');
  const [customHeightStr, setCustomHeightStr] = useState('1080');
  const [fps, setFps] = useState<24 | 30 | 60>(60);
  const [duration, setDuration] = useState(5);
  const [durationStr, setDurationStr] = useState('5');
  const [backgroundColor, setBackgroundColor] = useState('#0e0e12');

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelectPreset = (p: CanvasPreset) => {
    setPreset(p);
    if (p === 'square') {
      setWidth(1080); setHeight(1080);
      setCustomWidthStr('1080'); setCustomHeightStr('1080');
    } else if (p === 'landscape') {
      setWidth(1920); setHeight(1080);
      setCustomWidthStr('1920'); setCustomHeightStr('1080');
    } else if (p === 'portrait') {
      setWidth(1080); setHeight(1920);
      setCustomWidthStr('1080'); setCustomHeightStr('1920');
    } else {
      // custom — keep whatever was last set
    }
  };

  // Handle custom width string input — prevents leading zeros
  const handleCustomWidthChange = (val: string) => {
    // Allow empty string while typing; strip leading zeros
    const stripped = val.replace(/^0+(?=\d)/, '');
    setCustomWidthStr(stripped);
    const num = parseInt(stripped, 10);
    if (!isNaN(num) && num >= 100) setWidth(num);
  };

  const handleCustomWidthBlur = () => {
    const num = parseInt(customWidthStr, 10);
    const fallback = isNaN(num) || num < 100 ? 500 : num;
    setWidth(fallback);
    setCustomWidthStr(String(fallback));
  };

  const handleCustomHeightChange = (val: string) => {
    const stripped = val.replace(/^0+(?=\d)/, '');
    setCustomHeightStr(stripped);
    const num = parseInt(stripped, 10);
    if (!isNaN(num) && num >= 100) setHeight(num);
  };

  const handleCustomHeightBlur = () => {
    const num = parseInt(customHeightStr, 10);
    const fallback = isNaN(num) || num < 100 ? 500 : num;
    setHeight(fallback);
    setCustomHeightStr(String(fallback));
  };

  const handleDurationChange = (val: string) => {
    const stripped = val.replace(/^0+(?=\d)/, '');
    setDurationStr(stripped);
    const num = parseInt(stripped, 10);
    if (!isNaN(num) && num >= 5) setDuration(num);
  };

  const handleDurationBlur = () => {
    const num = parseInt(durationStr, 10);
    const fallback = isNaN(num) || num < 5 ? 5 : num;
    setDuration(fallback);
    setDurationStr(String(fallback));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateProject(
      {
        preset,
        width,
        height,
        fps,
        duration,
        backgroundColor,
      },
      projectName.trim() || 'Untitled Motion Project'
    );
    setIsModalOpen(false);
  };

  const formatDate = (isoStr: string) => {
    try {
      const date = new Date(isoStr);
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (e) {
      return 'Recently';
    }
  };

  return (
    <div className="flex-1 bg-[#09090b] text-zinc-100 overflow-y-auto select-none p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Top Branding Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#22242d] pb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-xl shadow-indigo-500/25">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                <span>OpenMot Studio</span>
                <span className="px-2 py-0.5 text-xs bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 rounded-md font-semibold">
                  v2.0 PRO
                </span>
              </h1>
              <p className="text-xs text-zinc-400">
                High-Performance WebGL Motion Design & Animation Suite
              </p>
            </div>
          </div>
        </div>

        {/* Hero Create New Project Button */}
        <button
          onClick={() => setIsModalOpen(true)}
          className="w-full group relative flex flex-col items-center justify-center gap-3 py-12 bg-[#121318] hover:bg-[#16171e] border-2 border-dashed border-[#2e303a] hover:border-indigo-500/70 rounded-2xl cursor-pointer transition-all duration-200 active:scale-[0.99] shadow-inner"
        >
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/30 group-hover:scale-110 transition-transform duration-200">
            <Plus className="w-7 h-7 text-white" />
          </div>
          <div className="text-center">
            <p className="text-base font-bold text-white group-hover:text-indigo-300 transition-colors">Create New Project</p>
            <p className="text-xs text-zinc-500 mt-0.5">Start fresh with a blank canvas</p>
          </div>
        </button>

        {/* Saved Projects Section */}
        <div className="space-y-4 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-indigo-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Saved Motion Projects ({filteredProjects.length})
              </h2>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#121318] text-xs text-zinc-200 rounded-xl border border-[#22242d] pl-9 pr-3 py-1.5 outline-none focus:border-indigo-500/50 transition-colors"
              />
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="bg-[#121318] border border-[#22242d] rounded-2xl p-12 text-center text-zinc-500 space-y-3">
              <Film className="w-10 h-10 mx-auto text-zinc-600" />
              <p className="text-sm font-semibold text-zinc-400">No projects found</p>
              <p className="text-xs text-zinc-600 max-w-sm mx-auto">
                {searchQuery
                  ? `No project matching "${searchQuery}"`
                  : 'Create your first motion design project above to get started!'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProjects.map((proj) => (
                <div
                  key={proj.id}
                  onClick={() => onOpenProject(proj)}
                  className="group bg-[#121318] hover:bg-[#16171e] border border-[#22242d] hover:border-indigo-500/40 rounded-2xl p-5 cursor-pointer transition-all flex flex-col justify-between shadow-lg hover:shadow-indigo-500/10"
                >
                  <div className="space-y-3">
                    {/* Header Badges */}
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 text-[10px] font-mono font-bold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 rounded-md">
                        {proj.canvasConfig.width} x {proj.canvasConfig.height} px
                      </span>
                      <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-mono">
                        <Film className="w-3 h-3 text-purple-400" />
                        <span>{proj.canvasConfig.fps} FPS</span>
                      </div>
                    </div>

                    {/* Project Title & Layer Count */}
                    <div>
                      {editingProjectId === proj.id ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            autoFocus
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveRename(e);
                              if (e.key === 'Escape') setEditingProjectId(null);
                            }}
                            onBlur={handleSaveRename}
                            className="bg-[#1c1e27] text-white text-xs font-bold px-2 py-1 rounded border border-indigo-500 outline-none w-full"
                          />
                        </div>
                      ) : (
                        <div className="flex items-center justify-between group/title">
                          <h3 className="text-base font-bold text-white group-hover:text-indigo-300 transition-colors truncate">
                            {proj.name}
                          </h3>
                          <button
                            onClick={(e) => handleStartRename(e, proj)}
                            className="opacity-0 group-hover/title:opacity-100 p-1 text-zinc-400 hover:text-indigo-300 transition-all cursor-pointer"
                            title="Rename Project"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {proj.layers.length} layers • {proj.canvasConfig.duration}s duration
                      </p>
                    </div>
                  </div>

                  {/* Footer Stats & Actions */}
                  <div className="pt-4 border-t border-[#22242d] mt-4 flex items-center justify-between">
                    <span className="text-[11px] text-zinc-500 flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" />
                      {formatDate(proj.updatedAt)}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => handleStartRename(e, proj)}
                        className="p-1.5 hover:bg-[#22242d] rounded-lg text-zinc-400 hover:text-indigo-300 transition-colors"
                        title="Rename Project"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicateProject(proj.id);
                        }}
                        className="p-1.5 hover:bg-[#22242d] rounded-lg text-zinc-400 hover:text-white transition-colors"
                        title="Duplicate Project"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteProject(proj.id);
                        }}
                        className="p-1.5 hover:bg-[#22242d] rounded-lg text-zinc-400 hover:text-red-400 transition-colors"
                        title="Delete Project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create New Project Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fadeIn">
          <div className="bg-[#121318] border border-[#2e303a] w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-[#22242d] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-indigo-500/20 text-indigo-400">
                  <Monitor className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Create New Motion Project</h3>
                  <p className="text-xs text-zinc-400">Configure canvas resolution & framerate</p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#22242d] text-zinc-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4">
              {/* Project Name */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-300">Project Name</label>
                <input
                  type="text"
                  required
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full bg-[#09090b] text-white text-xs rounded-xl border border-[#2e303a] px-3 py-2 outline-none focus:border-indigo-500/50"
                  placeholder="My Motion Graphic"
                />
              </div>

              {/* Preset Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">Canvas Preset</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'square', label: '1:1 Square', res: '1080 x 1080' },
                    { id: 'landscape', label: '16:9 Landscape', res: '1920 x 1080' },
                    { id: 'portrait', label: '9:16 Story/Reel', res: '1080 x 1920' },
                    { id: 'custom', label: 'Custom Size', res: 'User Defined' },
                  ].map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => handleSelectPreset(p.id as CanvasPreset)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        preset === p.id
                          ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                          : 'bg-[#16171d] border-[#22242d] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">{p.label}</span>
                        {preset === p.id && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                      </div>
                      <p className="text-[10px] font-mono text-zinc-500 mt-1">{p.res}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Width x Height */}
              {preset === 'custom' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-[#16171d] rounded-xl border border-[#22242d]">
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-400">Width (px)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={customWidthStr}
                      onChange={(e) => handleCustomWidthChange(e.target.value)}
                      onBlur={handleCustomWidthBlur}
                      className="w-full bg-[#09090b] text-white font-mono text-xs rounded-lg border border-[#2e303a] px-2 py-1.5 outline-none"
                      placeholder="500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-400">Height (px)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={customHeightStr}
                      onChange={(e) => handleCustomHeightChange(e.target.value)}
                      onBlur={handleCustomHeightBlur}
                      className="w-full bg-[#09090b] text-white font-mono text-xs rounded-lg border border-[#2e303a] px-2 py-1.5 outline-none"
                      placeholder="500"
                    />
                  </div>
                </div>
              )}

              {/* FPS & Duration */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-300">Frame Rate</label>
                  <select
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value) as 24 | 30 | 60)}
                    className="w-full bg-[#09090b] text-white text-xs rounded-xl border border-[#2e303a] p-2 outline-none cursor-pointer"
                  >
                    <option value={24}>24 FPS (Cinematic)</option>
                    <option value={30}>30 FPS (Standard)</option>
                    <option value={60}>60 FPS (Ultra Smooth)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-300">Duration (seconds)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={durationStr}
                    onChange={(e) => handleDurationChange(e.target.value)}
                    onBlur={handleDurationBlur}
                    className="w-full bg-[#09090b] text-white font-mono text-xs rounded-xl border border-[#2e303a] px-3 py-2 outline-none"
                    placeholder="5"
                  />
                </div>
              </div>

              {/* Canvas Background Color */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-300">Background Color</label>
                <div className="flex items-center gap-3 bg-[#16171d] p-2 rounded-xl border border-[#22242d]">
                  <input
                    type="color"
                    value={backgroundColor}
                    onChange={(e) => setBackgroundColor(e.target.value)}
                    className="w-7 h-7 rounded-lg cursor-pointer border-none bg-transparent"
                  />
                  <input
                    type="text"
                    value={backgroundColor}
                    onChange={(e) => setBackgroundColor(e.target.value)}
                    className="flex-1 bg-[#09090b] text-white font-mono text-xs rounded-lg border border-[#2e303a] px-2 py-1 outline-none"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-3 border-t border-[#22242d] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-[#1c1e27] hover:bg-[#252834] text-zinc-300 rounded-xl text-xs font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-indigo-500/30 transition-all active:scale-95 flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Open Motion Studio</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
