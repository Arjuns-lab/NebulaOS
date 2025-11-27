import { LucideIcon } from 'lucide-react';

export enum AppId {
  BROWSER = 'browser',
  CHAT = 'chat',
  NOTES = 'notes',
  STUDIO = 'studio',
  CAMERA = 'camera',
  SETTINGS = 'settings'
}

export enum WidgetType {
  CLOCK = 'clock',
  CALENDAR = 'calendar',
  STICKY = 'sticky'
}

export interface AppConfig {
  id: AppId;
  name: string;
  icon: LucideIcon;
  color: string;
  defaultWidth: number;
  defaultHeight: number;
}

export interface WindowState {
  id: string;
  appId: AppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  isMinimized: boolean;
  isMaximized: boolean;
}

export interface WidgetState {
  id: string;
  type: WidgetType;
  x: number;
  y: number;
  data?: any;
}

export interface SystemState {
  windows: WindowState[];
  widgets: WidgetState[];
  activeWindowId: string | null;
  wallpapers: string[];
  currentWallpaperIndex: number;
  isStartMenuOpen: boolean;
  isVoiceAssistantOpen?: boolean;
  windowTransparency: number;
  isDarkMode: boolean;
}

export type WindowAction = 
  | { type: 'OPEN_APP'; appId: AppId }
  | { type: 'CLOSE_WINDOW'; id: string }
  | { type: 'MINIMIZE_WINDOW'; id: string }
  | { type: 'MAXIMIZE_WINDOW'; id: string }
  | { type: 'FOCUS_WINDOW'; id: string }
  | { type: 'MOVE_WINDOW'; id: string; x: number; y: number }
  | { type: 'RESIZE_WINDOW'; id: string; width: number; height: number }
  | { type: 'TOGGLE_START_MENU' }
  | { type: 'TOGGLE_VOICE_ASSISTANT' }
  | { type: 'SET_VOICE_ASSISTANT_STATE'; isOpen: boolean }
  | { type: 'SET_WINDOW_TRANSPARENCY'; value: number }
  | { type: 'TOGGLE_DARK_MODE' }
  | { type: 'ARRANGE_WINDOWS'; method: 'tile' | 'cascade' }
  | { type: 'ADD_WIDGET'; widgetType: WidgetType; x: number; y: number }
  | { type: 'REMOVE_WIDGET'; id: string }
  | { type: 'MOVE_WIDGET'; id: string; x: number; y: number }
  | { type: 'UPDATE_WIDGET_DATA'; id: string; data: any }
  | { type: 'SET_WALLPAPER'; index: number }
  | { type: 'ADD_WALLPAPER'; url: string };