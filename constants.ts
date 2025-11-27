import { Globe, MessageSquare, StickyNote, Palette, Camera, Settings } from 'lucide-react';
import { AppConfig, AppId } from './types';

export const WALLPAPERS = [
  "https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=2072&auto=format&fit=crop", // Space
  "https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=2070&auto=format&fit=crop", // Landscape
  "https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=2070&auto=format&fit=crop", // Abstract
  "https://images.unsplash.com/photo-1477346611705-65d1883cee1e?q=80&w=2070&auto=format&fit=crop", // Mountains
  "https://images.unsplash.com/photo-1493246507139-91e8fad9978e?q=80&w=2070&auto=format&fit=crop", // Alpine
  "https://images.unsplash.com/photo-1511447333015-45b65e60f6d5?q=80&w=2055&auto=format&fit=crop", // Aurora
  "https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?q=80&w=2072&auto=format&fit=crop", // Night Sky
];

export const APPS: Record<AppId, AppConfig> = {
  [AppId.BROWSER]: {
    id: AppId.BROWSER,
    name: 'Nebula Web',
    icon: Globe,
    color: 'bg-blue-500',
    defaultWidth: 800,
    defaultHeight: 600
  },
  [AppId.CHAT]: {
    id: AppId.CHAT,
    name: 'AI Assistant',
    icon: MessageSquare,
    color: 'bg-purple-500',
    defaultWidth: 400,
    defaultHeight: 600
  },
  [AppId.NOTES]: {
    id: AppId.NOTES,
    name: 'Smart Notes',
    icon: StickyNote,
    color: 'bg-yellow-500',
    defaultWidth: 500,
    defaultHeight: 500
  },
  [AppId.STUDIO]: {
    id: AppId.STUDIO,
    name: 'Imagine Studio',
    icon: Palette,
    color: 'bg-pink-500',
    defaultWidth: 700,
    defaultHeight: 550
  },
  [AppId.CAMERA]: {
    id: AppId.CAMERA,
    name: 'Camera',
    icon: Camera,
    color: 'bg-green-500',
    defaultWidth: 640,
    defaultHeight: 520
  },
  [AppId.SETTINGS]: {
    id: AppId.SETTINGS,
    name: 'Settings',
    icon: Settings,
    color: 'bg-gray-500',
    defaultWidth: 400,
    defaultHeight: 400
  }
};