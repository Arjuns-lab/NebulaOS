import React, { useState, useEffect, useRef } from 'react';
import { WidgetState, WidgetType, WindowAction } from '../../types';
import { X, Plus, Trash2 } from 'lucide-react';

interface WidgetProps {
  widget: WidgetState;
  dispatch: React.Dispatch<WindowAction>;
  isDarkMode: boolean;
}

// --- Clock Widget ---
const ClockWidget: React.FC<{ isDarkMode: boolean }> = ({ isDarkMode }) => {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={`flex flex-col items-center justify-center p-4 rounded-3xl backdrop-blur-md border shadow-lg w-48 h-48 select-none transition-colors ${
        isDarkMode ? 'bg-black/40 border-white/10 text-white' : 'bg-white/40 border-white/40 text-slate-800'
    }`}>
      <div className="text-4xl font-bold tracking-tighter">
        {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
      </div>
      <div className={`text-sm font-medium mt-1 ${isDarkMode ? 'text-white/70' : 'text-slate-600'}`}>
        {time.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}
      </div>
    </div>
  );
};

// --- Calendar Widget ---
const CalendarWidget: React.FC<{ isDarkMode: boolean }> = ({ isDarkMode }) => {
  const date = new Date();
  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const padding = Array.from({ length: firstDay }, (_, i) => i);

  return (
    <div className={`p-4 rounded-3xl backdrop-blur-md border shadow-lg w-56 select-none transition-colors ${
        isDarkMode ? 'bg-slate-900/60 border-white/10 text-white' : 'bg-white/60 border-white/40 text-slate-800'
    }`}>
      <div className="text-center font-bold mb-3 border-b border-current border-opacity-20 pb-2">
        {date.toLocaleDateString([], { month: 'long', year: 'numeric' })}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {['S','M','T','W','T','F','S'].map(d => (
            <div key={d} className="opacity-50 font-medium mb-1">{d}</div>
        ))}
        {padding.map(i => <div key={`pad-${i}`} />)}
        {days.map(d => {
            const isToday = d === date.getDate();
            return (
                <div 
                    key={d} 
                    className={`aspect-square flex items-center justify-center rounded-full ${
                        isToday 
                        ? (isDarkMode ? 'bg-indigo-500 text-white font-bold' : 'bg-blue-500 text-white font-bold') 
                        : 'hover:bg-white/10'
                    }`}
                >
                    {d}
                </div>
            );
        })}
      </div>
    </div>
  );
};

// --- Sticky Note Widget ---
const StickyWidget: React.FC<{ widget: WidgetState; dispatch: React.Dispatch<WindowAction>; isDarkMode: boolean }> = ({ widget, dispatch, isDarkMode }) => {
  const [text, setText] = useState(widget.data?.text || '');

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    // Debounce or just update on blur? Updating on every change for responsiveness, 
    // but in a real app might want to debounce.
    dispatch({
        type: 'UPDATE_WIDGET_DATA',
        id: widget.id,
        data: { text: e.target.value }
    });
  };

  return (
    <div className={`flex flex-col p-3 rounded-2xl shadow-xl w-48 h-48 border transition-colors group ${
        isDarkMode 
        ? 'bg-yellow-400/90 border-yellow-300 text-slate-900' 
        : 'bg-yellow-200/90 border-yellow-100 text-slate-800'
    }`}>
       <div className="h-4 w-full cursor-grab active:cursor-grabbing mb-1 opacity-50 hover:opacity-100 flex justify-end">
         {/* Drag handle area */}
       </div>
       <textarea 
         className="flex-1 bg-transparent border-none outline-none resize-none text-sm font-medium leading-relaxed placeholder-slate-700/50"
         placeholder="Type a note..."
         value={text}
         onChange={handleChange}
         onMouseDown={(e) => e.stopPropagation()} // Allow text selection without dragging
       />
    </div>
  );
};


// --- Main Wrapper ---
const Widget: React.FC<WidgetProps> = ({ widget, dispatch, isDarkMode }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [showControls, setShowControls] = useState(false);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        dispatch({
          type: 'MOVE_WIDGET',
          id: widget.id,
          x: e.clientX - dragOffset.x,
          y: e.clientY - dragOffset.y
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset, dispatch, widget.id]);

  const handleMouseDown = (e: React.MouseEvent) => {
    // Only drag if left click
    if (e.button !== 0) return;
    
    e.stopPropagation(); // Prevent desktop selection clearing
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - widget.x,
      y: e.clientY - widget.y
    });
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // In a real app, maybe show a custom menu. For now, we assume desktop context menu or a delete button.
    // Let's show a delete button on hover/interaction instead.
  };

  const renderContent = () => {
    switch (widget.type) {
      case WidgetType.CLOCK:
        return <ClockWidget isDarkMode={isDarkMode} />;
      case WidgetType.CALENDAR:
        return <CalendarWidget isDarkMode={isDarkMode} />;
      case WidgetType.STICKY:
        return <StickyWidget widget={widget} dispatch={dispatch} isDarkMode={isDarkMode} />;
      default:
        return null;
    }
  };

  return (
    <div
      className={`absolute transition-transform active:scale-[1.02] active:z-50 ${isDragging ? 'cursor-grabbing z-50' : 'cursor-grab z-0 hover:z-20'}`}
      style={{ left: widget.x, top: widget.y }}
      onMouseDown={handleMouseDown}
      onContextMenu={handleContextMenu}
      onMouseEnter={() => setShowControls(true)}
      onMouseLeave={() => setShowControls(false)}
    >
        {/* Delete Control */}
        {showControls && (
            <button 
                onClick={(e) => {
                    e.stopPropagation();
                    dispatch({ type: 'REMOVE_WIDGET', id: widget.id });
                }}
                className="absolute -top-3 -right-3 p-1.5 bg-red-500 text-white rounded-full shadow-md hover:bg-red-600 transition-colors z-50 animate-in fade-in zoom-in duration-200"
                title="Remove Widget"
            >
                <Trash2 size={12} />
            </button>
        )}
        
        {renderContent()}
    </div>
  );
};

export default Widget;
