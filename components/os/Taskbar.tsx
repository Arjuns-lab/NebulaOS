import React, { useState, useEffect, useRef } from 'react';
import { AppId, SystemState, WindowAction } from '../../types';
import { APPS } from '../../constants';
import { Menu, Wifi, Battery, Command, Search, FileText } from 'lucide-react';
import { fileSystem } from '../../services/fileSystem';

interface TaskbarProps {
  systemState: SystemState;
  dispatch: React.Dispatch<WindowAction>;
}

const Taskbar: React.FC<TaskbarProps> = ({ systemState, dispatch }) => {
  const [time, setTime] = useState(new Date());
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  const { isDarkMode } = systemState;

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Close search if Start Menu opens
  useEffect(() => {
    if (systemState.isStartMenuOpen) {
      setIsSearchOpen(false);
    }
  }, [systemState.isStartMenuOpen]);

  // Handle outside click to close search
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
        if (isSearchOpen && searchRef.current && !searchRef.current.contains(e.target as Node)) {
            // Check if it's the toggle button (we'll add an ID to it)
            const target = e.target as Element;
            if (!target.closest('#taskbar-search-btn')) {
                setIsSearchOpen(false);
            }
        }
    };

    if (isSearchOpen) {
        document.addEventListener('mousedown', handleGlobalClick);
        if (searchInputRef.current) {
            searchInputRef.current.focus();
        }
    }
    return () => document.removeEventListener('mousedown', handleGlobalClick);
  }, [isSearchOpen]);


  const toggleSearch = () => {
      if (systemState.isStartMenuOpen) {
          dispatch({ type: 'TOGGLE_START_MENU' });
      }
      setIsSearchOpen(!isSearchOpen);
      if (!isSearchOpen) setSearchQuery('');
  };

  const handleOpenApp = (appId: AppId) => {
      dispatch({ type: 'OPEN_APP', appId });
      setIsSearchOpen(false);
  };

  // Search Filtering
  const filteredApps = Object.values(APPS).filter(app => 
    app.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  const allFiles = fileSystem.listFiles();
  const filteredFiles = allFiles.filter(file => 
    file.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const openWindows = systemState.windows;
  const activeAppIds = new Set(openWindows.map(w => w.appId));

  const bgClass = isDarkMode ? 'bg-slate-950/80 border-white/10' : 'bg-white/80 border-slate-200';
  const textClass = isDarkMode ? 'text-slate-300' : 'text-slate-600';
  const buttonHover = isDarkMode ? 'hover:bg-white/10 text-white/80' : 'hover:bg-black/5 text-slate-700';
  const activeAppBg = isDarkMode ? 'bg-white/10' : 'bg-black/5';
  const activeIconColor = 'text-indigo-400';
  const inactiveIconColor = isDarkMode ? 'text-slate-400 group-hover:text-slate-200' : 'text-slate-500 group-hover:text-slate-800';
  const systemTrayBg = isDarkMode ? 'bg-white/5 border-white/5 hover:bg-white/10' : 'bg-black/5 border-black/5 hover:bg-black/10';

  return (
    <>
    <div className={`absolute bottom-0 w-full h-12 backdrop-blur-2xl border-t flex items-center justify-between px-4 z-50 transition-colors duration-300 ${bgClass}`}>
      <div className="flex items-center gap-2">
        {/* Start Button */}
        <button
          onClick={() => {
              if(isSearchOpen) setIsSearchOpen(false);
              dispatch({ type: 'TOGGLE_START_MENU' });
          }}
          className={`p-2 rounded-md transition-all duration-300 ${
            systemState.isStartMenuOpen ? 'bg-indigo-600 text-white' : buttonHover
          }`}
        >
          <Command size={20} />
        </button>

        {/* Search Button */}
        <button
          id="taskbar-search-btn"
          onClick={toggleSearch}
          className={`p-2 rounded-md transition-all duration-300 ${
            isSearchOpen ? 'bg-indigo-600 text-white' : buttonHover
          }`}
          title="Search Apps & Files"
        >
          <Search size={20} />
        </button>

        {/* Running Apps Divider */}
        <div className={`h-6 w-px mx-2 ${isDarkMode ? 'bg-white/10' : 'bg-black/10'}`} />

        {/* Pinned / Active Apps */}
        <div className="flex items-center gap-2">
          {(Object.values(APPS) as any[]).map((app) => {
            const isActive = activeAppIds.has(app.id);
            const isFocused = systemState.activeWindowId && 
              systemState.windows.find(w => w.id === systemState.activeWindowId)?.appId === app.id;

            return (
              <button
                key={app.id}
                onClick={() => handleOpenApp(app.id)}
                className={`relative group p-2 rounded-lg transition-all duration-300 flex items-center justify-center ${
                  isFocused ? activeAppBg : (isDarkMode ? 'hover:bg-white/5' : 'hover:bg-black/5')
                }`}
              >
                <div
                  className={`absolute -bottom-1 left-1/2 transform -translate-x-1/2 w-1 h-1 rounded-full bg-indigo-400 transition-opacity ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <app.icon
                  size={20}
                  className={`transition-all duration-300 ${
                    isActive ? activeIconColor : inactiveIconColor
                  }`}
                />
                
                {/* Tooltip */}
                <span className={`absolute -top-12 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap border pointer-events-none text-xs ${
                  isDarkMode 
                    ? 'bg-slate-900 text-white border-white/10' 
                    : 'bg-white text-slate-800 border-slate-200 shadow-md'
                }`}>
                  {app.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* System Tray */}
      <div className={`flex items-center gap-4 text-xs font-medium ${textClass}`}>
        <div className={`flex items-center gap-3 px-3 py-1.5 rounded-full border transition-colors ${systemTrayBg}`}>
          <Wifi size={14} />
          <Battery size={14} />
          <span>100%</span>
        </div>
        <div className="flex flex-col items-end leading-tight min-w-[60px]">
          <span>{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          <span className={`text-[10px] ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>{time.toLocaleDateString()}</span>
        </div>
      </div>
    </div>

    {/* Search Overlay */}
    {isSearchOpen && (
        <div 
            ref={searchRef}
            className={`absolute bottom-14 left-14 w-80 backdrop-blur-xl border rounded-xl p-4 z-[60] shadow-2xl origin-bottom-left animate-in fade-in slide-in-from-bottom-2 duration-200 ${
                isDarkMode ? 'bg-slate-900/95 border-white/10' : 'bg-white/95 border-slate-200'
            }`}
        >
             <div className="relative mb-4">
                 <Search size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? 'text-slate-400': 'text-slate-500'}`} />
                 <input 
                    ref={searchInputRef}
                    type="text" 
                    placeholder="Search apps and files..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`w-full pl-9 pr-4 py-2 rounded-lg text-sm outline-none border transition-all ${
                        isDarkMode 
                        ? 'bg-slate-800 border-slate-700 text-white focus:border-indigo-500 placeholder-slate-500' 
                        : 'bg-slate-100 border-slate-200 text-slate-900 focus:border-indigo-500 placeholder-slate-400'
                    }`}
                    autoFocus
                 />
             </div>

             <div className="max-h-[300px] overflow-y-auto space-y-4 custom-scrollbar pr-1">
                 {/* Apps Section */}
                 {filteredApps.length > 0 && (
                     <div>
                         <div className={`text-[10px] font-bold uppercase tracking-wider mb-2 pl-2 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Apps</div>
                         <div className="space-y-1">
                             {filteredApps.map((app: any) => (
                                 <button
                                    key={app.id}
                                    onClick={() => handleOpenApp(app.id)}
                                    className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors ${isDarkMode ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-slate-100 text-slate-700'}`}
                                 >
                                     <div className={`p-1.5 rounded-md ${app.color} text-white`}>
                                         <app.icon size={14} />
                                     </div>
                                     <span className="text-sm font-medium">{app.name}</span>
                                 </button>
                             ))}
                         </div>
                     </div>
                 )}

                 {/* Files Section */}
                 {filteredFiles.length > 0 && (
                     <div>
                         <div className={`text-[10px] font-bold uppercase tracking-wider mb-2 pl-2 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Files</div>
                         <div className="space-y-1">
                             {filteredFiles.map((file) => (
                                 <button
                                    key={file}
                                    onClick={() => {
                                        // Open Notes by default for files
                                        handleOpenApp(AppId.NOTES); 
                                    }}
                                    className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors ${isDarkMode ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-slate-100 text-slate-700'}`}
                                 >
                                     <div className="p-1.5 rounded-md bg-yellow-500/20 text-yellow-500">
                                         <FileText size={14} />
                                     </div>
                                     <span className="text-sm font-medium truncate">{file}</span>
                                 </button>
                             ))}
                         </div>
                     </div>
                 )}
                 
                 {filteredApps.length === 0 && filteredFiles.length === 0 && (
                     <div className={`text-center py-8 text-sm ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
                         No results found.
                     </div>
                 )}
             </div>
        </div>
    )}
    </>
  );
};

export default Taskbar;