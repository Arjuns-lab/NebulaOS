import React, { useState, useRef, useEffect } from 'react';
import { X, Minus, Square, Maximize2, LayoutTemplate, ArrowLeftToLine, ArrowRightToLine, ArrowUpToLine, ArrowDownToLine } from 'lucide-react';
import { WindowState, WindowAction } from '../../types';
import { APPS } from '../../constants';

interface WindowProps {
  window: WindowState;
  dispatch: React.Dispatch<WindowAction>;
  children: React.ReactNode;
  isActive: boolean;
  transparency?: number;
  isDarkMode?: boolean;
  snapThreshold?: number;
}

interface SnapPreviewState {
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'maximize' | 'left' | 'right' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

const Window: React.FC<WindowProps> = ({ 
  window: windowState, 
  dispatch, 
  children, 
  isActive, 
  transparency = 0.9, 
  isDarkMode = true,
  snapThreshold = 16 // Increased slightly for better usability, though user can override
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [snapPreview, setSnapPreview] = useState<SnapPreviewState | null>(null);
  const snapPreviewRef = useRef<SnapPreviewState | null>(null);
  
  const windowRef = useRef<HTMLDivElement>(null);
  const appConfig = APPS[windowState.appId];

  const handleMouseDown = (e: React.MouseEvent) => {
    if (windowState.isMaximized) return;
    dispatch({ type: 'FOCUS_WINDOW', id: windowState.id });
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - windowState.x,
      y: e.clientY - windowState.y
    });
  };

  const handleClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsClosing(true);
    setTimeout(() => {
        dispatch({ type: 'CLOSE_WINDOW', id: windowState.id });
    }, 200);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        // Move Window
        dispatch({
          type: 'MOVE_WINDOW',
          id: windowState.id,
          x: e.clientX - dragOffset.x,
          y: e.clientY - dragOffset.y
        });

        // Snap Logic
        const screenW = window.innerWidth;
        const screenH = window.innerHeight;
        const taskbarH = 48; // h-12 is 48px
        const workH = screenH - taskbarH;
        
        const { clientX, clientY } = e;
        
        let snap: SnapPreviewState | null = null;
        const T = snapThreshold; // Use the prop for sensitivity

        // Check Corners First (Highest Priority)
        const isTop = clientY < T;
        const isBottom = clientY > workH - T;
        const isLeft = clientX < T;
        const isRight = clientX > screenW - T;

        if (isTop && isLeft) {
            snap = { x: 0, y: 0, width: screenW / 2, height: workH / 2, type: 'top-left' };
        } else if (isTop && isRight) {
            snap = { x: screenW / 2, y: 0, width: screenW / 2, height: workH / 2, type: 'top-right' };
        } else if (isBottom && isLeft) {
            snap = { x: 0, y: workH / 2, width: screenW / 2, height: workH / 2, type: 'bottom-left' };
        } else if (isBottom && isRight) {
            snap = { x: screenW / 2, y: workH / 2, width: screenW / 2, height: workH / 2, type: 'bottom-right' };
        } 
        // Then Check Edges
        else if (isTop) {
            snap = { x: 0, y: 0, width: screenW, height: workH, type: 'maximize' };
        } else if (isLeft) {
            snap = { x: 0, y: 0, width: screenW / 2, height: workH, type: 'left' };
        } else if (isRight) {
            snap = { x: screenW / 2, y: 0, width: screenW / 2, height: workH, type: 'right' };
        }

        // Update Ref and State (only if changed to prevent render thrashing)
        // We compare simple properties to avoid deep equality check overhead
        const prev = snapPreviewRef.current;
        const hasChanged = 
            (snap === null && prev !== null) ||
            (snap !== null && prev === null) ||
            (snap && prev && snap.type !== prev.type);

        if (hasChanged) {
             snapPreviewRef.current = snap;
             setSnapPreview(snap);
        }
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      
      const snap = snapPreviewRef.current;
      if (snap) {
        if (snap.type === 'maximize') {
             dispatch({ type: 'MAXIMIZE_WINDOW', id: windowState.id });
        } else {
             // If minimized/maximized previously, ensure we reset that state implicitly by setting dimensions
             if (windowState.isMaximized) {
                 dispatch({ type: 'MAXIMIZE_WINDOW', id: windowState.id }); // Toggle off
             }
             dispatch({ type: 'MOVE_WINDOW', id: windowState.id, x: snap.x, y: snap.y });
             dispatch({ type: 'RESIZE_WINDOW', id: windowState.id, width: snap.width, height: snap.height });
        }
      }
      
      setSnapPreview(null);
      snapPreviewRef.current = null;
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset, dispatch, windowState.id, windowState.isMaximized, snapThreshold]);

  // Helper to render snap icon
  const getSnapIcon = (type: SnapPreviewState['type']) => {
      switch (type) {
          case 'maximize': return <Maximize2 size={48} className="text-white opacity-80" />;
          case 'left': return <ArrowLeftToLine size={48} className="text-white opacity-80" />;
          case 'right': return <ArrowRightToLine size={48} className="text-white opacity-80" />;
          case 'top-left': return <div className="relative"><ArrowUpToLine size={32} className="absolute -top-4 -left-4" /><ArrowLeftToLine size={32} className="absolute -top-4 -left-4" /></div>; // Composite simplified
          default: return <LayoutTemplate size={48} className="text-white opacity-80" />;
      }
  };

  if (windowState.isMinimized) return null;

  // Theme colors
  const baseColor = isDarkMode ? '15, 23, 42' : '255, 255, 255'; // Slate-900 vs White
  const borderColor = isDarkMode ? (isActive ? 'border-white/40' : 'border-white/10') : (isActive ? 'border-slate-300' : 'border-slate-200');
  const titleBarBgActive = isDarkMode ? 'bg-white/10 border-white/10' : 'bg-slate-100 border-slate-200';
  const titleBarBgInactive = isDarkMode ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-100';
  const titleColor = isDarkMode ? (isActive ? 'text-white/90' : 'text-white/50') : (isActive ? 'text-slate-800' : 'text-slate-500');
  const iconColor = isDarkMode ? (isActive ? 'text-white' : 'text-white/50') : (isActive ? 'text-slate-700' : 'text-slate-400');
  const controlsColor = isDarkMode ? 'text-white/70 hover:text-white hover:bg-white/10' : 'text-slate-500 hover:text-slate-800 hover:bg-black/5';

  const style: React.CSSProperties = {
    ...(windowState.isMaximized
      ? { top: 0, left: 0, width: '100%', height: 'calc(100% - 48px)', transform: 'none' }
      : { top: windowState.y, left: windowState.x, width: windowState.width, height: windowState.height }),
    zIndex: windowState.zIndex,
    backgroundColor: `rgba(${baseColor}, ${transparency})`
  };

  // Dynamic visual states
  let visualStateClass = '';
  let transitionDurationClass = 'duration-300';

  if (isClosing) {
      visualStateClass = 'opacity-0 scale-95 pointer-events-none';
      transitionDurationClass = 'duration-200';
  } else {
      visualStateClass = isActive 
        ? `ring-1 ${isDarkMode ? 'ring-white/20' : 'ring-black/5'} shadow-[0_25px_60px_-12px_rgba(0,0,0,0.6)] scale-[1.01]` 
        : 'shadow-lg scale-100 opacity-[0.96] hover:opacity-100';
  }

  const transitionClass = isDragging 
    ? 'transition-none' 
    : `transition-all ${transitionDurationClass} ease-out`;

  return (
    <>
      {/* Snap Preview Overlay */}
      {snapPreview && (
        <div 
          className="fixed bg-white/10 backdrop-blur-xl border-2 border-white/40 rounded-2xl z-[100] transition-all duration-200 ease-out pointer-events-none flex items-center justify-center shadow-2xl animate-in fade-in zoom-in-95"
          style={{
            left: snapPreview.x + 8, // slight margin
            top: snapPreview.y + 8,
            width: snapPreview.width - 16,
            height: snapPreview.height - 16,
          }}
        >
            <div className="bg-black/20 p-6 rounded-full backdrop-blur-sm shadow-xl animate-bounce">
                {getSnapIcon(snapPreview.type)}
            </div>
        </div>
      )}
      
      {/* Window */}
      <div
        ref={windowRef}
        className={`absolute flex flex-col backdrop-blur-xl border rounded-lg overflow-hidden ${borderColor} ${visualStateClass} ${transitionClass} ${
          isDragging ? 'cursor-grabbing select-none' : ''
        }`}
        style={style}
        // Use onMouseDown for immediate focus responsiveness
        onMouseDown={() => {
            if (!isActive && !isClosing) dispatch({ type: 'FOCUS_WINDOW', id: windowState.id });
        }}
      >
        {/* Title Bar */}
        <div
          className={`h-10 border-b flex items-center justify-between px-3 cursor-grab active:cursor-grabbing select-none transition-colors duration-300 ${
            isActive ? titleBarBgActive : titleBarBgInactive
          }`}
          onMouseDown={handleMouseDown}
        >
          <div className="flex items-center gap-2">
            <appConfig.icon size={16} className={iconColor} />
            <span className={`text-xs font-medium transition-colors ${titleColor}`}>{windowState.title}</span>
          </div>
          <div className="flex items-center gap-2" onMouseDown={(e) => e.stopPropagation()}>
            <button
              onClick={() => dispatch({ type: 'MINIMIZE_WINDOW', id: windowState.id })}
              className={`p-1 rounded transition-colors ${controlsColor}`}
            >
              <Minus size={14} />
            </button>
            <button
              onClick={() => dispatch({ type: 'MAXIMIZE_WINDOW', id: windowState.id })}
              className={`p-1 rounded transition-colors ${controlsColor}`}
            >
              {windowState.isMaximized ? <Square size={12} /> : <Maximize2 size={12} />}
            </button>
            <button
              onClick={handleClose}
              className="p-1 hover:bg-red-500/80 rounded text-current hover:text-white transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className={`flex-1 overflow-auto relative bg-transparent ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
          {children}
        </div>
      </div>
    </>
  );
};

export default Window;