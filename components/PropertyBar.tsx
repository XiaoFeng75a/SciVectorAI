
import React from 'react';
import { IStyle, IShape, Theme, IArtboard, ISettings } from '../types';
import { MoveHorizontal, ArrowRight, Wand2, Scissors, Combine, Group, Ungroup } from 'lucide-react';

interface PropertyBarProps {
  theme: Theme;
  selectedShapes: IShape[];
  artboard: IArtboard;
  settings: ISettings;
  onUpdateStyle: (style: Partial<IStyle>) => void;
  onUpdateArtboard: (size: Partial<IArtboard>) => void;
  onSmartOperation: (op: string) => void;
  onGroupShapes: () => void;
  onUngroupShapes: () => void;
  isProcessing: boolean;
}

const PropertyBar: React.FC<PropertyBarProps> = ({ 
  theme, 
  selectedShapes, 
  artboard,
  settings,
  onUpdateStyle, 
  onUpdateArtboard,
  onSmartOperation, 
  onGroupShapes,
  onUngroupShapes,
  isProcessing 
}) => {
  const commonStyle: IStyle = selectedShapes[0]?.style || {
    fill: '#ffffff',
    stroke: '#000000',
    strokeWidth: 1,
    opacity: 1,
    fontSize: 16
  };

  const hasSelection = selectedShapes.length > 0;
  const multipleSelection = selectedShapes.length > 1;
  
  // Check if selection contains a group
  const isGrouped = selectedShapes.some(s => !!s.groupId);
  // Check if we can group (multiple items selected)
  const canGroup = multipleSelection;

  // Theme Classes
  const baseClasses = theme === 'dark' ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-white border-slate-200 text-slate-700 shadow-sm";
  const labelClasses = theme === 'dark' ? "text-slate-400" : "text-slate-500";
  const inputClasses = theme === 'dark' ? "bg-slate-900 border-slate-600 text-white" : "bg-slate-50 border-slate-300 text-slate-900";
  const separatorClasses = theme === 'dark' ? "border-slate-700" : "border-slate-200";
  const btnClasses = theme === 'dark' ? "bg-slate-700 hover:bg-slate-600" : "bg-slate-100 hover:bg-slate-200";
  const btnActiveClasses = "bg-blue-600 text-white hover:bg-blue-700";

  // Artboard Settings (No Selection)
  if (!hasSelection) {
    return (
      <div className={`h-14 flex-none border-b flex items-center px-4 text-xs ${baseClasses} transition-colors`}>
        <span className={`font-semibold mr-4 ${labelClasses}`}>Artboard</span>
        
        <div className="flex items-center space-x-2">
            <label className={labelClasses}>W:</label>
            <input 
                type="number" 
                value={artboard.width}
                onChange={(e) => onUpdateArtboard({ width: parseInt(e.target.value) })}
                className={`w-16 rounded px-2 py-1 border ${inputClasses}`}
            />
            
            <label className={labelClasses}>H:</label>
            <input 
                type="number" 
                value={artboard.height}
                onChange={(e) => onUpdateArtboard({ height: parseInt(e.target.value) })}
                className={`w-16 rounded px-2 py-1 border ${inputClasses}`}
            />
            <span className={labelClasses}>px</span>
        </div>
      </div>
    );
  }

  // Shape Properties
  return (
    <div className={`h-14 flex-none border-b flex items-center px-4 space-x-4 overflow-x-auto z-10 ${baseClasses} transition-colors`}>
      
      {/* Grouping Controls */}
      <div className={`flex items-center space-x-2 border-r pr-4 ${separatorClasses}`}>
        {canGroup && (
             <button
                onClick={onGroupShapes}
                className={`p-1.5 rounded flex items-center gap-1 ${btnClasses}`}
                title="Group Selected Objects (Ctrl+G)"
            >
                <Group size={16} />
                <span className="hidden lg:inline text-[10px] font-medium">Group</span>
            </button>
        )}
        {isGrouped && (
            <button
                onClick={onUngroupShapes}
                className={`p-1.5 rounded flex items-center gap-1 ${btnClasses}`}
                title="Ungroup Objects (Ctrl+Shift+G)"
            >
                <Ungroup size={16} />
                <span className="hidden lg:inline text-[10px] font-medium">Ungroup</span>
            </button>
        )}
        {!canGroup && !isGrouped && (
            <span className="text-[10px] text-slate-500 italic">No Group Actions</span>
        )}
      </div>

      {/* Fill & Stroke */}
      <div className={`flex items-center space-x-2 border-r pr-4 ${separatorClasses}`}>
        <div className="flex flex-col items-center">
          <label className={`text-[10px] ${labelClasses}`}>Fill</label>
          <div className="flex items-center">
             <input
              type="color"
              value={commonStyle.fill}
              onChange={(e) => onUpdateStyle({ fill: e.target.value })}
              className="w-6 h-6 rounded cursor-pointer bg-transparent border-none p-0"
            />
            {commonStyle.fill === 'none' && <span className="text-xs ml-1 text-red-400">X</span>}
          </div>
        </div>

        <div className="flex flex-col items-center">
          <label className={`text-[10px] ${labelClasses}`}>Stroke</label>
           <input
            type="color"
            value={commonStyle.stroke}
            onChange={(e) => onUpdateStyle({ stroke: e.target.value })}
            className="w-6 h-6 rounded cursor-pointer bg-transparent border-none p-0"
          />
        </div>

        <div className="flex flex-col w-16">
          <label className={`text-[10px] ${labelClasses}`}>Width: {commonStyle.strokeWidth}px</label>
          <input
            type="range"
            min="0"
            max="20"
            step="0.5"
            value={commonStyle.strokeWidth}
            onChange={(e) => onUpdateStyle({ strokeWidth: parseFloat(e.target.value) })}
            className="w-full h-1 bg-slate-400 rounded-lg appearance-none cursor-pointer"
          />
        </div>
      </div>

      {/* Path Options */}
      <div className={`flex items-center space-x-2 border-r pr-4 ${separatorClasses}`}>
        <button
          onClick={() => onUpdateStyle({ strokeDasharray: commonStyle.strokeDasharray ? '' : '5,5' })}
          className={`p-1 rounded ${commonStyle.strokeDasharray ? btnActiveClasses : btnClasses}`}
          title="Toggle Dashed Line"
        >
          <MoveHorizontal size={16} />
        </button>
        <button
          onClick={() => onUpdateStyle({ markerEnd: commonStyle.markerEnd ? '' : 'arrow' })}
          className={`p-1 rounded ${commonStyle.markerEnd ? btnActiveClasses : btnClasses}`}
          title="Toggle Arrowhead"
        >
          <ArrowRight size={16} />
        </button>
      </div>

      {/* Text Options */}
      {selectedShapes.some(s => s.type === 'text') && (
        <div className={`flex items-center space-x-2 border-r pr-4 ${separatorClasses}`}>
             <input
              type="number"
              value={commonStyle.fontSize}
              onChange={(e) => onUpdateStyle({ fontSize: parseInt(e.target.value) })}
              className={`w-12 border rounded px-1 text-xs py-1 ${inputClasses}`}
            />
            <span className={`text-xs ${labelClasses}`}>px</span>
        </div>
      )}

      {/* Opacity */}
      <div className={`flex flex-col w-24 border-r pr-4 ${separatorClasses}`}>
        <label className={`text-[10px] ${labelClasses}`}>Opacity: {Math.round(commonStyle.opacity * 100)}%</label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.1"
          value={commonStyle.opacity}
          onChange={(e) => onUpdateStyle({ opacity: parseFloat(e.target.value) })}
          className="w-full h-1 bg-slate-400 rounded-lg appearance-none cursor-pointer"
        />
      </div>

      {/* Smart Operations (Gemini) */}
      <div className="flex items-center space-x-2">
         {multipleSelection && (
             <>
                <button
                    onClick={() => onSmartOperation("union")}
                    disabled={isProcessing}
                    className={`flex items-center space-x-1 px-2 py-1 rounded text-xs transition-colors ${btnClasses} hover:text-blue-500`}
                >
                    <Combine size={14} />
                    <span>Union</span>
                </button>
                 <button
                    onClick={() => onSmartOperation("intersection")}
                    disabled={isProcessing}
                    className={`flex items-center space-x-1 px-2 py-1 rounded text-xs transition-colors ${btnClasses} hover:text-blue-500`}
                >
                    <Scissors size={14} />
                    <span>Intersect</span>
                </button>
             </>
         )}
         {isProcessing && <span className="text-xs text-blue-400 animate-pulse">Processing AI...</span>}
      </div>

    </div>
  );
};

export default PropertyBar;
