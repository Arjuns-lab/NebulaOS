import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Image as ImageIcon, Sparkles, Download, Mic, MicOff, Trash2, Clock, ChevronRight, ChevronLeft, Newspaper, ExternalLink, RefreshCw, ListFilter, ArrowUpDown } from 'lucide-react';
import { generateImage, searchWeb } from '../../services/geminiService';
import { useVoiceInput } from '../../hooks/useVoiceInput';
import { WindowAction, AppId } from '../../types';

interface StudioProps {
    dispatch?: React.Dispatch<WindowAction>;
}

interface HistoryItem {
  id: string;
  prompt: string;
  url: string;
  timestamp: number;
}

interface NewsItem {
    title: string;
    source: string;
    url: string;
}

const Studio: React.FC<StudioProps> = ({ dispatch }) => {
  const [prompt, setPrompt] = useState('');
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [sidebarMode, setSidebarMode] = useState<'history' | 'news'>('history');
  
  // History Management State
  const [timeFilter, setTimeFilter] = useState<'all' | 'today' | 'week'>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'longest' | 'shortest'>('newest');

  // News State
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [loadingNews, setLoadingNews] = useState(false);

  const { isListening, startListening, stopListening, hasSupport } = useVoiceInput();

  // Initialize history from localStorage
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('nebula_studio_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Persist history changes
  useEffect(() => {
    localStorage.setItem('nebula_studio_history', JSON.stringify(history));
  }, [history]);

  // Derived History State (Filtered & Sorted)
  const processedHistory = useMemo(() => {
      let result = [...history];

      // Filter by Date
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const weekStart = todayStart - (7 * 24 * 60 * 60 * 1000);

      if (timeFilter === 'today') {
          result = result.filter(item => item.timestamp >= todayStart);
      } else if (timeFilter === 'week') {
          result = result.filter(item => item.timestamp >= weekStart);
      }

      // Sort
      result.sort((a, b) => {
          switch (sortOrder) {
              case 'newest': return b.timestamp - a.timestamp;
              case 'oldest': return a.timestamp - b.timestamp;
              case 'longest': return b.prompt.length - a.prompt.length;
              case 'shortest': return a.prompt.length - b.prompt.length;
              default: return 0;
          }
      });

      return result;
  }, [history, timeFilter, sortOrder]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setLoading(true);
    setGeneratedImage(null);

    try {
      const result = await generateImage(prompt);
      let finalImage = result;
      
      if (!finalImage) {
        // Fallback simulation if model fails or outputs only text
        finalImage = `https://picsum.photos/seed/${encodeURIComponent(prompt)}/800/600`;
      }

      setGeneratedImage(finalImage);

      // Add to history
      const newItem: HistoryItem = {
          id: crypto.randomUUID(),
          prompt: prompt,
          url: finalImage,
          timestamp: Date.now()
      };
      setHistory(prev => [newItem, ...prev]);

    } catch (error) {
       console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchNews = async () => {
      setLoadingNews(true);
      try {
          // Search for latest news headlines
          const result = await searchWeb("Latest global technology and art news headlines");
          
          if (result.sources && result.sources.length > 0) {
              const items: NewsItem[] = result.sources
                .map((s: any) => {
                    if (s.web) {
                        return {
                            title: s.web.title,
                            url: s.web.uri,
                            source: new URL(s.web.uri).hostname.replace('www.', '')
                        };
                    }
                    return null;
                })
                .filter(Boolean) as NewsItem[];
              
              setNewsItems(items);
          }
      } catch (e) {
          console.error("Failed to fetch news", e);
      } finally {
          setLoadingNews(false);
      }
  };

  const handleNewsClick = (url: string) => {
      if (dispatch) {
          // Store intent for browser
          localStorage.setItem('nebula_pending_url', url);
          // Open Browser
          dispatch({ type: 'OPEN_APP', appId: AppId.BROWSER });
          // If browser is already open, it might need a trigger
          window.dispatchEvent(new Event('nebula_check_url'));
      }
  };

  const handleVoiceInput = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening((text) => setPrompt(prev => (prev ? prev + ' ' : '') + text));
    }
  };

  const restoreFromHistory = (item: HistoryItem) => {
      setGeneratedImage(item.url);
      setPrompt(item.prompt);
  };

  const clearHistory = () => {
      if(confirm('Are you sure you want to clear your entire image history?')) {
          setHistory([]);
      }
  };

  const downloadImage = () => {
      if (generatedImage) {
          const link = document.createElement('a');
          link.href = generatedImage;
          link.download = `nebula-imagine-${Date.now()}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
      }
  };

  return (
    <div className="flex h-full bg-zinc-900 text-white overflow-hidden">
      
      {/* Sidebar */}
      <div 
        className={`bg-zinc-950 border-r border-white/10 flex flex-col transition-all duration-300 ${
            showSidebar ? 'w-72' : 'w-0'
        }`}
      >
          {/* Sidebar Header */}
          <div className="flex flex-col border-b border-white/5 bg-zinc-900/50 min-w-[288px]">
              <div className="p-3 flex items-center justify-between">
                  <div className="flex gap-1 p-1 bg-zinc-900 rounded-lg">
                      <button 
                        onClick={() => setSidebarMode('history')}
                        className={`px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-md transition-colors ${
                            sidebarMode === 'history' ? 'bg-zinc-800 text-white shadow' : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                          History
                      </button>
                      <button 
                        onClick={() => {
                            setSidebarMode('news');
                            if (newsItems.length === 0) fetchNews();
                        }}
                        className={`px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-md transition-colors ${
                            sidebarMode === 'news' ? 'bg-zinc-800 text-white shadow' : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                          News
                      </button>
                  </div>
                  
                  {sidebarMode === 'history' && history.length > 0 && (
                      <button 
                        onClick={clearHistory} 
                        className="text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors p-1.5" 
                        title="Clear All History"
                      >
                          <Trash2 size={16} />
                      </button>
                  )}
                  {sidebarMode === 'news' && (
                      <button onClick={fetchNews} className={`text-zinc-600 hover:text-white transition-colors p-1 ${loadingNews ? 'animate-spin' : ''}`} title="Refresh News">
                          <RefreshCw size={14} />
                      </button>
                  )}
              </div>
              
              {/* Filter & Sort Controls (History Mode) */}
              {sidebarMode === 'history' && history.length > 0 && (
                  <div className="px-3 pb-3 flex gap-2">
                      <div className="relative flex-1">
                          <ListFilter size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
                          <select 
                            value={timeFilter}
                            onChange={(e) => setTimeFilter(e.target.value as any)}
                            className="w-full bg-zinc-900 border border-white/10 rounded-md py-1.5 pl-7 pr-2 text-xs text-zinc-300 outline-none focus:border-white/20 appearance-none cursor-pointer hover:bg-zinc-800"
                          >
                              <option value="all">All Time</option>
                              <option value="today">Today</option>
                              <option value="week">Past 7 Days</option>
                          </select>
                      </div>
                      <div className="relative flex-1">
                          <ArrowUpDown size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
                          <select 
                            value={sortOrder}
                            onChange={(e) => setSortOrder(e.target.value as any)}
                            className="w-full bg-zinc-900 border border-white/10 rounded-md py-1.5 pl-7 pr-2 text-xs text-zinc-300 outline-none focus:border-white/20 appearance-none cursor-pointer hover:bg-zinc-800"
                          >
                              <option value="newest">Newest</option>
                              <option value="oldest">Oldest</option>
                              <option value="longest">Longest</option>
                              <option value="shortest">Shortest</option>
                          </select>
                      </div>
                  </div>
              )}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar min-w-[288px]">
              {sidebarMode === 'history' ? (
                  processedHistory.length === 0 ? (
                    <div className="text-center py-8 text-zinc-600 text-xs italic">
                        <ImageIcon size={24} className="mx-auto mb-2 opacity-30" />
                        <p>{history.length === 0 ? "No images generated yet." : "No images match the current filter."}</p>
                    </div>
                  ) : (
                    processedHistory.map(item => (
                        <button 
                            key={item.id}
                            onClick={() => restoreFromHistory(item)}
                            className={`w-full text-left group rounded-xl overflow-hidden border transition-all relative ${
                                generatedImage === item.url 
                                ? 'ring-2 ring-pink-500 border-transparent bg-zinc-900' 
                                : 'border-white/5 bg-white/5 hover:border-white/20 hover:bg-white/10'
                            }`}
                        >
                            <div className="aspect-video w-full bg-black relative overflow-hidden">
                                <img src={item.url} alt="thumbnail" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 opacity-80 group-hover:opacity-100" />
                            </div>
                            <div className="p-2.5">
                                <p className="text-xs text-zinc-300 line-clamp-2 leading-relaxed font-medium">{item.prompt}</p>
                                <p className="text-[10px] text-zinc-600 mt-1.5 font-mono flex items-center gap-1">
                                    <Clock size={10} />
                                    {new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} 
                                    <span className="opacity-50 mx-1">•</span>
                                    {new Date(item.timestamp).toLocaleDateString()}
                                </p>
                            </div>
                        </button>
                    ))
                  )
              ) : (
                  // News Mode
                  loadingNews ? (
                      <div className="flex flex-col items-center justify-center py-10 gap-2">
                          <div className="w-5 h-5 border-2 border-pink-500 border-t-transparent rounded-full animate-spin"></div>
                          <p className="text-xs text-zinc-500">Fetching latest headlines...</p>
                      </div>
                  ) : newsItems.length === 0 ? (
                      <div className="text-center py-8 text-zinc-600 text-xs italic">
                          <Newspaper size={24} className="mx-auto mb-2 opacity-30" />
                          <p>No news found.</p>
                          <button onClick={fetchNews} className="mt-2 text-pink-500 hover:underline">Try Refreshing</button>
                      </div>
                  ) : (
                      <div className="space-y-2">
                          {newsItems.map((item, idx) => (
                              <button 
                                key={idx}
                                onClick={() => handleNewsClick(item.url)}
                                className="w-full text-left p-3 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 hover:border-white/20 transition-all group"
                              >
                                  <h4 className="text-xs font-semibold text-zinc-200 leading-normal mb-1 group-hover:text-white">{item.title}</h4>
                                  <div className="flex items-center justify-between mt-2">
                                      <span className="text-[10px] text-pink-400 font-medium">{item.source}</span>
                                      <ExternalLink size={10} className="text-zinc-600 group-hover:text-zinc-400" />
                                  </div>
                              </button>
                          ))}
                      </div>
                  )
              )}
          </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative">
          
          {/* Sidebar Toggle */}
          <button 
            onClick={() => setShowSidebar(!showSidebar)}
            className="absolute left-2 top-2 z-20 p-1.5 rounded-full bg-black/40 backdrop-blur text-white/50 hover:text-white hover:bg-black/60 transition-colors border border-white/10"
          >
              {showSidebar ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>

          {/* Canvas Area */}
          <div className="flex-1 flex items-center justify-center bg-black/50 p-4 overflow-hidden relative">
            {!generatedImage && !loading && (
              <div className="text-center text-zinc-600 animate-in fade-in zoom-in duration-500">
                <div className="w-20 h-20 bg-zinc-800 rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-xl border border-white/5 rotate-3">
                    <ImageIcon size={40} className="opacity-50" />
                </div>
                <h3 className="text-lg font-medium text-zinc-300 mb-1">Imagine Something</h3>
                <p className="text-sm opacity-60">Describe your vision to generate an image.</p>
              </div>
            )}
            
            {loading && (
                 <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-10 backdrop-blur-sm">
                    <div className="relative mb-6">
                        <Sparkles className="animate-spin text-pink-500 absolute inset-0 m-auto opacity-50 blur-sm" size={48} />
                        <Sparkles className="animate-pulse text-pink-400 relative z-10" size={48} />
                    </div>
                    <p className="text-sm font-medium text-pink-300 animate-pulse tracking-wide">Dreaming up your image...</p>
                 </div>
            )}

            {generatedImage && (
              <div className="relative group max-w-full max-h-full">
                  <img 
                    src={generatedImage} 
                    alt="Generated" 
                    className="max-w-full max-h-[calc(100vh-200px)] object-contain rounded-lg shadow-2xl border border-white/10"
                  />
                  <div className="absolute top-4 right-4 flex gap-2">
                      <button 
                        onClick={downloadImage}
                        className="flex items-center gap-2 px-3 py-2 bg-black/60 hover:bg-black/80 text-white rounded-full backdrop-blur border border-white/20 transition-all hover:scale-105 shadow-lg"
                        title="Download"
                      >
                          <Download size={16} />
                          <span className="text-xs font-bold">Download</span>
                      </button>
                  </div>
              </div>
            )}
          </div>

          {/* Input Area */}
          <div className="p-4 bg-zinc-950 border-t border-white/10 z-10">
            <form onSubmit={handleGenerate} className="flex gap-2 max-w-4xl mx-auto">
                <div className="flex-1 relative group">
                    <input
                        type="text"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="A futuristic city with flying cars, neon lights, cyberpunk style..."
                        className="w-full h-12 bg-zinc-900 border border-zinc-800 rounded-xl pl-4 pr-12 text-sm focus:ring-2 focus:ring-pink-500/50 focus:border-pink-500 outline-none transition-all placeholder-zinc-600 shadow-inner text-zinc-100"
                    />
                     {hasSupport && (
                        <button
                            type="button"
                            onClick={handleVoiceInput}
                            className={`absolute right-2 top-1/2 transform -translate-y-1/2 p-2 rounded-lg transition-colors ${isListening ? 'bg-pink-500/20 text-pink-400 animate-pulse' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`}
                        >
                            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                        </button>
                    )}
                </div>
                <button 
                    type="submit"
                    disabled={loading || !prompt}
                    className="bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white px-8 h-12 rounded-xl text-sm font-bold tracking-wide transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg hover:shadow-pink-500/25 active:scale-95"
                >
                    <Sparkles size={18} className={loading ? 'animate-spin' : ''} />
                    <span>Generate</span>
                </button>
            </form>
          </div>
      </div>
    </div>
  );
};

export default Studio;