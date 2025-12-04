
import React, { useState, useEffect } from 'react';
import { Theme, ISettings } from '../types';
import { X, Save, Key, Cpu, Globe } from 'lucide-react';

interface SettingsPanelProps {
  theme: Theme;
  initialSettings: ISettings;
  onSave: (settings: ISettings) => void;
  onClose: () => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({ theme, initialSettings, onSave, onClose }) => {
  const [apiKey, setApiKey] = useState(initialSettings.apiKey);
  const [modelName, setModelName] = useState(initialSettings.modelName);
  const [apiEndpoint, setApiEndpoint] = useState(initialSettings.apiEndpoint || '');

  const baseClasses = theme === 'dark' ? "bg-slate-800 text-white border-slate-700" : "bg-white text-slate-900 border-slate-200";
  const inputClasses = theme === 'dark' ? "bg-slate-900 border-slate-600 text-white focus:border-blue-500" : "bg-slate-50 border-slate-300 text-slate-900 focus:border-blue-500";
  const labelClasses = theme === 'dark' ? "text-slate-400" : "text-slate-600";

  const handleSave = () => {
    onSave({ apiKey, modelName, apiEndpoint });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className={`w-96 rounded-lg shadow-xl border p-6 ${baseClasses}`}>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-bold">Settings</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className={`block text-xs font-semibold mb-1 ${labelClasses}`}>
              <div className="flex items-center gap-1">
                <Key size={14} /> API Key
              </div>
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Enter Gemini API Key"
              className={`w-full p-2 rounded text-sm outline-none border transition-colors ${inputClasses}`}
            />
            <p className="text-[10px] mt-1 opacity-60">
              Leave empty to use environment default if configured.
            </p>
          </div>

          <div>
             <label className={`block text-xs font-semibold mb-1 ${labelClasses}`}>
              <div className="flex items-center gap-1">
                <Cpu size={14} /> Model Name
              </div>
            </label>
            <input
              type="text"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              placeholder="gemini-2.5-flash"
              className={`w-full p-2 rounded text-sm outline-none border transition-colors ${inputClasses}`}
            />
          </div>

          <div>
             <label className={`block text-xs font-semibold mb-1 ${labelClasses}`}>
              <div className="flex items-center gap-1">
                <Globe size={14} /> API Base URL
              </div>
            </label>
            <input
              type="text"
              value={apiEndpoint}
              onChange={(e) => setApiEndpoint(e.target.value)}
              placeholder="https://generativelanguage.googleapis.com"
              className={`w-full p-2 rounded text-sm outline-none border transition-colors ${inputClasses}`}
            />
             <p className="text-[10px] mt-1 opacity-60">
              Optional. Use for proxies or alternative endpoints.
            </p>
          </div>
        </div>

        <div className="mt-8 flex justify-end">
          <button
            onClick={handleSave}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded text-sm font-medium flex items-center gap-2 transition-colors"
          >
            <Save size={16} /> Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsPanel;