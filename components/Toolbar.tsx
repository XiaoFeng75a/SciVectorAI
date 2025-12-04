
import React, { useRef } from 'react';
import { MousePointer2, PenTool, Square, Circle, Type, Pipette, Download, Upload, Moon, Sun, FileText, BookOpen, Settings, Spline } from 'lucide-react';
import { ToolType, Theme } from '../types';

interface ToolbarProps {
  activeTool: ToolType;
  theme: Theme;
  showLibrary: boolean;
  onSelectTool: (tool: ToolType) => void;
  onExport: (type: 'svg' | 'pdf') => void;
  onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onToggleTheme: () => void;
  onToggleLibrary: () => void;
  onOpenSettings: () => void;
}

const Toolbar: React.FC<ToolbarProps> = ({ 
  activeTool, 
  theme, 
  showLibrary,
  onSelectTool, 
  onExport, 
  onImport, 
  onToggleTheme,
  onToggleLibrary,
  onOpenSettings
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const tools = [
    { type: ToolType.SELECT, icon: <MousePointer2 size={20} />, label: "Select (V)" },
    { type: ToolType.PEN, icon: <PenTool size={20} />, label: "Pen (P)" },
    { type: ToolType.CURVE_PEN, icon: <Spline size={20} />, label: "Curve Pen (C)" },
    { type: ToolType.RECTANGLE, icon: <Square size={20} />, label: "Rectangle (M)" },
    { type: ToolType.CIRCLE, icon: <Circle size={20} />, label: "Circle (L)" },
    { type: ToolType.TEXT, icon: <Type size={20} />, label: "Text (T)" },
    { type: ToolType.EYEDROPPER, icon: <Pipette size={20} />, label: "Eyedropper (I)" },
  ];

  const baseClasses = theme === 'dark' ? "bg-slate-800 border-slate-700" : "bg-white border-slate-200 shadow-sm";
  const btnInactive = theme === 'dark' ? "text-slate-400 hover:bg-slate-700 hover:text-white" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900";
  const btnActive = "bg-blue-600 text-white shadow-lg shadow-blue-900/50";

  return (
    <div className={`w-14 border-r flex flex-col items-center py-4 space-y-4 z-20 ${baseClasses}`}>
      
      {/* Theme Toggle */}
      <button
        onClick={onToggleTheme}
        title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
        className={`p-2 rounded-lg transition-colors ${btnInactive}`}
      >
        {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
      </button>

      <div className={`w-8 h-[1px] ${theme === 'dark' ? 'bg-slate-700' : 'bg-slate-200'}`}></div>

      {/* Tools */}
      {tools.map((tool) => (
        <button
          key={tool.type}
          onClick={() => onSelectTool(tool.type)}
          title={tool.label}
          className={`p-2 rounded-lg transition-colors ${
            activeTool === tool.type ? btnActive : btnInactive
          }`}
        >
          {tool.icon}
        </button>
      ))}

      <div className={`w-8 h-[1px] ${theme === 'dark' ? 'bg-slate-700' : 'bg-slate-200'}`}></div>

      {/* Library Toggle */}
      <button
        onClick={onToggleLibrary}
        title="Toggle Asset Library"
        className={`p-2 rounded-lg transition-colors ${showLibrary ? btnActive : btnInactive}`}
      >
        <BookOpen size={20} />
      </button>

      <div className="flex-grow" />

      {/* Import */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={onImport} 
        accept=".svg" 
        className="hidden" 
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        title="Import SVG to Canvas"
        className={`p-2 rounded-lg transition-colors ${btnInactive}`}
      >
        <Upload size={20} />
      </button>

      {/* Exports */}
      <div className="flex flex-col space-y-2">
        <button
          onClick={() => onExport('pdf')}
          title="Export PDF"
          className={`p-2 rounded-lg transition-colors text-red-400 hover:bg-red-500/10 hover:text-red-500`}
        >
          <FileText size={20} />
        </button>

        <button
          onClick={() => onExport('svg')}
          title="Export SVG"
          className={`p-2 rounded-lg transition-colors text-green-400 hover:bg-green-500/10 hover:text-green-500`}
        >
          <Download size={20} />
        </button>
      </div>

       <div className={`w-8 h-[1px] ${theme === 'dark' ? 'bg-slate-700' : 'bg-slate-200'}`}></div>

       {/* Settings */}
       <button
          onClick={onOpenSettings}
          title="Settings"
          className={`p-2 rounded-lg transition-colors ${btnInactive}`}
       >
         <Settings size={20} />
       </button>
    </div>
  );
};

export default Toolbar;