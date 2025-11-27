import React, { useState } from 'react';
import { Info, Monitor, Cpu, Layers, Moon, Sun, Image as ImageIcon, Plus, Check } from 'lucide-react';
import { WindowAction, SystemState } from '../../types';

interface SettingsProps {
  systemState: SystemState;
  dispatch: React.Dispatch<WindowAction>;
}

const Settings: React.FC<SettingsProps> = ({ systemState, dispatch }) => {
  const { windowTransparency: transparency, isDarkMode, wallpapers, currentWallpaperIndex } = systemState;
  const [customUrl, setCustomUrl] = useState('');

  const handleTransparencyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch({ 
      type: 'SET_WINDOW_TRANSPARENCY', 
      value: parseFloat(e.target.value) 
    });
  };

  const toggleDarkMode = () => {
    dispatch({ type: 'TOGGLE_DARK_MODE' });
  };

  const handleAddWallpaper = (e: React.FormEvent) => {
    e.preventDefault();
    if (customUrl.trim()) {
        dispatch({ type: 'ADD_WALLPAPER', url: customUrl.trim() });
        setCustomUrl('');
    }
  };

  const bgColor = isDarkMode ? 'bg-slate-900/50' : 'bg-slate-50';
  const textColor = isDarkMode ? 'text-white' : 'text-slate-800';
  const cardBg = isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const subTextColor = isDarkMode ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className={`h-full p-6 ${bgColor} ${textColor} transition-colors duration-300 overflow-y-auto custom-scrollbar`}>
        <h2 className="text-2xl font-bold mb-6">Settings</h2>
        
        <div className="space-y-4">
            <div className={`p-4 rounded-xl border shadow-sm flex items-center gap-4 ${cardBg}`}>
                <div className="p-3 bg-blue-100 text-blue-600 rounded-lg">
                    <Info size={24} />
                </div>
                <div>
                    <h3 className="font-semibold">About NebulaOS</h3>
                    <p className={`text-sm ${subTextColor}`}>Version 1.0.0 (Alpha)</p>
                </div>
            </div>

            <div className={`p-4 rounded-xl border shadow-sm flex items-center gap-4 ${cardBg}`}>
                <div className="p-3 bg-purple-100 text-purple-600 rounded-lg">
                    <Cpu size={24} />
                </div>
                <div>
                    <h3 className="font-semibold">System Resources</h3>
                    <p className={`text-sm ${subTextColor}`}>Memory: Optimal</p>
                    <div className="w-32 h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
                        <div className="h-full w-2/3 bg-green-500 rounded-full"></div>
                    </div>
                </div>
            </div>

            {/* Appearance Section */}
            <div className={`p-4 rounded-xl border shadow-sm ${cardBg}`}>
                <div className="flex items-center gap-4 mb-4">
                    <div className="p-3 bg-pink-100 text-pink-600 rounded-lg">
                        <Layers size={24} />
                    </div>
                    <div>
                        <h3 className="font-semibold">Appearance</h3>
                        <p className={`text-sm ${subTextColor}`}>Customize look and feel</p>
                    </div>
                </div>
                
                <div className="space-y-6 px-1">
                    {/* Dark Mode Toggle */}
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                             {isDarkMode ? <Moon size={18} className="text-slate-400" /> : <Sun size={18} className="text-amber-500" />}
                             <span className="text-sm font-medium">Dark Mode</span>
                        </div>
                        <button 
                            onClick={toggleDarkMode}
                            className={`w-12 h-6 rounded-full p-1 transition-colors duration-300 ease-in-out ${isDarkMode ? 'bg-indigo-600' : 'bg-slate-300'}`}
                        >
                            <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-300 ${isDarkMode ? 'translate-x-6' : 'translate-x-0'}`} />
                        </button>
                    </div>

                    {/* Transparency Slider */}
                    <div>
                        <div className="flex justify-between text-sm mb-2">
                            <span>Window Transparency</span>
                            <span>{Math.round(transparency * 100)}%</span>
                        </div>
                        <input 
                            type="range" 
                            min="0.2" 
                            max="1.0" 
                            step="0.05"
                            value={transparency}
                            onChange={handleTransparencyChange}
                            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-pink-600"
                        />
                    </div>
                </div>
            </div>

            {/* Wallpaper Section */}
            <div className={`p-4 rounded-xl border shadow-sm ${cardBg}`}>
                <div className="flex items-center gap-4 mb-4">
                    <div className="p-3 bg-teal-100 text-teal-600 rounded-lg">
                        <ImageIcon size={24} />
                    </div>
                    <div>
                        <h3 className="font-semibold">Wallpaper</h3>
                        <p className={`text-sm ${subTextColor}`}>Choose your desktop background</p>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                    {wallpapers.map((wp, index) => (
                        <button 
                            key={index}
                            onClick={() => dispatch({ type: 'SET_WALLPAPER', index })}
                            className={`relative aspect-video rounded-lg overflow-hidden border-2 transition-all group ${
                                currentWallpaperIndex === index 
                                ? 'border-indigo-500 ring-2 ring-indigo-500/30' 
                                : 'border-transparent hover:border-slate-300'
                            }`}
                        >
                            <img src={wp} alt={`Wallpaper ${index + 1}`} className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                            {currentWallpaperIndex === index && (
                                <div className="absolute inset-0 bg-indigo-500/20 flex items-center justify-center">
                                    <div className="bg-white text-indigo-600 rounded-full p-1 shadow-lg">
                                        <Check size={14} />
                                    </div>
                                </div>
                            )}
                        </button>
                    ))}
                </div>

                <form onSubmit={handleAddWallpaper} className="flex gap-2">
                    <input 
                        type="url" 
                        placeholder="Paste image URL..." 
                        value={customUrl}
                        onChange={(e) => setCustomUrl(e.target.value)}
                        className={`flex-1 px-3 py-2 rounded-lg text-sm outline-none border transition-colors ${
                            isDarkMode 
                            ? 'bg-slate-900 border-slate-700 focus:border-indigo-500 placeholder-slate-600' 
                            : 'bg-slate-50 border-slate-200 focus:border-indigo-500 placeholder-slate-400'
                        }`}
                    />
                    <button 
                        type="submit"
                        disabled={!customUrl.trim()}
                        className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg transition-colors flex items-center gap-2"
                    >
                        <Plus size={16} />
                        <span className="text-xs font-bold uppercase">Add</span>
                    </button>
                </form>
            </div>
        </div>
    </div>
  );
};

export default Settings;