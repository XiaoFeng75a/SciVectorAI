
export enum ToolType {
  SELECT = 'SELECT',
  PEN = 'PEN',
  CURVE_PEN = 'CURVE_PEN',
  RECTANGLE = 'RECTANGLE',
  CIRCLE = 'CIRCLE',
  TEXT = 'TEXT',
  EYEDROPPER = 'EYEDROPPER',
}

export enum ShapeType {
  PATH = 'path',
  RECT = 'rect',
  CIRCLE = 'circle',
  TEXT = 'text',
}

export interface IStyle {
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
  strokeDasharray?: string; // "5,5" for dashed
  markerEnd?: string; // "arrow"
  fontSize?: number;
  fontFamily?: string;
}

export interface IShape {
  id: string;
  groupId?: string; // ID linking multiple shapes together
  type: ShapeType;
  name: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  scaleX?: number; // Scaling factor X
  scaleY?: number; // Scaling factor Y
  d?: string; // For paths
  text?: string; // For text elements
  style: IStyle;
  rotation: number;
  visible: boolean;
  locked: boolean;
}

export interface ILayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  shapeIds: string[]; // Order matters (z-index)
}

export interface ICanvasState {
  width: number;
  height: number;
  zoom: number;
  pan: { x: number; y: number };
}

export interface IArtboard {
  width: number;
  height: number;
  backgroundColor: string;
}

export interface IAsset {
  id: string;
  name: string;
  data: Omit<IShape, 'id' | 'x' | 'y' | 'visible' | 'locked'>; // Template data
}

export interface ISettings {
  apiKey: string;
  modelName: string;
  apiEndpoint?: string;
}

export type Theme = 'dark' | 'light';