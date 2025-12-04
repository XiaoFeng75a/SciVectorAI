import React, { useRef } from 'react';
import { Theme, IAsset, IShape } from '../types';
import { Plus, Trash2, Edit2, Upload } from 'lucide-react';

interface LibraryPanelProps {
  theme: Theme;
  assets: IAsset[];
  onAddAssetToCanvas: (asset: IAsset) => void;
  onImportAsset: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDeleteAsset: (id: string) => void;
  onRenameAsset: (id: string, newName: string) => void;
}

const LibraryPanel: React.FC<LibraryPanelProps> = ({
  theme,
  assets,
  onAddAssetToCanvas,
  onImportAsset,
  onDeleteAsset,
  onRenameAsset
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const baseClasses = theme === 'dark' ? "bg-slate-900 border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-800 shadow-sm";
  const headerClasses = theme === 'dark' ? "bg-slate-800 border-slate-700" : "bg-slate-50 border-slate-200";
  const cardClasses = theme === 'dark' ? "bg-slate-800 border-slate-700 hover:border-slate-500" : "bg-white border-slate-200 hover:border-blue-300";
  const inputClasses = theme === 'dark' ? "bg-slate-900 border-slate-600 text-white" : "bg-white border-slate-300 text-slate-900";

  return (
    <div className={`w-64 border-r flex flex-col z-10 transition-colors ${baseClasses}`}>
      <div className={`p-3 border-b flex justify-between items-center ${headerClasses}`}>
        <span className="text-sm font-bold">Graphic Library</span>
        <button 
            onClick={() => fileInputRef.current?.click()}
            title="Upload Asset"
            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
        >
          <Upload size={16} />
        </button>
        <input 
            type="file" 
            ref={fileInputRef} 
            onChange={onImportAsset} 
            accept=".svg" 
            className="hidden" 
        />
      </div>

      <div className="flex-grow overflow-y-auto p-2 space-y-2">
        {assets.length === 0 && (
            <div className="text-center p-4 text-xs opacity-50">
                No assets. Upload SVGs to build your library.
            </div>
        )}
        {assets.map((asset) => (
          <div key={asset.id} className={`group relative rounded border p-2 cursor-pointer transition-all ${cardClasses}`}>
            {/* Preview Area - Simplified */}
            <div 
                className="h-20 w-full bg-slate-100 dark:bg-slate-900/50 mb-2 rounded flex items-center justify-center overflow-hidden"
                onClick={() => onAddAssetToCanvas(asset)}
            >
                {asset.data.type === 'path' && (
                    <svg viewBox="0 0 100 100" className="w-full h-full p-2 pointer-events-none">
                         <path d={asset.data.d} fill="none" stroke="currentColor" strokeWidth="2" />
                    </svg>
                )}
                {asset.data.type === 'rect' && <div className="w-8 h-8 border-2 border-current opacity-50" />}
                {asset.data.type === 'circle' && <div className="w-8 h-8 rounded-full border-2 border-current opacity-50" />}
                {asset.data.type === 'text' && <span className="text-xs">Abc</span>}
            </div>

            {/* Info / Actions */}
            <div className="flex items-center justify-between">
                <span className="text-xs font-medium truncate flex-grow" title={asset.name}>{asset.name}</span>
                <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            const newName = prompt("Rename asset:", asset.name);
                            if (newName) onRenameAsset(asset.id, newName);
                        }}
                        className="p-1 hover:text-blue-500"
                    >
                        <Edit2 size={12} />
                    </button>
                    <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            if(confirm("Delete asset?")) onDeleteAsset(asset.id);
                        }}
                        className="p-1 hover:text-red-500"
                    >
                        <Trash2 size={12} />
                    </button>
                </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default LibraryPanel;