import React, { useState, useRef } from 'react';
import { SystemState, WindowAction, AppId, WidgetType } from '../../types';
import { APPS } from '../../constants';
import { LayoutGrid, Layers, Monitor, Plus, Clock, Calendar, StickyNote } from 'lucide-react';
import Widget from './Widget';

interface DesktopProps {
  systemState: SystemState;
  dispatch: React.Dispatch<WindowAction>;
}

const Desktop: React.FC<DesktopProps> = ({ systemState, dispatch }) => {
  const [selectedIcon, setSelectedIcon] = useState<AppId | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; isOpen: boolean }>({ x: 0, y: 0, isOpen: false });
  const menuRef = useRef<HTMLDivElement>(null);

  const handleDesktopClick = (e: React.MouseEvent) => {
    // Only clear if not clicking the menu
    if (menuRef.current && menuRef.current.contains(e.target as Node)) {
        return;
    }
    setSelectedIcon(null);
    setContextMenu({ ...contextMenu, isOpen: false });
  };

  const handleIconClick = (e: React.MouseEvent, appId: AppId) => {
    e.stopPropagation();
    setSelectedIcon(appId);
    setContextMenu({ ...contextMenu, isOpen: false });
  };

  const handleIconDoubleClick = (e: React.MouseEvent, appId: AppId) => {
    e.stopPropagation();
    dispatch({ type: 'OPEN_APP', appId });
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({
        x: e.clientX,
        y: e.clientY,
        isOpen: true
    });
    setSelectedIcon(null);
  };

  const handleAddWidget = (type: WidgetType) => {
    dispatch({
        type: 'ADD_WIDGET',
        widgetType: type,
        x: contextMenu.x,
        y: contextMenu.y
    });
    setContextMenu({ ...contextMenu, isOpen: false });
  };

  const menuBg = systemState.isDarkMode ? 'bg-slate-900/90 border-white/10 text-white' : 'bg-white/90 border-slate-200 text-slate-800';
  const itemHover = systemState.isDarkMode ? 'hover:bg-white/10' : 'hover:bg-black/5';

  // Get current wallpaper
  const wallpaperUrl = systemState.wallpapers[systemState.currentWallpaperIndex] || systemState.wallpapers[0];

  return (
    <div
      className="absolute inset-0 bg-cover bg-center transition-all duration-1000 outline-none overflow-hidden"
      style={{ backgroundImage: `url(${wallpaperUrl})` }}
      onClick={handleDesktopClick}
      onContextMenu={handleContextMenu}
    >
      <div className="absolute inset-0 bg-black/20 backdrop-blur-[1px]" />

      {/* Widgets Layer */}
      {systemState.widgets.map(widget => (
        <Widget 
            key={widget.id} 
            widget={widget} 
            dispatch={dispatch} 
            isDarkMode={systemState.isDarkMode} 
        />
      ))}
      
      {/* Desktop Icons */}
      <div className="relative z-10 p-6 grid grid-cols-1 gap-6 w-fit">
        {(Object.values(APPS) as any[]).map((app) => (
          <button
            key={app.id}
            onClick={(e) => handleIconClick(e, app.id)}
            onDoubleClick={(e) => handleIconDoubleClick(e, app.id)}
            onKeyDown={(e) => {
                if(e.key === 'Enter') dispatch({ type: 'OPEN_APP', appId: app.id });
            }}
            className={`group relative flex flex-col items-center gap-2 w-24 p-2 rounded-lg transition-colors border outline-none ${
              selectedIcon === app.id 
                ? 'bg-white/20 border-white/30' 
                : 'hover:bg-white/10 border-transparent'
            }`}
          >
            <div className={`w-14 h-14 rounded-xl flex items-center justify-center shadow-lg transition-transform ${app.color} ${selectedIcon !== app.id ? 'group-hover:scale-105' : ''}`}>
              <app.icon size={28} className="text-white" />
            </div>
            <span 
              className="text-xs font-medium text-white text-center line-clamp-2 leading-tight px-1 rounded-sm"
              style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}
            >
              {app.name}
            </span>

            {/* Tooltip */}
            <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 bg-slate-900/90 text-white text-xs font-medium rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50 border border-white/20 shadow-xl backdrop-blur-sm">
              {app.name}
              {/* Arrow */}
              <div className="absolute top-1/2 -left-1 -translate-y-1/2 border-4 border-transparent border-r-slate-900/90" />
            </div>
          </button>
        ))}
      </div>

      {/* Context Menu */}
      {contextMenu.isOpen && (
        <div 
            ref={menuRef}
            className={`absolute z-50 w-56 rounded-lg shadow-xl border backdrop-blur-md p-1 animate-in fade-in zoom-in-95 duration-100 ${menuBg}`}
            style={{ 
                left: Math.min(contextMenu.x, window.innerWidth - 224), 
                top: Math.min(contextMenu.y, window.innerHeight - 200) 
            }}
        >
            <div className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1.5 opacity-50 select-none`}>Add Widget</div>
            <button 
                onClick={() => handleAddWidget(WidgetType.CLOCK)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors text-left ${itemHover}`}
            >
                <Clock size={14} />
                <span>Clock</span>
            </button>
            <button 
                onClick={() => handleAddWidget(WidgetType.CALENDAR)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors text-left ${itemHover}`}
            >
                <Calendar size={14} />
                <span>Calendar</span>
            </button>
             <button 
                onClick={() => handleAddWidget(WidgetType.STICKY)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors text-left ${itemHover}`}
            >
                <StickyNote size={14} />
                <span>Sticky Note</span>
            </button>

            <div className={`h-px w-full my-1 ${systemState.isDarkMode ? 'bg-white/10' : 'bg-black/10'}`} />

            <div className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1.5 opacity-50 select-none`}>Arrange Windows</div>
            <button 
                onClick={() => dispatch({ type: 'ARRANGE_WINDOWS', method: 'cascade' })}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors text-left ${itemHover}`}
            >
                <Layers size={14} />
                <span>Cascade</span>
            </button>
            <button 
                onClick={() => dispatch({ type: 'ARRANGE_WINDOWS', method: 'tile' })}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors text-left ${itemHover}`}
            >
                <LayoutGrid size={14} />
                <span>Tile</span>
            </button>
            
            <div className={`h-px w-full my-1 ${systemState.isDarkMode ? 'bg-white/10' : 'bg-black/10'}`} />
            
            <button 
                onClick={() => dispatch({ type: 'OPEN_APP', appId: AppId.SETTINGS })}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors text-left ${itemHover}`}
            >
                <Monitor size={14} />
                <span>Display Settings</span>
            </button>
        </div>
      )}
    </div>
  );
};

export default Desktop;