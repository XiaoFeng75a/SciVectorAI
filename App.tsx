
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import Toolbar from './components/Toolbar';
import PropertyBar from './components/PropertyBar';
import LayerPanel from './components/LayerPanel';
import LibraryPanel from './components/LibraryPanel';
import SettingsPanel from './components/SettingsPanel';
import Canvas from './components/Canvas';
import { ToolType, ILayer, IShape, IStyle, Theme, IArtboard, ShapeType, IAsset, ISettings } from './types';
import { performSmartOperation } from './services/geminiService';
import { jsPDF } from 'jspdf';

interface HistoryState {
  shapes: Record<string, IShape>;
  layers: ILayer[];
  selectedShapeIds: string[];
}

const App: React.FC = () => {
  const [theme, setTheme] = useState<Theme>('dark');
  const [activeTool, setActiveTool] = useState<ToolType>(ToolType.SELECT);
  const [selectedShapeIds, setSelectedShapeIds] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  
  // Settings State
  const [settings, setSettings] = useState<ISettings>(() => {
    const saved = localStorage.getItem('scivector_settings');
    return saved ? JSON.parse(saved) : { apiKey: '', modelName: 'gemini-2.5-flash', apiEndpoint: '' };
  });

  // Artboard State
  const [artboard, setArtboard] = useState<IArtboard>({
      width: 800,
      height: 600,
      backgroundColor: '#ffffff'
  });

  // Library Assets
  const [assets, setAssets] = useState<IAsset[]>([]);

  // Canvas Data State
  const [layers, setLayers] = useState<ILayer[]>([
    { id: 'layer-1', name: 'Layer 1', visible: true, locked: false, shapeIds: [] }
  ]);
  const [activeLayerId, setActiveLayerId] = useState<string>('layer-1');
  const [shapes, setShapes] = useState<Record<string, IShape>>({});

  // History State
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // --- Derived State ---
  const activeLayer = layers.find(l => l.id === activeLayerId);
  
  const orderedShapes = useMemo(() => {
    const result: IShape[] = [];
    layers.forEach(layer => {
      layer.shapeIds.forEach(shapeId => {
        if (shapes[shapeId]) result.push(shapes[shapeId]);
      });
    });
    return result;
  }, [layers, shapes]);

  const selectedShapes = selectedShapeIds.map(id => shapes[id]).filter(Boolean);

  // --- History Management ---
  const saveCheckpoint = () => {
      const snapshot: HistoryState = {
          shapes: JSON.parse(JSON.stringify(shapes)),
          layers: JSON.parse(JSON.stringify(layers)),
          selectedShapeIds: [...selectedShapeIds]
      };
      
      const newHistory = history.slice(0, historyIndex + 1);
      newHistory.push(snapshot);
      
      setHistory(newHistory);
      setHistoryIndex(newHistory.length - 1);
  };
  
  const undo = useCallback(() => {
    if (historyIndex >= 0) {
      const stateToRestore = history[historyIndex];
      setShapes(stateToRestore.shapes);
      setLayers(stateToRestore.layers);
      setSelectedShapeIds(stateToRestore.selectedShapeIds);
      setHistoryIndex(prev => prev - 1);
    }
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      const stateToRestore = history[nextIndex];
      if (stateToRestore) {
          setShapes(stateToRestore.shapes);
          setLayers(stateToRestore.layers);
          setSelectedShapeIds(stateToRestore.selectedShapeIds);
          setHistoryIndex(prev => prev + 1);
      }
    }
  }, [history, historyIndex]);

  // Initial history entry
  useEffect(() => {
    if (history.length === 0) {
        const initialState: HistoryState = { shapes, layers, selectedShapeIds };
        setHistory([initialState]);
        setHistoryIndex(0);
    }
  }, []);
  
  // --- Actions ---

  const handleDeleteShapes = useCallback(() => {
      if (selectedShapeIds.length === 0) return;
      saveCheckpoint();

      setShapes(prev => {
          const next = { ...prev };
          selectedShapeIds.forEach(id => delete next[id]);
          return next;
      });

      setLayers(prev => prev.map(layer => ({
          ...layer,
          shapeIds: layer.shapeIds.filter(sid => !selectedShapeIds.includes(sid))
      })));

      setSelectedShapeIds([]);
  }, [selectedShapeIds]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      if (isInput) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          handleDeleteShapes();
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
            redo();
        } else {
            undo();
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
          e.preventDefault();
          redo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'g') {
          e.preventDefault();
          if (e.shiftKey) {
              handleUngroupShapes();
          } else {
              handleGroupShapes();
          }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, selectedShapeIds, shapes, handleDeleteShapes]); 

  const handleSelectTool = (tool: ToolType) => {
    setActiveTool(tool);
  };

  const handleToggleTheme = () => {
      setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const handleSaveSettings = (newSettings: ISettings) => {
      setSettings(newSettings);
      localStorage.setItem('scivector_settings', JSON.stringify(newSettings));
  };

  const handleAddShape = (shape: IShape) => {
    saveCheckpoint();
    const shapeWithDefaults = { ...shape, scaleX: shape.scaleX ?? 1, scaleY: shape.scaleY ?? 1 };
    setShapes(prev => ({ ...prev, [shape.id]: shapeWithDefaults }));
    setLayers(prev => prev.map(l => {
        if (l.id === activeLayerId) {
            return { ...l, shapeIds: [...l.shapeIds, shape.id] };
        }
        return l;
    }));
    setSelectedShapeIds([shape.id]);
    setActiveTool(ToolType.SELECT);
  };

  const handleUpdateShape = (id: string, updates: Partial<IShape>) => {
    setShapes(prev => ({
        ...prev,
        [id]: { ...prev[id], ...updates }
    }));
  };

  const handleUpdateStyle = (newStyle: Partial<IStyle>) => {
    saveCheckpoint();
    selectedShapeIds.forEach(id => {
        setShapes(prev => ({
            ...prev,
            [id]: { ...prev[id], style: { ...prev[id].style, ...newStyle } }
        }));
    });
  };

  const handleUpdateArtboard = (size: Partial<IArtboard>) => {
      setArtboard(prev => ({ ...prev, ...size }));
  };

  const handleToggleVisible = (id: string, type: 'layer' | 'shape') => {
      if (type === 'layer') {
          setLayers(prev => prev.map(l => l.id === id ? { ...l, visible: !l.visible } : l));
      } else {
          handleUpdateShape(id, { visible: !shapes[id].visible });
      }
  };

  const handleToggleLock = (id: string, type: 'layer' | 'shape') => {
      if (type === 'layer') {
          setLayers(prev => prev.map(l => l.id === id ? { ...l, locked: !l.locked } : l));
      } else {
          handleUpdateShape(id, { locked: !shapes[id].locked });
      }
  };

  const handleAddLayer = () => {
      saveCheckpoint();
      const newId = `layer-${Date.now()}`;
      setLayers(prev => [...prev, { id: newId, name: `Layer ${prev.length + 1}`, visible: true, locked: false, shapeIds: [] }]);
      setActiveLayerId(newId);
  };

  const handleDeleteLayer = (id: string) => {
      saveCheckpoint();
      setLayers(prev => prev.filter(l => l.id !== id));
      if (activeLayerId === id && layers.length > 1) {
          setActiveLayerId(layers[0].id);
      }
  };

  const handleGroupShapes = () => {
      if (selectedShapeIds.length < 2) return;
      saveCheckpoint();
      const newGroupId = crypto.randomUUID();
      
      setShapes(prev => {
          const next = { ...prev };
          selectedShapeIds.forEach(id => {
              if (next[id]) {
                  next[id] = { ...next[id], groupId: newGroupId };
              }
          });
          return next;
      });
  };

  const handleUngroupShapes = () => {
      if (selectedShapeIds.length === 0) return;
      saveCheckpoint();
      
      setShapes(prev => {
          const next = { ...prev };
          selectedShapeIds.forEach(id => {
              if (next[id]) {
                  next[id] = { ...next[id], groupId: undefined };
              }
          });
          return next;
      });
  };

  const handleSmartOperation = async (operation: string) => {
      if (selectedShapes.length < 2) return;
      setIsProcessing(true);
      const validShapes = selectedShapes.filter(s => s.d);
      if (validShapes.length < 2) {
          alert("Please select at least 2 Path elements for Boolean operations.");
          setIsProcessing(false);
          return;
      }

      try {
          const pathData = validShapes.map(s => s.d || "");
          const resultD = await performSmartOperation(operation, pathData, settings);

          saveCheckpoint(); 

          const newShape: IShape = {
            id: crypto.randomUUID(),
            type: 'path' as any,
            name: `${operation} Result`,
            x: validShapes[0].x, 
            y: validShapes[0].y,
            d: resultD,
            style: { ...validShapes[0].style, fill: '#10b981' }, 
            rotation: 0,
            visible: true,
            locked: false,
            scaleX: 1, scaleY: 1
          };

          setShapes(prev => ({ ...prev, [newShape.id]: newShape }));
          setLayers(prev => prev.map(l => {
              if (l.id === activeLayerId) {
                  return { ...l, shapeIds: [...l.shapeIds, newShape.id] };
              }
              return l;
          }));
          setSelectedShapeIds([newShape.id]);

      } catch (e) {
          alert("Operation failed. Check API Key in settings.");
      } finally {
          setIsProcessing(false);
      }
  };

  const handleExport = (type: 'svg' | 'pdf') => {
    const svgEl = document.getElementById('main-canvas');
    if (!svgEl) return;

    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    
    const xOffset = 1000;
    const yOffset = 1000;
    
    clone.setAttribute('viewBox', `${xOffset} ${yOffset} ${artboard.width} ${artboard.height}`);
    clone.setAttribute('width', `${artboard.width}`);
    clone.setAttribute('height', `${artboard.height}`);
    clone.style.backgroundColor = '#ffffff'; 

    const artboardBg = clone.getElementById('artboard-bg');
    if (artboardBg) artboardBg.setAttribute('fill', '#ffffff');

    if (type === 'svg') {
        const svgContent = clone.outerHTML;
        const blob = new Blob([svgContent], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'scivector_artboard.svg';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    } else if (type === 'pdf') {
        const img = new Image();
        const svgData = new XMLSerializer().serializeToString(clone);
        img.src = "data:image/svg+xml;base64," + btoa(svgData);
        img.onload = () => {
             const c = document.createElement('canvas');
             c.width = artboard.width;
             c.height = artboard.height;
             const ctx = c.getContext('2d');
             if(ctx) {
                 ctx.fillStyle = '#ffffff';
                 ctx.fillRect(0,0,c.width, c.height);
                 ctx.drawImage(img, 0, 0);
                 const imgData = c.toDataURL('image/png');
                 const pdf = new jsPDF({
                    orientation: artboard.width > artboard.height ? 'l' : 'p',
                    unit: 'px',
                    format: [artboard.width, artboard.height]
                 });
                 pdf.addImage(imgData, 'PNG', 0, 0, artboard.width, artboard.height);
                 pdf.save('scivector_export.pdf');
             }
        };
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
          saveCheckpoint(); 
          const text = ev.target?.result as string;
          const parser = new DOMParser();
          const doc = parser.parseFromString(text, "image/svg+xml");
          
          const newShapes: IShape[] = [];
          const offsetX = 1000 + 50;
          const offsetY = 1000 + 50;

          doc.querySelectorAll('path').forEach((el) => {
              newShapes.push({
                  id: crypto.randomUUID(),
                  type: ShapeType.PATH,
                  name: 'Imported Path',
                  x: offsetX, y: offsetY,
                  d: el.getAttribute('d') || '',
                  style: {
                      fill: el.getAttribute('fill') || 'none',
                      stroke: el.getAttribute('stroke') || '#000',
                      strokeWidth: parseFloat(el.getAttribute('stroke-width') || '1'),
                      opacity: parseFloat(el.getAttribute('opacity') || '1')
                  },
                  rotation: 0,
                  visible: true,
                  locked: false,
                  scaleX: 1, scaleY: 1
              });
          });

          doc.querySelectorAll('rect').forEach((el) => {
             newShapes.push({
                  id: crypto.randomUUID(),
                  type: ShapeType.RECT,
                  name: 'Imported Rect',
                  x: parseFloat(el.getAttribute('x') || '0') + offsetX,
                  y: parseFloat(el.getAttribute('y') || '0') + offsetY,
                  width: parseFloat(el.getAttribute('width') || '10'),
                  height: parseFloat(el.getAttribute('height') || '10'),
                  style: {
                      fill: el.getAttribute('fill') || '#ccc',
                      stroke: el.getAttribute('stroke') || 'none',
                      strokeWidth: 1,
                      opacity: 1
                  },
                  rotation: 0,
                  visible: true,
                  locked: false,
                  scaleX: 1, scaleY: 1
              });
          });

          if (newShapes.length > 0) {
              const newLayerId = `layer-import-${Date.now()}`;
              const shapeIds = newShapes.map(s => s.id);
              const shapeMap: Record<string, IShape> = {};
              newShapes.forEach(s => shapeMap[s.id] = s);

              setShapes(prev => ({ ...prev, ...shapeMap }));
              setLayers(prev => [...prev, {
                  id: newLayerId,
                  name: `Imported ${file.name}`,
                  visible: true,
                  locked: false,
                  shapeIds: shapeIds
              }]);
              setActiveLayerId(newLayerId);
          } else {
              alert("No supported shapes found in SVG (Only path and rect supported currently).");
          }
      };
      reader.readAsText(file);
  };

  const handleImportAsset = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
          const text = ev.target?.result as string;
          const parser = new DOMParser();
          const doc = parser.parseFromString(text, "image/svg+xml");
          
          const path = doc.querySelector('path');
          if (path) {
              const d = path.getAttribute('d');
              if (d) {
                  const newAsset: IAsset = {
                      id: crypto.randomUUID(),
                      name: file.name.replace('.svg', ''),
                      data: {
                          type: ShapeType.PATH,
                          name: file.name.replace('.svg', ''),
                          d: d,
                          style: {
                            fill: path.getAttribute('fill') || '#ccc',
                            stroke: path.getAttribute('stroke') || 'none',
                            strokeWidth: 1,
                            opacity: 1
                          },
                          rotation: 0,
                          scaleX: 1, scaleY: 1
                      }
                  };
                  setAssets(prev => [...prev, newAsset]);
              }
          } else {
              alert("Asset import currently only supports simple SVGs with a single <path> element for simplicity.");
          }
      };
      reader.readAsText(file);
  };

  const handleAddAssetToCanvas = (asset: IAsset) => {
      saveCheckpoint();
      const newShape: IShape = {
          ...asset.data,
          id: crypto.randomUUID(),
          x: 1000 + 100, y: 1000 + 100,
          visible: true,
          locked: false,
          scaleX: 1, scaleY: 1
      };
      setShapes(prev => ({ ...prev, [newShape.id]: newShape }));
      setLayers(prev => prev.map(l => {
          if (l.id === activeLayerId) {
              return { ...l, shapeIds: [...l.shapeIds, newShape.id] };
          }
          return l;
      }));
      setSelectedShapeIds([newShape.id]);
  };

  const handleDeleteAsset = (id: string) => {
      setAssets(prev => prev.filter(a => a.id !== id));
  };

  const handleRenameAsset = (id: string, newName: string) => {
      setAssets(prev => prev.map(a => a.id === id ? { ...a, name: newName } : a));
  };

  return (
    <div className={`flex flex-col h-screen w-screen font-sans transition-colors ${theme === 'dark' ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-900'}`}>
      
      {showSettings && (
        <SettingsPanel 
          theme={theme}
          initialSettings={settings}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      <PropertyBar 
        theme={theme}
        selectedShapes={selectedShapes} 
        artboard={artboard}
        settings={settings}
        onUpdateStyle={handleUpdateStyle}
        onUpdateArtboard={handleUpdateArtboard}
        onSmartOperation={handleSmartOperation}
        onGroupShapes={handleGroupShapes}
        onUngroupShapes={handleUngroupShapes}
        isProcessing={isProcessing}
      />

      <div className="flex flex-grow overflow-hidden">
        <Toolbar 
            activeTool={activeTool} 
            theme={theme}
            showLibrary={showLibrary}
            onSelectTool={handleSelectTool} 
            onExport={handleExport}
            onImport={handleImport}
            onToggleTheme={handleToggleTheme}
            onToggleLibrary={() => setShowLibrary(!showLibrary)}
            onOpenSettings={() => setShowSettings(true)}
        />

        {showLibrary && (
            <LibraryPanel 
                theme={theme}
                assets={assets}
                onAddAssetToCanvas={handleAddAssetToCanvas}
                onImportAsset={handleImportAsset}
                onDeleteAsset={handleDeleteAsset}
                onRenameAsset={handleRenameAsset}
            />
        )}

        <div className={`flex-grow overflow-auto relative ${theme === 'dark' ? 'bg-slate-950' : 'bg-slate-200'}`}>
            <Canvas 
                theme={theme}
                shapes={orderedShapes} 
                artboard={artboard}
                activeTool={activeTool}
                selectedShapeIds={selectedShapeIds}
                onSelectionChange={setSelectedShapeIds}
                onShapeUpdate={handleUpdateShape}
                onAddShape={handleAddShape}
                onRecordHistory={saveCheckpoint}
            />
        </div>

        <LayerPanel 
            theme={theme}
            layers={layers} 
            shapes={shapes}
            assets={assets}
            settings={settings}
            activeLayerId={activeLayerId}
            selectedShapeIds={selectedShapeIds}
            onSelectShape={(id, multi) => setSelectedShapeIds(multi ? [...selectedShapeIds, id] : [id])}
            onToggleVisible={handleToggleVisible}
            onToggleLock={handleToggleLock}
            onAddLayer={handleAddLayer}
            onDeleteLayer={handleDeleteLayer}
            onAddShape={(s) => { saveCheckpoint(); handleAddShape(s); }}
        />
      </div>
    </div>
  );
};

export default App;