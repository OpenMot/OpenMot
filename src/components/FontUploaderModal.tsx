import React, { useState, useRef } from 'react';
import { X, Upload, Type, FileText } from 'lucide-react';
import type { LoadedFont } from '../types/motion';
import { loadCustomFont } from '../utils/fonts';

interface FontUploaderModalProps {
  isOpen: boolean;
  onClose: () => void;
  loadedFonts: LoadedFont[];
  onFontLoaded: (font: LoadedFont) => void;
}

export const FontUploaderModal: React.FC<FontUploaderModalProps> = ({
  isOpen,
  onClose,
  loadedFonts,
  onFontLoaded,
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState('OpenMot Custom Motion Design 2026');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setErrorMsg(null);

    try {
      for (let i = 0; i < files.length; i++) {
        const font = await loadCustomFont(files[i]);
        onFontLoaded(font);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error uploading font file');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const customFonts = loadedFonts.filter((f) => f.custom);

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 select-none animate-fadeIn">
      <div className="bg-[#121318] border border-[#2e303a] w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#22242d] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400">
              <Type className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Custom Font Uploader</h3>
              <p className="text-xs text-zinc-400">Upload .ttf, .otf, or .woff files dynamically</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#22242d] text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 flex-1 overflow-y-auto max-h-[70vh]">
          {/* Drag & Drop Upload Zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-[#2e303a] hover:border-purple-500/50 rounded-xl p-6 flex flex-col items-center justify-center gap-3 bg-[#16171d] hover:bg-[#1a1c24] cursor-pointer transition-all group"
          >
            <div className="w-12 h-12 rounded-full bg-purple-500/10 group-hover:bg-purple-500/20 text-purple-400 flex items-center justify-center transition-colors">
              <Upload className="w-6 h-6" />
            </div>
            <div className="text-center">
              <p className="text-xs font-semibold text-zinc-200 group-hover:text-purple-300">
                Click to browse font files
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">Supports TTF, OTF, WOFF, WOFF2</p>
            </div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".ttf,.otf,.woff,.woff2"
              multiple
              className="hidden"
            />
          </div>

          {isUploading && (
            <div className="p-3 bg-purple-500/10 border border-purple-500/30 rounded-lg text-xs text-purple-300 flex items-center gap-2">
              <span className="w-3 h-3 rounded-full border-2 border-purple-400 border-t-transparent animate-spin" />
              <span>Loading FontFace into WebGL canvas engine...</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          {/* Live Preview Text Input */}
          <div className="space-y-1">
            <label className="text-[11px] text-zinc-400 font-medium">Preview Text</label>
            <input
              type="text"
              value={previewText}
              onChange={(e) => setPreviewText(e.target.value)}
              className="w-full bg-[#09090b] text-white text-xs rounded-lg border border-[#2e303a] px-3 py-2 outline-none"
            />
          </div>

          {/* Installed Custom Fonts List */}
          <div className="space-y-2 pt-2">
            <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
              Loaded Custom Fonts ({customFonts.length})
            </h4>

            {customFonts.length === 0 ? (
              <div className="text-xs text-zinc-500 text-center py-4 bg-[#16171d] rounded-lg border border-[#22242d]">
                No custom fonts uploaded yet. Upload a .ttf or .otf file above to use custom typography on PixiJS canvas nodes!
              </div>
            ) : (
              <div className="space-y-2">
                {customFonts.map((font) => (
                  <div
                    key={font.family}
                    className="p-3 bg-[#16171d] rounded-xl border border-[#22242d] space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-purple-300">
                      <div className="flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        <span>{font.family}</span>
                      </div>
                      <span className="text-[10px] text-zinc-500 uppercase font-mono">{font.format}</span>
                    </div>
                    {/* Live Font Sample */}
                    <p
                      style={{ fontFamily: `'${font.family}', sans-serif` }}
                      className="text-base text-white pt-1 truncate"
                    >
                      {previewText}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#22242d] bg-[#16171d] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
