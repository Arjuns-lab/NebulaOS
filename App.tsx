import React, { useReducer, useEffect, useState } from 'react';
import Desktop from './components/os/Desktop';
import Taskbar from './components/os/Taskbar';
import Window from './components/os/Window';
import { AppId, SystemState, WindowAction, WindowState, WidgetState } from './types';
import { APPS, WALLPAPERS } from './constants';
import { useVoiceInput } from './hooks/useVoiceInput';
import { generateText } from './services/geminiService';
import { Mic, MicOff, X } from 'lucide-react';

// App Components
import Browser from './components/apps/Browser';
import Chat from './components/apps/Chat';
import Notes from './components/apps/Notes';
import Studio from './components/apps/Studio';
import Camera from './components/apps/Camera';
import Settings from './components/apps/Settings';

const initialState: SystemState = {
  windows: [],
  widgets: JSON.parse(localStorage.getItem('nebula_widgets') || '[]'),
  activeWindowId: null,
  // Load wallpapers from local storage or default constant
  wallpapers: JSON.parse(localStorage.getItem('nebula_wallpapers') || JSON.stringify(WALLPAPERS)),
  currentWallpaperIndex: parseInt(localStorage.getItem('nebula_wallpaper_index') || '0'),
  isStartMenuOpen: false,
  isVoiceAssistantOpen: false,
  windowTransparency: parseFloat(localStorage.getItem('nebula_transparency') || '0.9'),
  isDarkMode: localStorage.getItem('nebula_dark_mode') !== 'false', // Default to true
};

function systemReducer(state: SystemState, action: WindowAction): SystemState {
  switch (action.type) {
    case 'OPEN_APP': {
      // Check if app is already open
      const existingWindow = state.windows.find(w => w.appId === action.appId);
      if (existingWindow) {
        return {
          ...state,
          activeWindowId: existingWindow.id,
          windows: state.windows.map(w => 
            w.id === existingWindow.id 
              ? { ...w, isMinimized: false, zIndex: Math.max(...state.windows.map(w => w.zIndex), 0) + 1 }
              : w
          )
        };
      }

      const app = APPS[action.appId];
      const newWindow: WindowState = {
        id: crypto.randomUUID(),
        appId: action.appId,
        title: app.name,
        x: 100 + (state.windows.length * 20),
        y: 50 + (state.windows.length * 20),
        width: app.defaultWidth,
        height: app.defaultHeight,
        zIndex: Math.max(...state.windows.map(w => w.zIndex), 0) + 1,
        isMinimized: false,
        isMaximized: false
      };
      
      return {
        ...state,
        windows: [...state.windows, newWindow],
        activeWindowId: newWindow.id,
        isStartMenuOpen: false,
        isVoiceAssistantOpen: false
      };
    }
    case 'CLOSE_WINDOW':
      return {
        ...state,
        windows: state.windows.filter(w => w.id !== action.id),
        activeWindowId: state.activeWindowId === action.id ? null : state.activeWindowId
      };
    case 'MINIMIZE_WINDOW':
      return {
        ...state,
        windows: state.windows.map(w => 
          w.id === action.id ? { ...w, isMinimized: true } : w
        )
      };
    case 'MAXIMIZE_WINDOW':
      return {
        ...state,
        windows: state.windows.map(w => 
          w.id === action.id ? { ...w, isMaximized: !w.isMaximized } : w
        ),
        activeWindowId: action.id
      };
    case 'FOCUS_WINDOW':
      return {
        ...state,
        activeWindowId: action.id,
        windows: state.windows.map(w => 
          w.id === action.id 
            ? { ...w, isMinimized: false, zIndex: Math.max(...state.windows.map(wi => wi.zIndex), 0) + 1 }
            : w
        )
      };
    case 'MOVE_WINDOW':
      return {
        ...state,
        windows: state.windows.map(w => 
          w.id === action.id ? { ...w, x: action.x, y: action.y } : w
        )
      };
    case 'RESIZE_WINDOW':
      return {
        ...state,
        windows: state.windows.map(w => 
          w.id === action.id ? { ...w, width: action.width, height: action.height } : w
        )
      };
    case 'TOGGLE_START_MENU':
      return {
        ...state,
        isStartMenuOpen: !state.isStartMenuOpen,
        isVoiceAssistantOpen: false
      };
    case 'TOGGLE_VOICE_ASSISTANT':
        return {
            ...state,
            isVoiceAssistantOpen: !state.isVoiceAssistantOpen,
            isStartMenuOpen: false
        };
    case 'SET_VOICE_ASSISTANT_STATE':
        return {
            ...state,
            isVoiceAssistantOpen: action.isOpen
        };
    case 'SET_WINDOW_TRANSPARENCY':
      localStorage.setItem('nebula_transparency', action.value.toString());
      return {
        ...state,
        windowTransparency: action.value
      };
    case 'TOGGLE_DARK_MODE':
      const newMode = !state.isDarkMode;
      localStorage.setItem('nebula_dark_mode', String(newMode));
      return {
        ...state,
        isDarkMode: newMode
      };
    case 'ARRANGE_WINDOWS': {
      const { method } = action;
      const screenWidth = window.innerWidth;
      const screenHeight = window.innerHeight;
      const taskbarHeight = 48;
      const workAreaHeight = screenHeight - taskbarHeight;
      const windows = [...state.windows]; // Copy to sort/mutate

      if (method === 'cascade') {
        const offset = 30;
        const startX = 20;
        const startY = 20;
        const newWidth = Math.min(800, screenWidth * 0.6);
        const newHeight = Math.min(600, workAreaHeight * 0.7);

        // Sort by current zIndex to preserve order roughly
        windows.sort((a, b) => a.zIndex - b.zIndex);

        return {
          ...state,
          windows: windows.map((w, index) => ({
            ...w,
            x: startX + (index * offset),
            y: startY + (index * offset),
            width: newWidth,
            height: newHeight,
            isMaximized: false,
            isMinimized: false,
            zIndex: index + 1
          })),
          activeWindowId: windows.length > 0 ? windows[windows.length - 1].id : null
        };
      } else if (method === 'tile') {
        const count = windows.length;
        if (count === 0) return state;

        const cols = Math.ceil(Math.sqrt(count));
        const rows = Math.ceil(count / cols);
        
        const cellWidth = screenWidth / cols;
        const cellHeight = workAreaHeight / rows;

        return {
          ...state,
          windows: windows.map((w, index) => {
            const row = Math.floor(index / cols);
            const col = index % cols;
            return {
              ...w,
              x: col * cellWidth,
              y: row * cellHeight,
              width: cellWidth,
              height: cellHeight,
              isMaximized: false,
              isMinimized: false,
              zIndex: index + 1
            };
          }),
          activeWindowId: windows.length > 0 ? windows[windows.length - 1].id : null
        };
      }
      return state;
    }
    // --- Widget Actions ---
    case 'ADD_WIDGET': {
      const newWidget: WidgetState = {
        id: crypto.randomUUID(),
        type: action.widgetType,
        x: action.x,
        y: action.y,
        data: {}
      };
      return {
        ...state,
        widgets: [...state.widgets, newWidget]
      };
    }
    case 'REMOVE_WIDGET':
      return {
        ...state,
        widgets: state.widgets.filter(w => w.id !== action.id)
      };
    case 'MOVE_WIDGET':
      return {
        ...state,
        widgets: state.widgets.map(w => 
          w.id === action.id ? { ...w, x: action.x, y: action.y } : w
        )
      };
    case 'UPDATE_WIDGET_DATA':
      return {
        ...state,
        widgets: state.widgets.map(w => 
          w.id === action.id ? { ...w, data: { ...w.data, ...action.data } } : w
        )
      };
    // --- Wallpaper Actions ---
    case 'SET_WALLPAPER':
      localStorage.setItem('nebula_wallpaper_index', action.index.toString());
      return {
        ...state,
        currentWallpaperIndex: action.index
      };
    case 'ADD_WALLPAPER':
      const newWallpapers = [...state.wallpapers, action.url];
      localStorage.setItem('nebula_wallpapers', JSON.stringify(newWallpapers));
      // Automatically switch to the new wallpaper
      localStorage.setItem('nebula_wallpaper_index', (newWallpapers.length - 1).toString());
      return {
        ...state,
        wallpapers: newWallpapers,
        currentWallpaperIndex: newWallpapers.length - 1
      };
    default:
      return state;
  }
}

const App: React.FC = () => {
  const [state, dispatch] = useReducer(systemReducer, initialState);
  const { isListening, startListening, stopListening, hasSupport } = useVoiceInput();
  
  // Voice Command Processing
  const [transcript, setTranscript] = useState('');
  const [voiceStatus, setVoiceStatus] = useState<'idle' | 'listening' | 'processing' | 'success' | 'error'>('idle');

  // Handle Voice Assistant Toggle
  useEffect(() => {
    if (state.isVoiceAssistantOpen) {
        setVoiceStatus('listening');
        startListening(async (text) => {
            setTranscript(text);
            setVoiceStatus('processing');
            await processVoiceCommand(text);
        });
    } else {
        stopListening();
        setVoiceStatus('idle');
        setTranscript('');
    }
  }, [state.isVoiceAssistantOpen, startListening, stopListening]);

  const processVoiceCommand = async (command: string) => {
    const lowerCmd = command.toLowerCase();
    
    // Simple Rule-Based matching first for speed
    let actionTaken = false;

    // Open Apps
    if (lowerCmd.includes('open')) {
        Object.values(APPS).forEach(app => {
            if (lowerCmd.includes(app.name.toLowerCase()) || lowerCmd.includes(app.name.toLowerCase().split(' ')[0])) {
                dispatch({ type: 'OPEN_APP', appId: app.id });
                actionTaken = true;
            }
        });
    }
    
    // Window Management
    if (lowerCmd.includes('close window')) {
        if (state.activeWindowId) {
            dispatch({ type: 'CLOSE_WINDOW', id: state.activeWindowId });
            actionTaken = true;
        }
    } else if (lowerCmd.includes('minimize')) {
         if (state.activeWindowId) {
            dispatch({ type: 'MINIMIZE_WINDOW', id: state.activeWindowId });
            actionTaken = true;
        }
    } else if (lowerCmd.includes('tile windows')) {
        dispatch({ type: 'ARRANGE_WINDOWS', method: 'tile' });
        actionTaken = true;
    } else if (lowerCmd.includes('cascade windows')) {
        dispatch({ type: 'ARRANGE_WINDOWS', method: 'cascade' });
        actionTaken = true;
    }

    // System Actions
    if (lowerCmd.includes('dark mode') || lowerCmd.includes('lights off')) {
        if (!state.isDarkMode) dispatch({ type: 'TOGGLE_DARK_MODE' });
        actionTaken = true;
    } else if (lowerCmd.includes('light mode') || lowerCmd.includes('lights on')) {
        if (state.isDarkMode) dispatch({ type: 'TOGGLE_DARK_MODE' });
        actionTaken = true;
    }
    
    // AI Fallback for complex intent
    if (!actionTaken) {
        try {
            const prompt = `Interpret the following user voice command for a web operating system. 
            Command: "${command}"
            Available Actions: OPEN_APP (Browser, Chat, Notes, Studio, Camera, Settings), CLOSE_WINDOW, MINIMIZE, MAXIMIZE, TILE, CASCADE, DARK_MODE, LIGHT_MODE.
            Return ONLY a JSON string like {"action": "OPEN_APP", "target": "browser"} or {"action": "UNKNOWN"}.`;
            
            const aiResponse = await generateText(prompt);
            const jsonStart = aiResponse.indexOf('{');
            const jsonEnd = aiResponse.lastIndexOf('}');
            if (jsonStart !== -1 && jsonEnd !== -1) {
                const parsed = JSON.parse(aiResponse.substring(jsonStart, jsonEnd + 1));
                if (parsed.action === 'OPEN_APP' && parsed.target) {
                    const targetApp = Object.values(APPS).find(a => a.name.toLowerCase().includes(parsed.target.toLowerCase()) || a.id.includes(parsed.target.toLowerCase()));
                    if (targetApp) dispatch({ type: 'OPEN_APP', appId: targetApp.id });
                }
            }
        } catch (e) {
            console.error("Voice command AI processing failed", e);
        }
    }

    setVoiceStatus('success');
    setTimeout(() => {
        dispatch({ type: 'SET_VOICE_ASSISTANT_STATE', isOpen: false });
    }, 1500);
  };

  // Persist widgets
  useEffect(() => {
    localStorage.setItem('nebula_widgets', JSON.stringify(state.widgets));
  }, [state.widgets]);

  // Render content based on AppId
  const renderAppContent = (appId: AppId) => {
    switch (appId) {
      case AppId.BROWSER: return <Browser dispatch={dispatch} />;
      case AppId.CHAT: return <Chat />;
      case AppId.NOTES: return <Notes />;
      case AppId.STUDIO: return <Studio dispatch={dispatch} />;
      case AppId.CAMERA: return <Camera />;
      case AppId.SETTINGS: return <Settings systemState={state} dispatch={dispatch} />;
      default: return <div>App not found</div>;
    }
  };

  return (
    <div className={`h-screen w-screen overflow-hidden relative select-none ${state.isDarkMode ? 'text-white' : 'text-slate-900'}`}>
      <Desktop systemState={state} dispatch={dispatch} />
      
      {/* Start Menu Overlay */}
      {state.isStartMenuOpen && (
        <div 
          className={`absolute bottom-14 left-4 w-64 backdrop-blur-xl border rounded-xl p-4 z-[60] shadow-2xl origin-bottom-left animate-in fade-in slide-in-from-bottom-2 duration-200 ${
            state.isDarkMode 
              ? 'bg-slate-900/90 border-white/10' 
              : 'bg-white/90 border-slate-200'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className={`text-xs font-semibold mb-2 uppercase tracking-wider ${state.isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>All Apps</div>
          <div className="grid grid-cols-1 gap-1">
            {Object.values(APPS).map((app: any) => (
              <button
                key={app.id}
                onClick={() => dispatch({ type: 'OPEN_APP', appId: app.id })}
                className={`flex items-center gap-3 p-2 rounded-lg transition-colors text-left group ${
                  state.isDarkMode ? 'hover:bg-white/10' : 'hover:bg-black/5'
                }`}
              >
                <div className={`p-1.5 rounded-md ${app.color} text-white`}>
                  <app.icon size={16} />
                </div>
                <span className={`text-sm font-medium ${state.isDarkMode ? 'text-slate-200 group-hover:text-white' : 'text-slate-700 group-hover:text-slate-900'}`}>{app.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Voice Assistant Overlay */}
      {state.isVoiceAssistantOpen && (
          <div className="absolute inset-x-0 top-20 z-[70] flex justify-center pointer-events-none">
              <div className={`pointer-events-auto backdrop-blur-2xl border shadow-2xl rounded-2xl p-6 min-w-[320px] max-w-lg flex flex-col items-center animate-in slide-in-from-top-4 duration-300 ${
                  state.isDarkMode ? 'bg-black/80 border-white/10 text-white' : 'bg-white/90 border-slate-200 text-slate-900'
              }`}>
                  <div className={`p-4 rounded-full mb-4 transition-all duration-500 ${
                      voiceStatus === 'listening' ? 'bg-red-500/20 text-red-500 animate-pulse scale-110' : 
                      voiceStatus === 'processing' ? 'bg-blue-500/20 text-blue-500 animate-spin' :
                      voiceStatus === 'success' ? 'bg-green-500/20 text-green-500' : 'bg-slate-500/20 text-slate-500'
                  }`}>
                      {voiceStatus === 'listening' ? <Mic size={32} /> : <MicOff size={32} />}
                  </div>
                  
                  <h3 className="font-semibold text-lg mb-1">
                      {voiceStatus === 'listening' ? "I'm listening..." : 
                       voiceStatus === 'processing' ? "Processing..." : 
                       voiceStatus === 'success' ? "Done!" : "Voice Assistant"}
                  </h3>
                  
                  <p className={`text-center text-sm mb-4 min-h-[1.5em] ${state.isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      {transcript || "Say 'Open Notes' or 'Dark Mode'..."}
                  </p>

                  <button 
                    onClick={() => dispatch({ type: 'SET_VOICE_ASSISTANT_STATE', isOpen: false })}
                    className="absolute top-2 right-2 p-1 hover:bg-white/10 rounded-full transition-colors"
                  >
                      <X size={16} className="opacity-50" />
                  </button>
              </div>
          </div>
      )}

      {/* Windows Layer */}
      {state.windows.map((window) => (
        <Window
          key={window.id}
          window={window}
          dispatch={dispatch}
          isActive={state.activeWindowId === window.id}
          transparency={state.windowTransparency}
          isDarkMode={state.isDarkMode}
        >
          {renderAppContent(window.appId)}
        </Window>
      ))}

      <Taskbar systemState={state} dispatch={dispatch} />
    </div>
  );
};

export default App;