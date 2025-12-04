
import React, { useState } from 'react';
import { IShape, ILayer, Theme, IAsset, ISettings } from '../types';
import { Eye, EyeOff, Lock, Unlock, Trash2, Plus, Sparkles, Layers as LayersIcon } from 'lucide-react';
import { generateScientificShape } from '../services/geminiService';

interface LayerPanelProps {
  theme: Theme;
  layers: ILayer[];
  shapes: Record<string, IShape>;
  assets: IAsset[];
  settings: ISettings;
  activeLayerId: string;
  selectedShapeIds: string[];
  onSelectShape: (id: string, multi: boolean) => void;
  onToggleVisible: (id: string, type: 'layer' | 'shape') => void;
  onToggleLock: (id: string, type: 'layer' | 'shape') => void;
  onAddLayer: () => void;
  onDeleteLayer: (id: string) => void;
  onAddShape: (shape: IShape) => void;
}

const LayerPanel: React.FC<LayerPanelProps> = ({
  theme,
  layers,
  shapes,
  assets,
  settings,
  activeLayerId,
  selectedShapeIds,
  onSelectShape,
  onToggleVisible,
  onToggleLock,
  onAddLayer,
  onDeleteLayer,
  onAddShape
}) => {
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  // Theme Classes
  const baseClasses = theme === 'dark' ? "bg-slate-800 border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-800 shadow-sm";
  const aiSectionClasses = theme === 'dark' ? "bg-slate-900/50 border-slate-700" : "bg-slate-50 border-slate-200";
  const inputClasses = theme === 'dark' ? "bg-slate-800 border-slate-600 text-white focus:border-blue-500" : "bg-white border-slate-300 text-slate-900 focus:border-blue-500";
  const headerClasses = theme === 'dark' ? "bg-slate-800 border-slate-700" : "bg-white border-slate-200";
  const itemClasses = theme === 'dark' ? "bg-slate-700/30 border-slate-700" : "bg-slate-50 border-slate-200";
  const activeLayerClasses = theme === 'dark' ? "bg-slate-700" : "bg-blue-50";
  const selectedShapeClasses = theme === 'dark' ? "bg-blue-900/40 text-blue-200" : "bg-blue-100 text-blue-800";
  const hoverShapeClasses = theme === 'dark' ? "hover:bg-slate-700/50" : "hover:bg-slate-100";
  const iconClasses = theme === 'dark' ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900";

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    
    // 1. Check Library First (Priority)
    const normalizedPrompt = prompt.toLowerCase();
    const foundAsset = assets.find(a => a.name.toLowerCase().includes(normalizedPrompt) || normalizedPrompt.includes(a.name.toLowerCase()));
    
    if (foundAsset) {
        // Use Asset
        const newShape: IShape = {
            ...foundAsset.data,
            id: crypto.randomUUID(),
            x: 100, 
            y: 100,
            visible: true,
            locked: false
        };
        onAddShape(newShape);
        setPrompt("");
        return;
    }

    // 2. Fallback to Gemini AI
    setIsGenerating(true);
    try {
      const result = await generateScientificShape(prompt, settings);
      
      const newShape: IShape = {
        id: crypto.randomUUID(),
        type: 'path' as any,
        name: result.name || prompt,
        x: 100, // Default placement
        y: 100,
        d: result.d,
        style: {
          fill: theme === 'dark' ? '#e2e8f0' : '#475569',
          stroke: theme === 'dark' ? '#334155' : '#1e293b',
          strokeWidth: 1,
          opacity: 1
        },
        rotation: 0,
        visible: true,
        locked: false
      };
      
      onAddShape(newShape);
      setPrompt("");
    } catch (e) {
      alert("Failed to generate shape. Check API Key in Settings.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className={`w-72 border-l flex flex-col z-20 transition-colors ${baseClasses}`}>
      
      {/* AI Generator Section */}
      <div className={`p-4 border-b ${aiSectionClasses}`}>
        <h3 className="text-sm font-semibold mb-2 flex items-center text-blue-500">
            <Sparkles size={14} className="mr-2" /> AI Assistant
        </h3>
        <div className="space-y-2">
            <textarea
                className={`w-full border rounded p-2 text-xs outline-none resize-none ${inputClasses}`}
                placeholder="Describe shape (e.g. 'Benzene'). Checks Library first..."
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
            />
            <button
                disabled={isGenerating}
                onClick={handleGenerate}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 rounded transition-colors disabled:opacity-50 flex justify-center items-center shadow-sm"
            >
                {isGenerating ? "Generating..." : "Generate Vector"}
            </button>
        </div>
      </div>

      {/* Layers Header */}
      <div className={`p-3 border-b flex justify-between items-center ${headerClasses}`}>
        <span className="text-sm font-bold flex items-center gap-2">
            <LayersIcon size={14} /> Layers
        </span>
        <button onClick={onAddLayer} className={`p-1 rounded ${iconClasses}`}>
          <Plus size={16} />
        </button>
      </div>

      {/* Layers List */}
      <div className="flex-grow overflow-y-auto p-2 space-y-2">
        {layers.slice().reverse().map((layer) => (
          <div key={layer.id} className={`rounded border overflow-hidden ${itemClasses}`}>
             {/* Layer Header */}
            <div className={`flex items-center px-2 py-1.5 ${activeLayerId === layer.id ? activeLayerClasses : ''}`}>
              <button onClick={() => onToggleVisible(layer.id, 'layer')} className={`${iconClasses} mr-1`}>
                {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
              <button onClick={() => onToggleLock(layer.id, 'layer')} className={`${iconClasses} mr-2`}>
                {layer.locked ? <Lock size={14} /> : <Unlock size={14} />}
              </button>
              <span className="flex-grow text-xs truncate font-medium">{layer.name}</span>
              {layers.length > 1 && (
                  <button onClick={() => onDeleteLayer(layer.id)} className="text-slate-400 hover:text-red-500">
                    <Trash2 size={12} />
                  </button>
              )}
            </div>

            {/* Layer Items (Shapes) */}
            <div className="pl-4 pr-1 py-1 space-y-0.5">
                {layer.shapeIds.slice().reverse().map((shapeId) => {
                    const shape = shapes[shapeId];
                    if (!shape) return null;
                    const isSelected = selectedShapeIds.includes(shapeId);
                    
                    return (
                        <div 
                            key={shapeId}
                            onClick={(e) => {
                                e.stopPropagation();
                                onSelectShape(shapeId, e.ctrlKey || e.metaKey);
                            }}
                            className={`flex items-center px-2 py-1 rounded cursor-pointer group ${isSelected ? selectedShapeClasses : hoverShapeClasses}`}
                        >
                            <button onClick={(e) => {e.stopPropagation(); onToggleVisible(shapeId, 'shape')}} className={`${iconClasses} mr-1 opacity-0 group-hover:opacity-100`}>
                                {shape.visible ? <Eye size={10} /> : <EyeOff size={10} />}
                            </button>
                            <span className="text-[10px] truncate w-full">{shape.name}</span>
                        </div>
                    );
                })}
                {layer.shapeIds.length === 0 && (
                    <div className="text-[10px] text-slate-400 italic pl-2">Empty Layer</div>
                )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default LayerPanel;
