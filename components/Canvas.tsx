
import React, { useRef, useState, useEffect } from 'react';
import { IShape, IStyle, ToolType, ShapeType, Theme, IArtboard } from '../types';

interface CanvasProps {
  theme: Theme;
  shapes: IShape[];
  artboard: IArtboard;
  activeTool: ToolType;
  selectedShapeIds: string[];
  onSelectionChange: (ids: string[]) => void;
  onShapeUpdate: (id: string, updates: Partial<IShape>) => void;
  onAddShape: (shape: IShape) => void;
  onRecordHistory: () => void;
}

interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}

const Canvas: React.FC<CanvasProps> = ({
  theme,
  shapes,
  artboard,
  activeTool,
  selectedShapeIds,
  onSelectionChange,
  onShapeUpdate,
  onAddShape,
  onRecordHistory
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [isDraggingShape, setIsDraggingShape] = useState(false);
  const [currentPathPoints, setCurrentPathPoints] = useState<{ x: number; y: number }[]>([]);
  const [tempShape, setTempShape] = useState<Partial<IShape> | null>(null);
  const [isClosingPath, setIsClosingPath] = useState(false);

  // Marquee Selection State
  const [selectionBox, setSelectionBox] = useState<{ startX: number; startY: number; w: number; h: number } | null>(null);

  // Resize State
  const [resizeHandle, setResizeHandle] = useState<string | null>(null);
  const [selectionBounds, setSelectionBounds] = useState<Rect | null>(null);
  const [initialResizeState, setInitialResizeState] = useState<{
      bounds: Rect;
      mouse: { x: number; y: number };
      shapes: Record<string, IShape>;
  } | null>(null);

  // Large workspace dimensions
  const WORKSPACE_SIZE = 4000;
  const CENTER_OFFSET = 1000;

  // --- Smooth Curve Helper ---
  const getSmoothPath = (points: {x:number, y:number}[], closed: boolean) => {
    if (points.length < 2) return "";
    let d = `M ${points[0].x} ${points[0].y}`;
    
    // Helper to get point at index with clamping/wrapping
    const p = (i: number) => {
        if (closed) return points[(i + points.length) % points.length];
        return points[Math.max(0, Math.min(i, points.length - 1))];
    };

    const tension = 0.2;

    for (let i = 0; i < points.length - 1; i++) {
        const p0 = p(i - 1);
        const p1 = p(i);
        const p2 = p(i + 1);
        const p3 = p(i + 2);

        const cp1x = p1.x + (p2.x - p0.x) * tension;
        const cp1y = p1.y + (p2.y - p0.y) * tension;

        const cp2x = p2.x - (p3.x - p1.x) * tension;
        const cp2y = p2.y - (p3.y - p1.y) * tension;

        d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    
    if (closed) {
        // Connect last point back to first with curve
        const i = points.length - 1;
        const p0 = p(i - 1);
        const p1 = p(i);
        const p2 = p(0);
        const p3 = p(1);
        
        const cp1x = p1.x + (p2.x - p0.x) * tension;
        const cp1y = p1.y + (p2.y - p0.y) * tension;

        const cp2x = p2.x - (p3.x - p1.x) * tension;
        const cp2y = p2.y - (p3.y - p1.y) * tension;
        
        d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y} Z`;
    }

    return d;
  };

  // --- Calculate Selection Bounds ---
  useEffect(() => {
      if (selectedShapeIds.length === 0 || !svgRef.current) {
          setSelectionBounds(null);
          return;
      }

      const timer = setTimeout(() => {
        if(!svgRef.current) return;
        
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        let hasElement = false;

        const svgMatrix = svgRef.current.getScreenCTM();
        if(!svgMatrix) return;
        const inverseMatrix = svgMatrix.inverse();

        selectedShapeIds.forEach(id => {
            const el = document.getElementById(id) as unknown as SVGGraphicsElement;
            if (el && el.getBoundingClientRect) {
                const rect = el.getBoundingClientRect();
                const pts = [
                    { x: rect.left, y: rect.top },
                    { x: rect.right, y: rect.bottom }
                ];

                pts.forEach(p => {
                    let pt = svgRef.current!.createSVGPoint();
                    pt.x = p.x; pt.y = p.y;
                    const svgP = pt.matrixTransform(inverseMatrix);
                    if (svgP.x < minX) minX = svgP.x;
                    if (svgP.y < minY) minY = svgP.y;
                    if (svgP.x > maxX) maxX = svgP.x;
                    if (svgP.y > maxY) maxY = svgP.y;
                });
                hasElement = true;
            }
        });

        if (hasElement && minX !== Infinity) {
            setSelectionBounds({ x: minX, y: minY, w: maxX - minX, h: maxY - minY });
        } else {
             const first = shapes.find(s => s.id === selectedShapeIds[0]);
             if(first) setSelectionBounds({ x: first.x, y: first.y, w: first.width || 0, h: first.height || 0 });
        }
      }, 0);

      return () => clearTimeout(timer);
  }, [selectedShapeIds, shapes]);


  const getMousePos = (e: React.MouseEvent) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    return {
      x: e.clientX - rect.left, 
      y: e.clientY - rect.top,
    };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    const { x, y } = getMousePos(e);
    const target = e.target as Element;
    const isBackground = target.tagName === 'svg' || target.id === 'artboard-bg';

    if (resizeHandle) return;

    // 1. SELECT TOOL
    if (activeTool === ToolType.SELECT) {
        if (isBackground) {
            if (!e.shiftKey) {
                onSelectionChange([]);
            }
            setSelectionBox({ startX: x, startY: y, w: 0, h: 0 });
        }
    }

    // 2. PEN & CURVE PEN TOOL
    else if (activeTool === ToolType.PEN || activeTool === ToolType.CURVE_PEN) {
      if (isClosingPath && currentPathPoints.length > 1) {
          onRecordHistory();
          
          let d = "";
          if (activeTool === ToolType.CURVE_PEN) {
              d = getSmoothPath(currentPathPoints, true);
          } else {
              d = `M ${currentPathPoints.map(p => `${p.x} ${p.y}`).join(' L ')} Z`;
          }

          const newShape: IShape = {
              id: crypto.randomUUID(),
              type: ShapeType.PATH,
              name: activeTool === ToolType.CURVE_PEN ? 'Curve' : 'Path',
              x: 0, y: 0,
              d: d,
              style: {
                  fill: '#3b82f6', 
                  stroke: theme === 'dark' ? '#ffffff' : '#000000',
                  strokeWidth: 2,
                  opacity: 1
              },
              rotation: 0,
              visible: true,
              locked: false,
              scaleX: 1, scaleY: 1
          };
          onAddShape(newShape);
          setCurrentPathPoints([]);
          setIsClosingPath(false);
      } else {
          setCurrentPathPoints([...currentPathPoints, { x, y }]);
      }
    } 
    // 3. SHAPE TOOLS
    else if (activeTool === ToolType.RECTANGLE || activeTool === ToolType.CIRCLE) {
      setDragStart({ x, y });
      setTempShape({
        x, y, width: 0, height: 0,
        type: activeTool === ToolType.RECTANGLE ? ShapeType.RECT : ShapeType.CIRCLE
      });
    } 
    // 4. TEXT TOOL
    else if (activeTool === ToolType.TEXT) {
        const text = prompt("Enter text:", "Label");
        if (text) {
             onRecordHistory();
             const newShape: IShape = {
                id: crypto.randomUUID(),
                type: ShapeType.TEXT,
                name: text,
                x, y,
                text: text,
                style: {
                    fill: theme === 'dark' ? '#ffffff' : '#000000',
                    stroke: 'none',
                    strokeWidth: 0,
                    opacity: 1,
                    fontSize: 24,
                },
                rotation: 0,
                visible: true,
                locked: false,
                scaleX: 1, scaleY: 1
            };
            onAddShape(newShape);
        }
    }
  };

  const handleResizeStart = (e: React.MouseEvent, handle: string) => {
      e.stopPropagation();
      e.preventDefault();
      if (!selectionBounds) return;
      
      onRecordHistory();
      const { x, y } = getMousePos(e);
      setResizeHandle(handle);

      const shapeSnapshot: Record<string, IShape> = {};
      selectedShapeIds.forEach(id => {
          const s = shapes.find(sh => sh.id === id);
          if (s) shapeSnapshot[id] = { ...s };
      });

      setInitialResizeState({
          bounds: { ...selectionBounds },
          mouse: { x, y },
          shapes: shapeSnapshot
      });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const { x, y } = getMousePos(e);

    // --- RESIZING LOGIC ---
    if (resizeHandle && initialResizeState) {
        const { bounds: initB, mouse: initM } = initialResizeState;
        const dx = x - initM.x;
        const dy = y - initM.y;

        let newX = initB.x, newY = initB.y, newW = initB.w, newH = initB.h;

        if (resizeHandle.includes('e')) newW = initB.w + dx;
        if (resizeHandle.includes('w')) { newX = initB.x + dx; newW = initB.w - dx; }
        if (resizeHandle.includes('s')) newH = initB.h + dy;
        if (resizeHandle.includes('n')) { newY = initB.y + dy; newH = initB.h - dy; }

        if (newW < 0) { newX += newW; newW = Math.abs(newW); }
        if (newH < 0) { newY += newH; newH = Math.abs(newH); }

        if (e.shiftKey) {
            const ratio = initB.w / initB.h;
            if (['se','nw','ne','sw'].includes(resizeHandle)) {
                if (newW / newH > ratio) newW = newH * ratio;
                else newH = newW / ratio;
            }
        }

        const scaleX = newW / initB.w;
        const scaleY = newH / initB.h;

        Object.keys(initialResizeState.shapes).forEach(id => {
            const initShape = initialResizeState.shapes[id];
            
            const relX = (initShape.x - initB.x) / initB.w;
            const relY = (initShape.y - initB.y) / initB.h;
            const finalX = newX + (relX * newW);
            const finalY = newY + (relY * newH);

            const updates: Partial<IShape> = { x: finalX, y: finalY };

            if (initShape.type === ShapeType.RECT || initShape.type === ShapeType.CIRCLE) {
                updates.width = (initShape.width || 0) * scaleX;
                updates.height = (initShape.height || 0) * scaleY;
            } 
            else if (initShape.type === ShapeType.PATH) {
                updates.scaleX = (initShape.scaleX || 1) * scaleX;
                updates.scaleY = (initShape.scaleY || 1) * scaleY;
            }
            else if (initShape.type === ShapeType.TEXT) {
                updates.style = { 
                    ...initShape.style, 
                    fontSize: (initShape.style.fontSize || 16) * scaleY 
                };
            }
            onShapeUpdate(id, updates);
        });

        setSelectionBounds({ x: newX, y: newY, w: newW, h: newH });
        return; 
    }

    // --- MARQUEE SELECTION ---
    if (activeTool === ToolType.SELECT && selectionBox) {
        const newW = x - selectionBox.startX;
        const newH = y - selectionBox.startY;
        setSelectionBox(prev => prev ? { ...prev, w: newW, h: newH } : null);
        
        const sbX = newW < 0 ? selectionBox.startX + newW : selectionBox.startX;
        const sbY = newH < 0 ? selectionBox.startY + newH : selectionBox.startY;
        const sbW = Math.abs(newW);
        const sbH = Math.abs(newH);

        const hitIds: string[] = [];
        shapes.forEach(shape => {
            const el = document.getElementById(shape.id);
            if (el && svgRef.current) {
                const shapeRect = el.getBoundingClientRect();
                const svgRect = svgRef.current.getBoundingClientRect();
                const shapeX = shapeRect.left - svgRect.left;
                const shapeY = shapeRect.top - svgRect.top;
                const shapeW = shapeRect.width;
                const shapeH = shapeRect.height;

                if (
                    sbX < shapeX + shapeW &&
                    sbX + sbW > shapeX &&
                    sbY < shapeY + shapeH &&
                    sbY + sbH > shapeY
                ) {
                    hitIds.push(shape.id);
                }
            }
        });
        onSelectionChange(hitIds);
    }

    // --- PEN / CURVE PEN SNAPPING ---
    if ((activeTool === ToolType.PEN || activeTool === ToolType.CURVE_PEN) && currentPathPoints.length > 0) {
        const startPoint = currentPathPoints[0];
        const dist = Math.sqrt(Math.pow(x - startPoint.x, 2) + Math.pow(y - startPoint.y, 2));
        if (dist < 10 && currentPathPoints.length > 2) {
            setIsClosingPath(true);
        } else {
            setIsClosingPath(false);
        }
    }

    // --- SHAPE DRAGGING ---
    if (activeTool === ToolType.SELECT && dragStart && selectedShapeIds.length > 0 && !selectionBox && !resizeHandle) {
        if (!isDraggingShape) setIsDraggingShape(true);
        
        const dx = x - dragStart.x;
        const dy = y - dragStart.y;
        
        selectedShapeIds.forEach(id => {
            const shape = shapes.find(s => s.id === id);
            if (shape && !shape.locked) {
                onShapeUpdate(id, { x: shape.x + dx, y: shape.y + dy });
            }
        });
        setDragStart({ x, y });
    } 
    // --- DRAWING NEW SHAPE ---
    else if (tempShape && dragStart) {
        let w = x - dragStart.x;
        let h = y - dragStart.y;
        if (e.shiftKey) {
            const dim = Math.max(Math.abs(w), Math.abs(h));
            w = (w < 0 ? -1 : 1) * dim;
            h = (h < 0 ? -1 : 1) * dim;
        }
        setTempShape(prev => ({ ...prev, width: w, height: h }));
    }
  };

  const handleMouseUp = () => {
    if (resizeHandle) {
        setResizeHandle(null);
        setInitialResizeState(null);
    }
    if (selectionBox) setSelectionBox(null);
    if (isDraggingShape) setIsDraggingShape(false);

    if (tempShape && dragStart) {
        onRecordHistory(); 
        const w = tempShape.width || 0;
        const h = tempShape.height || 0;
        const finalX = w < 0 ? (tempShape.x || 0) + w : (tempShape.x || 0);
        const finalY = h < 0 ? (tempShape.y || 0) + h : (tempShape.y || 0);
        const finalW = Math.abs(w);
        const finalH = Math.abs(h);

        if (finalW > 2 && finalH > 2) {
             const newShape: IShape = {
                id: crypto.randomUUID(),
                type: tempShape.type as ShapeType,
                name: tempShape.type === ShapeType.RECT ? 'Rectangle' : 'Circle',
                x: finalX,
                y: finalY,
                width: finalW,
                height: finalH,
                style: {
                    fill: '#3b82f6',
                    stroke: '#1e40af',
                    strokeWidth: 2,
                    opacity: 1
                },
                rotation: 0,
                visible: true,
                locked: false,
                scaleX: 1, scaleY: 1
            };
            onAddShape(newShape);
        }
        setTempShape(null);
    }
    
    if (activeTool === ToolType.SELECT) {
        setDragStart(null);
    }
  };

  const handleDoubleClick = () => {
      if ((activeTool === ToolType.PEN || activeTool === ToolType.CURVE_PEN) && currentPathPoints.length > 1) {
           onRecordHistory();
           
           let d = "";
           if (activeTool === ToolType.CURVE_PEN) {
               d = getSmoothPath(currentPathPoints, false);
           } else {
               d = `M ${currentPathPoints.map(p => `${p.x} ${p.y}`).join(' L ')}`;
           }

           const newShape: IShape = {
                id: crypto.randomUUID(),
                type: ShapeType.PATH,
                name: activeTool === ToolType.CURVE_PEN ? 'Curve' : 'Path',
                x: 0, y: 0,
                d: d,
                style: {
                    fill: 'none',
                    stroke: theme === 'dark' ? '#ffffff' : '#000000',
                    strokeWidth: 2,
                    opacity: 1
                },
                rotation: 0,
                visible: true,
                locked: false,
                scaleX: 1, scaleY: 1
            };
            onAddShape(newShape);
            setCurrentPathPoints([]);
            setIsClosingPath(false);
      }
  };

  const handleShapeMouseDown = (e: React.MouseEvent, clickedShape: IShape) => {
      if (activeTool === ToolType.SELECT) {
          e.stopPropagation();
          const { x, y } = getMousePos(e);
          
          if (e.altKey) {
              onRecordHistory();
              const shapeToClone = shapes.find(s => s.id === clickedShape.id);
              if (shapeToClone) {
                  const newId = crypto.randomUUID();
                  const clone: IShape = {
                      ...shapeToClone,
                      id: newId,
                      groupId: undefined,
                      name: `${shapeToClone.name} Copy`,
                  };
                  onAddShape(clone);
                  onSelectionChange([newId]);
                  setDragStart({ x, y });
                  setIsDraggingShape(true);
                  return;
              }
          }

          onRecordHistory();
          setDragStart({ x, y });

          let idsToSelect = [clickedShape.id];
          if (clickedShape.groupId) {
              const groupPeers = shapes.filter(s => s.groupId === clickedShape.groupId).map(s => s.id);
              idsToSelect = groupPeers;
          }

          if (!selectedShapeIds.includes(clickedShape.id)) {
              if (e.shiftKey) {
                  const newSelection = new Set([...selectedShapeIds, ...idsToSelect]);
                  onSelectionChange(Array.from(newSelection));
              } else {
                  onSelectionChange(idsToSelect);
              }
          } else {
              if (e.shiftKey) {
                  const newSelection = selectedShapeIds.filter(id => !idsToSelect.includes(id));
                  onSelectionChange(newSelection);
                  setDragStart(null);
              }
          }
      }
  };

  const renderShape = (shape: IShape) => {
    if (!shape.visible) return null;
    const transform = `translate(${shape.x}, ${shape.y}) scale(${shape.scaleX ?? 1}, ${shape.scaleY ?? 1})`;
    const commonProps = {
        key: shape.id,
        id: shape.id,
        fill: shape.style.fill,
        stroke: shape.style.stroke,
        strokeWidth: shape.style.strokeWidth,
        opacity: shape.style.opacity,
        strokeDasharray: shape.style.strokeDasharray,
        markerEnd: shape.style.markerEnd ? `url(#arrowhead)` : undefined,
        style: { cursor: activeTool === ToolType.SELECT ? 'move' : 'default' },
        onMouseDown: (e: React.MouseEvent) => handleShapeMouseDown(e, shape),
    };

    if (shape.type === ShapeType.RECT) {
        return <rect x={shape.x} y={shape.y} width={shape.width} height={shape.height} {...commonProps} />;
    }
    if (shape.type === ShapeType.CIRCLE) {
        return <ellipse cx={shape.x + (shape.width||0)/2} cy={shape.y + (shape.height||0)/2} rx={(shape.width||0)/2} ry={(shape.height||0)/2} {...commonProps} />;
    }
    if (shape.type === ShapeType.PATH) {
        return <path d={shape.d} transform={transform} {...commonProps} />;
    }
    if (shape.type === ShapeType.TEXT) {
        return (
            <text 
                x={shape.x} 
                y={shape.y} 
                fontSize={shape.style.fontSize} 
                fontFamily="sans-serif"
                {...commonProps} 
                fill={shape.style.fill === 'none' ? 'transparent' : shape.style.fill}
                stroke={shape.style.stroke === 'none' ? 'transparent' : shape.style.stroke}
            >
                {shape.text}
            </text>
        );
    }
    return null;
  };

  const renderResizeHandles = () => {
    if (!selectionBounds || selectedShapeIds.length === 0 || activeTool !== ToolType.SELECT || isDraggingShape) return null;
    const { x, y, w, h } = selectionBounds;
    const handleSize = 8;
    const handleOffset = handleSize / 2;
    const handles = [
        { type: 'nw', cx: x, cy: y },
        { type: 'n', cx: x + w / 2, cy: y },
        { type: 'ne', cx: x + w, cy: y },
        { type: 'e', cx: x + w, cy: y + h / 2 },
        { type: 'se', cx: x + w, cy: y + h },
        { type: 's', cx: x + w / 2, cy: y + h },
        { type: 'sw', cx: x, cy: y + h },
        { type: 'w', cx: x, cy: y + h / 2 },
    ];

    return (
        <g>
            <rect x={x} y={y} width={w} height={h} fill="none" stroke="#3b82f6" strokeWidth="1" pointerEvents="none" />
            {handles.map(h => (
                <rect 
                    key={h.type}
                    x={h.cx - handleOffset}
                    y={h.cy - handleOffset}
                    width={handleSize}
                    height={handleSize}
                    fill="#fff" stroke="#3b82f6" strokeWidth="1"
                    className="cursor-pointer hover:bg-blue-100"
                    style={{ cursor: `${h.type}-resize` }}
                    onMouseDown={(e) => handleResizeStart(e, h.type)}
                />
            ))}
        </g>
    );
  };

  const gridColor = theme === 'dark' ? '#475569' : '#cbd5e1';

  return (
    <div className="relative cursor-crosshair transition-colors" style={{ width: WORKSPACE_SIZE, height: WORKSPACE_SIZE }}>
       <div className="absolute inset-0 pointer-events-none opacity-20" 
            style={{ backgroundImage: `radial-gradient(${gridColor} 1px, transparent 1px)`, backgroundSize: '20px 20px' }} />

       <svg
        ref={svgRef}
        id="main-canvas"
        width={WORKSPACE_SIZE}
        height={WORKSPACE_SIZE}
        viewBox={`0 0 ${WORKSPACE_SIZE} ${WORKSPACE_SIZE}`}
        className="block touch-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onDoubleClick={handleDoubleClick}
      >
        <defs>
            <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                <polygon points="0 0, 10 3.5, 0 7" fill={theme === 'dark' ? '#fff' : '#000'} />
            </marker>
        </defs>

        <rect 
            id="artboard-bg"
            x={CENTER_OFFSET} y={CENTER_OFFSET} width={artboard.width} height={artboard.height} 
            fill={theme === 'dark' ? '#ffffff' : '#ffffff'} 
            filter="drop-shadow(0px 4px 6px rgba(0,0,0,0.3))"
        />

        {shapes.map(renderShape)}

        {tempShape && activeTool === ToolType.RECTANGLE && (
             <rect 
                x={tempShape.width! < 0 ? tempShape.x! + tempShape.width! : tempShape.x}
                y={tempShape.height! < 0 ? tempShape.y! + tempShape.height! : tempShape.y}
                width={Math.abs(tempShape.width!)} height={Math.abs(tempShape.height!)}
                fill="none" stroke="#60a5fa" strokeWidth="1" strokeDasharray="4"
             />
        )}
         {tempShape && activeTool === ToolType.CIRCLE && (
             <ellipse 
                cx={tempShape.x! + tempShape.width!/2} cy={tempShape.y! + tempShape.height!/2}
                rx={Math.abs(tempShape.width!)/2} ry={Math.abs(tempShape.height!)/2}
                fill="none" stroke="#60a5fa" strokeWidth="1" strokeDasharray="4"
             />
        )}

        {/* Render Path Progress */}
        {currentPathPoints.length > 0 && (
            activeTool === ToolType.CURVE_PEN ? (
                <path 
                    d={getSmoothPath(currentPathPoints, false)}
                    fill="none" stroke="#60a5fa" strokeWidth="2"
                />
            ) : (
                <polyline 
                    points={currentPathPoints.map(p => `${p.x},${p.y}`).join(' ')} 
                    fill="none" stroke="#60a5fa" strokeWidth="2"
                />
            )
        )}
        
        {/* Path Points */}
        {currentPathPoints.length > 0 && currentPathPoints.map((p, i) => (
             <circle key={i} cx={p.x} cy={p.y} r="3" fill="#fff" stroke="#3b82f6" />
        ))}
        
        {isClosingPath && currentPathPoints.length > 0 && (
             <circle cx={currentPathPoints[0].x} cy={currentPathPoints[0].y} r="8" fill="none" stroke="#ef4444" strokeWidth="2" />
        )}

        {selectionBox && (
            <rect
                x={selectionBox.w < 0 ? selectionBox.startX + selectionBox.w : selectionBox.startX}
                y={selectionBox.h < 0 ? selectionBox.startY + selectionBox.h : selectionBox.startY}
                width={Math.abs(selectionBox.w)} height={Math.abs(selectionBox.h)}
                fill="rgba(59, 130, 246, 0.1)" stroke="#3b82f6" strokeWidth="1" strokeDasharray="4"
            />
        )}
        {renderResizeHandles()}
      </svg>
    </div>
  );
};

export default Canvas;