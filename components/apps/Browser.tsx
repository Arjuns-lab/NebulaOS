import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Search, ArrowRight, ArrowLeft, Globe, RotateCw, Mic, MicOff, Eye, EyeOff, Shield, X, Trash2, Clock, Plus, Lock, LayoutGrid } from 'lucide-react';
import { searchWeb } from '../../services/geminiService';
import { useVoiceInput } from '../../hooks/useVoiceInput';
import { APPS } from '../../constants';
import { WindowAction, AppId } from '../../types';

interface BrowserProps {
    dispatch?: React.Dispatch<WindowAction>;
}

interface HistoryItem {
  id: string;
  query: string;
  timestamp: number;
}

interface Tab {
  id: string;
  query: string;
  url: string;
  title: string;
  favicon: string | null;
  content: { text: string; sources: any[] } | null;
  loading: boolean;
  timestamp: number;
}

interface Suggestion {
  type: 'history' | 'app' | 'site' | 'search';
  title: string;
  url?: string;
  id?: string;
  appId?: AppId;
}

const POPULAR_SITES = [
    { title: 'Google', url: 'https://google.com' },
    { title: 'YouTube', url: 'https://youtube.com' },
    { title: 'GitHub', url: 'https://github.com' },
    { title: 'Twitter / X', url: 'https://twitter.com' },
    { title: 'Reddit', url: 'https://reddit.com' },
    { title: 'Wikipedia', url: 'https://wikipedia.org' },
    { title: 'Amazon', url: 'https://amazon.com' },
    { title: 'Nebula Docs', url: 'https://nebula.os/docs' },
];

const Browser: React.FC<BrowserProps> = ({ dispatch }) => {
  // --- State Initialization ---
  
  // Private Mode
  const [isPrivate, setIsPrivate] = useState(() => localStorage.getItem('nebula_browser_is_private') === 'true');

  // History
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('nebula_browser_history');
      const parsed = JSON.parse(saved || '[]');
      if (parsed.length > 0 && typeof parsed[0] === 'string') {
        return parsed.map((q: string) => ({ id: crypto.randomUUID(), query: q, timestamp: Date.now() }));
      }
      return parsed;
    } catch {
      return [];
    }
  });

  // Tabs
  const [tabs, setTabs] = useState<Tab[]>(() => {
    try {
      const saved = localStorage.getItem('nebula_browser_tabs');
      const parsed = saved ? JSON.parse(saved) : null;
      if (parsed && Array.isArray(parsed) && parsed.length > 0) {
        // Restore tabs (content is not saved to avoid storage limits)
        return parsed.map((t: any) => ({
          ...t,
          content: null,
          loading: false
        }));
      }
    } catch (e) { console.error(e); }
    
    // Default initial tab
    return [{
      id: crypto.randomUUID(),
      query: '',
      url: '',
      title: 'New Tab',
      favicon: null,
      content: null,
      loading: false,
      timestamp: Date.now()
    }];
  });

  const [activeTabId, setActiveTabId] = useState<string>(() => {
     return localStorage.getItem('nebula_browser_active_tab') || tabs[0]?.id;
  });

  const [showTabOverview, setShowTabOverview] = useState(false);
  const [tabSearchQuery, setTabSearchQuery] = useState('');

  // Suggestion State
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const { isListening, startListening, stopListening, hasSupport } = useVoiceInput();

  // --- Animation State ---
  const [renderedTabId, setRenderedTabId] = useState(activeTabId);
  const [isAnimating, setIsAnimating] = useState(false);

  // --- Derived State ---
  
  const activeTab = useMemo(() => 
    tabs.find(t => t.id === activeTabId) || tabs[0], 
  [tabs, activeTabId]);


  // --- Helper Functions ---
  
  // Moved up to be accessible for external calls logic
  const performSearch = async (tabId: string, query: string) => {
      // Update Tab Loading State
      setTabs(prev => prev.map(t => t.id === tabId ? { 
          ...t,
          loading: true, 
          query: query,
          url: query.startsWith('http') ? query : `https://search.nebula.os/?q=${encodeURIComponent(query)}`,
          title: query
      } : t));

      // History Logic
      if (!isPrivate) {
        setHistory(prev => {
          const filtered = prev.filter(h => h.query.toLowerCase() !== query.trim().toLowerCase());
          const newItem: HistoryItem = {
              id: crypto.randomUUID(),
              query: query.trim(),
              timestamp: Date.now()
          };
          return [newItem, ...filtered].slice(0, 50);
        });
      }

      try {
        const result = await searchWeb(query);
        
        // Extract Favicon
        let newFavicon = null;
        if (result.sources && result.sources.length > 0 && result.sources[0].web?.uri) {
          try {
            const uri = result.sources[0].web.uri;
            const hostname = new URL(uri).hostname;
            newFavicon = `https://www.google.com/s2/favicons?domain=${hostname}&sz=32`;
          } catch (err) { console.error(err); }
        }

        setTabs(prev => prev.map(t => t.id === tabId ? {
          ...t,
          content: result,
          loading: false,
          favicon: newFavicon,
          title: query
        } : t));

      } catch (err) {
        setTabs(prev => prev.map(t => t.id === tabId ? {
          ...t,
          content: { text: "Failed to load content. Please check your connection.", sources: [] },
          loading: false
        } : t));
      }
  };


  // --- Inter-App Communication (Pending URL) ---
  const checkPendingUrl = () => {
      const pendingUrl = localStorage.getItem('nebula_pending_url');
      if (pendingUrl) {
          localStorage.removeItem('nebula_pending_url');
          // Open in a new tab
          const newTabId = crypto.randomUUID();
          const newTab: Tab = {
            id: newTabId,
            query: pendingUrl,
            url: pendingUrl,
            title: 'Loading...',
            favicon: null,
            content: null,
            loading: true,
            timestamp: Date.now()
          };
          setTabs(prev => [...prev, newTab]);
          setActiveTabId(newTabId);
          performSearch(newTabId, pendingUrl);
      }
  };

  useEffect(() => {
      checkPendingUrl();
      
      const handleCheckUrlEvent = () => checkPendingUrl();
      window.addEventListener('nebula_check_url', handleCheckUrlEvent);
      
      return () => {
          window.removeEventListener('nebula_check_url', handleCheckUrlEvent);
      };
  }, []);

  // --- Handle Tab Transitions ---
  useEffect(() => {
    if (activeTabId === renderedTabId) return;

    // If the currently rendered tab is gone (closed), switch immediately without animation
    const prevTabExists = tabs.some(t => t.id === renderedTabId);
    if (!prevTabExists) {
        setRenderedTabId(activeTabId);
        setIsAnimating(false);
        return;
    }

    // Start transition
    setIsAnimating(true);
    
    const timer = setTimeout(() => {
      setRenderedTabId(activeTabId);
      // Small delay to ensure DOM update happens before fading in
      setTimeout(() => setIsAnimating(false), 50);
    }, 150); // Duration of fade out

    return () => clearTimeout(timer);
  }, [activeTabId, renderedTabId, tabs]);

  const displayTab = useMemo(() => 
    tabs.find(t => t.id === renderedTabId) || activeTab, 
  [tabs, renderedTabId, activeTab]);


  // --- Persistence ---

  useEffect(() => {
    localStorage.setItem('nebula_browser_is_private', String(isPrivate));
  }, [isPrivate]);

  useEffect(() => {
    localStorage.setItem('nebula_browser_history', JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    // Save tabs metadata only (exclude heavy content)
    const tabsToSave = tabs.map(({ content, loading, ...rest }) => rest);
    localStorage.setItem('nebula_browser_tabs', JSON.stringify(tabsToSave));
    localStorage.setItem('nebula_browser_active_tab', activeTabId);
  }, [tabs, activeTabId]);


  // --- Tab Management ---

  const updateTab = (id: string, updates: Partial<Tab>) => {
    setTabs(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  };

  const createNewTab = () => {
    const newTab: Tab = {
      id: crypto.randomUUID(),
      query: '',
      url: '',
      title: 'New Tab',
      favicon: null,
      content: null,
      loading: false,
      timestamp: Date.now()
    };
    setTabs(prev => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setShowTabOverview(false);
  };

  const closeTab = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (tabs.length === 1) {
      // Don't close the last tab, just reset it
      updateTab(id, {
        query: '',
        url: '',
        title: 'New Tab',
        favicon: null,
        content: null,
        loading: false
      });
      return;
    }

    const newTabs = tabs.filter(t => t.id !== id);
    setTabs(newTabs);
    
    if (activeTabId === id) {
      setActiveTabId(newTabs[newTabs.length - 1].id);
    }
  };

  const switchToTab = (id: string) => {
    setActiveTabId(id);
    setShowTabOverview(false);
  };


  // --- Suggestions Logic ---

  const updateSuggestions = (query: string) => {
      if (!query.trim()) {
          setSuggestions([]);
          setShowSuggestions(false);
          return;
      }

      const lowerQuery = query.toLowerCase();
      const newSuggestions: Suggestion[] = [];

      // 1. NebulaOS Apps (if dispatch is available)
      if (dispatch) {
          const matchingApps = Object.values(APPS).filter(app => 
              app.name.toLowerCase().includes(lowerQuery)
          );
          matchingApps.forEach(app => {
              newSuggestions.push({ type: 'app', title: app.name, appId: app.id });
          });
      }

      // 2. History Matches
      if (!isPrivate) {
          const matchingHistory = history.filter(h => h.query.toLowerCase().includes(lowerQuery)).slice(0, 3);
          matchingHistory.forEach(h => {
              // Avoid duplicates if title matches app
              if (!newSuggestions.find(s => s.title === h.query)) {
                newSuggestions.push({ type: 'history', title: h.query, id: h.id });
              }
          });
      }

      // 3. Popular Sites
      const matchingSites = POPULAR_SITES.filter(s => 
          s.title.toLowerCase().includes(lowerQuery) || s.url.includes(lowerQuery)
      ).slice(0, 3);
      matchingSites.forEach(s => {
          newSuggestions.push({ type: 'site', title: s.title, url: s.url });
      });

      // 4. Default Search
      newSuggestions.push({ type: 'search', title: query });

      setSuggestions(newSuggestions);
      setShowSuggestions(true);
      setSelectedIndex(-1);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIndex(prev => (prev > -1 ? prev - 1 : suggestions.length - 1));
      } else if (e.key === 'Enter') {
          e.preventDefault();
          if (selectedIndex > -1) {
              handleSuggestionClick(suggestions[selectedIndex]);
          } else {
              handleSearch(null);
          }
      } else if (e.key === 'Escape') {
          setShowSuggestions(false);
          setSelectedIndex(-1);
          searchInputRef.current?.blur();
      }
  };

  const handleSuggestionClick = (suggestion: Suggestion) => {
      setShowSuggestions(false);
      setSelectedIndex(-1);

      if (suggestion.type === 'app' && suggestion.appId && dispatch) {
          dispatch({ type: 'OPEN_APP', appId: suggestion.appId });
          // Reset browser bar to not confusingly show app name as URL
          updateTab(activeTabId, { query: '' });
      } else if (suggestion.type === 'site' && suggestion.url) {
          updateTab(activeTabId, { query: suggestion.url });
          performSearch(activeTabId, suggestion.url);
      } else {
          updateTab(activeTabId, { query: suggestion.title });
          performSearch(activeTabId, suggestion.title);
      }
  };


  // --- Actions ---

  const handleSearch = async (e: React.FormEvent | null, overrideQuery?: string) => {
    if (e) e.preventDefault();
    setShowSuggestions(false);
    
    const searchQuery = overrideQuery || activeTab.query;
    if (!searchQuery.trim()) return;

    await performSearch(activeTabId, searchQuery);
  };

  const handleVoiceInput = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening((text) => {
        const newQuery = (activeTab.query ? activeTab.query + ' ' : '') + text;
        updateTab(activeTabId, { query: newQuery });
        updateSuggestions(newQuery);
      });
    }
  };

  const togglePrivateMode = () => {
    setIsPrivate(!isPrivate);
  };

  const clearHistory = () => {
    setHistory([]);
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.getDate() === now.getDate();
    return isToday 
        ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  // --- Filtering for Tab Overview ---
  const filteredTabs = useMemo(() => {
    if (!tabSearchQuery.trim()) return tabs;
    
    const lowerQuery = tabSearchQuery.toLowerCase().trim();
    // Split query into terms for multi-word matching
    const terms = lowerQuery.split(/\s+/).filter(t => t.length > 0);
    
    return tabs.filter(t => {
       const title = t.title.toLowerCase();
       const url = t.url.toLowerCase();
       
       // 1. Check exact string match
       if (url === lowerQuery) return true;

       // 2. Check normalized URL match
       try {
           const qUrl = new URL(tabSearchQuery);
           const tUrl = new URL(t.url);
           // Compare hrefs, or normalized hrefs (ignore trailing slash)
           if (qUrl.href === tUrl.href) return true;
           if (qUrl.href.replace(/\/$/, "") === tUrl.href.replace(/\/$/, "")) return true;
       } catch (e) {
           // Not a valid URL comparison, continue to partial match
       }

       // 3. Multi-term fuzzy match
       // Every term must be present in either title or url
       return terms.every(term => title.includes(term) || url.includes(term));
    });
  }, [tabs, tabSearchQuery]);

  const filteredHistory = useMemo(() => {
    if (!tabSearchQuery.trim()) return history;

    const lowerQuery = tabSearchQuery.toLowerCase().trim();
    const terms = lowerQuery.split(/\s+/).filter(t => t.length > 0);
    
    return history.filter(h => {
        const q = h.query.toLowerCase();
        
        // Exact match
        if (q === lowerQuery) return true;

        // URL object match
        try {
            const qUrl = new URL(tabSearchQuery);
            const hUrl = new URL(h.query);
            if (qUrl.href === hUrl.href) return true;
            if (qUrl.href.replace(/\/$/, "") === hUrl.href.replace(/\/$/, "")) return true;
        } catch {}

        return terms.every(term => q.includes(term));
    });
  }, [history, tabSearchQuery]);

  const handleTabSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
        if (tabSearchQuery) setTabSearchQuery('');
        else setShowTabOverview(false);
    } else if (e.key === 'Enter') {
        // Automatically select the top result
        if (filteredTabs.length > 0) {
            switchToTab(filteredTabs[0].id);
        } else if (filteredHistory.length > 0) {
             updateTab(activeTabId, { query: filteredHistory[0].query });
             performSearch(activeTabId, filteredHistory[0].query);
             setShowTabOverview(false);
        }
    }
  };

  // Render Icons for Suggestions
  const getSuggestionIcon = (type: Suggestion['type']) => {
      switch(type) {
          case 'app': return <LayoutGrid size={14} className="text-indigo-400" />;
          case 'history': return <Clock size={14} className="text-slate-400" />;
          case 'site': return <Globe size={14} className="text-blue-400" />;
          case 'search': default: return <Search size={14} className="text-slate-400" />;
      }
  };

  return (
    <div className={`flex flex-col h-full relative overflow-hidden transition-colors duration-500 ${isPrivate ? 'bg-zinc-900 text-zinc-100' : 'bg-white text-slate-900'}`} onClick={() => setShowSuggestions(false)}>
      
      {/* --- Top Navigation Bar --- */}
      <div className={`flex items-center gap-2 p-3 border-b transition-colors duration-300 z-20 ${
        isPrivate ? 'bg-zinc-800 border-zinc-700' : 'bg-slate-50/90 backdrop-blur border-slate-200'
      }`}>
        
        {/* Nav Buttons */}
        <div className="flex items-center mr-1">
            <button 
                className={`p-2 rounded-full transition-all duration-200 hover:scale-110 active:scale-90 ${isPrivate ? 'hover:bg-white/10 text-zinc-500' : 'hover:bg-black/5 text-slate-400'}`}
                title="Go Back"
            >
                <ArrowLeft size={18} />
            </button>
            <button 
                className={`p-2 rounded-full transition-all duration-200 hover:scale-110 active:scale-90 ${isPrivate ? 'hover:bg-white/10 text-zinc-500' : 'hover:bg-black/5 text-slate-400'}`}
                title="Go Forward"
            >
                <ArrowRight size={18} />
            </button>
            <button 
                onClick={() => handleSearch(null)}
                className={`p-2 rounded-full transition-all duration-200 hover:scale-110 active:scale-90 ${activeTab.loading ? 'animate-spin' : ''} ${isPrivate ? 'hover:bg-white/10 text-zinc-400' : 'hover:bg-black/5 text-slate-500'}`}
                title="Refresh"
            >
                <RotateCw size={16}/>
            </button>
        </div>
        
        {/* Address Bar */}
        <form onSubmit={handleSearch} className="flex-1 group relative z-10">
          <div className={`flex items-center w-full rounded-full border px-4 py-2.5 shadow-sm hover:shadow-md transition-all duration-300 ease-out transform focus-within:scale-[1.01] relative z-20 ${
            isPrivate 
                ? 'bg-zinc-900 border-zinc-700 text-zinc-100 focus-within:ring-2 focus-within:ring-purple-500/50 focus-within:shadow-purple-900/20 focus-within:bg-zinc-950' 
                : 'bg-white border-slate-300 text-slate-800 focus-within:ring-4 focus-within:ring-blue-500/20 focus-within:border-blue-400 focus-within:shadow-blue-200/50 focus-within:bg-slate-50'
          }`}>
            {activeTab.favicon ? (
              <img src={activeTab.favicon} alt="" className="w-4 h-4 mr-3 rounded-sm select-none" onError={() => updateTab(activeTabId, { favicon: null })} />
            ) : (
               isPrivate 
               ? <EyeOff size={16} className="text-purple-400 mr-3" /> 
               : (activeTab.url.startsWith('https') ? <Lock size={14} className="text-green-500 mr-3" /> : <Globe size={16} className="text-slate-400 mr-3" />)
            )}
            
            <input
              ref={searchInputRef}
              type="text"
              value={activeTab.query}
              onChange={(e) => {
                  updateTab(activeTabId, { query: e.target.value });
                  updateSuggestions(e.target.value);
              }}
              onFocus={() => {
                  if (activeTab.query) updateSuggestions(activeTab.query);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder={isPrivate ? "Private browsing..." : "Search or enter URL"}
              className={`flex-1 bg-transparent border-none outline-none text-sm font-medium leading-relaxed ${isPrivate ? 'placeholder-zinc-600' : 'placeholder-slate-400'}`}
              autoComplete="off"
            />

            {activeTab.query && (
                <button 
                  type="button" 
                  onClick={() => {
                      updateTab(activeTabId, { query: '' });
                      setSuggestions([]);
                      setShowSuggestions(false);
                      searchInputRef.current?.focus();
                  }} 
                  className={`mr-2 p-0.5 rounded-full hover:bg-black/10 transition-colors animate-in zoom-in duration-200 ${isPrivate ? 'text-zinc-600 hover:bg-white/10' : 'text-slate-300'}`}
                >
                    <X size={14} />
                </button>
            )}

            {hasSupport && (
                <button type="button" onClick={handleVoiceInput} className={`p-1.5 rounded-full transition-all ${isListening ? 'text-red-500 animate-pulse bg-red-50' : 'text-slate-400 hover:text-blue-500 hover:bg-blue-50'}`}>
                   {isListening ? <MicOff size={16} /> : <Mic size={16} />}
                </button>
            )}
          </div>

          {/* Search Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
              <div className={`absolute top-full left-0 right-0 mt-2 rounded-xl shadow-2xl border backdrop-blur-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 z-50 ${
                  isPrivate ? 'bg-zinc-900/95 border-zinc-700' : 'bg-white/95 border-slate-200'
              }`}>
                  {suggestions.map((suggestion, index) => (
                      <button
                          key={index}
                          onMouseDown={(e) => {
                              e.preventDefault(); // Prevent blur
                              handleSuggestionClick(suggestion);
                          }}
                          onMouseEnter={() => setSelectedIndex(index)}
                          className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                              selectedIndex === index 
                              ? (isPrivate ? 'bg-purple-900/20 text-white' : 'bg-blue-50 text-slate-900')
                              : (isPrivate ? 'text-zinc-300 hover:bg-zinc-800' : 'text-slate-700 hover:bg-slate-50')
                          }`}
                      >
                          <div className={`flex items-center justify-center w-6 h-6 rounded-md ${
                              selectedIndex === index 
                              ? (isPrivate ? 'bg-purple-500/20' : 'bg-blue-100')
                              : (isPrivate ? 'bg-zinc-800' : 'bg-slate-100')
                          }`}>
                             {getSuggestionIcon(suggestion.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium truncate flex items-center gap-2">
                                  {suggestion.title}
                                  {suggestion.type === 'app' && (
                                      <span className={`text-[10px] px-1.5 py-0.5 rounded uppercase font-bold tracking-wider ${
                                          isPrivate ? 'bg-zinc-800 text-indigo-400' : 'bg-slate-200 text-indigo-600'
                                      }`}>App</span>
                                  )}
                              </div>
                              {suggestion.url && <div className={`text-xs truncate ${isPrivate ? 'text-zinc-500' : 'text-slate-400'}`}>{suggestion.url}</div>}
                          </div>
                          {selectedIndex === index && <span className={`text-xs ${isPrivate ? 'text-purple-400' : 'text-blue-400'}`}>Jump to</span>}
                      </button>
                  ))}
              </div>
          )}
        </form>

        {/* Tab & Menu Controls */}
        <div className="flex items-center gap-2 ml-1">
            <button
                onClick={() => setShowTabOverview(!showTabOverview)}
                className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all font-bold text-xs shadow-sm hover:shadow-md ${
                    showTabOverview 
                    ? (isPrivate ? 'bg-purple-600 border-purple-600 text-white' : 'bg-blue-500 border-blue-500 text-white')
                    : (isPrivate ? 'border-zinc-600 text-zinc-400 hover:border-zinc-400' : 'border-slate-300 text-slate-500 hover:border-slate-400')
                }`}
                title="Manage Tabs"
            >
                {tabs.length}
            </button>

            <button
                onClick={togglePrivateMode}
                className={`w-10 h-10 flex items-center justify-center rounded-full transition-all shadow-sm hover:shadow-md ${
                    isPrivate 
                    ? 'bg-purple-500/20 text-purple-400 hover:bg-purple-500/30 ring-1 ring-purple-500/30' 
                    : 'bg-white border border-slate-300 hover:bg-slate-50 text-slate-400 hover:text-slate-600'
                }`}
                title={isPrivate ? "Private Mode Active" : "Enable Private Mode"}
            >
                {isPrivate ? <Shield size={18} /> : <Eye size={18} />}
            </button>
        </div>
      </div>

      {/* --- Tab Management View (Overlay) --- */}
      {showTabOverview && (
          <div className={`absolute inset-0 z-30 flex flex-col p-4 sm:p-6 animate-in fade-in slide-in-from-bottom-4 duration-300 ${
              isPrivate ? 'bg-zinc-900/95 backdrop-blur-xl' : 'bg-slate-100/95 backdrop-blur-xl'
          }`}>
              {/* Search Tabs & History */}
              <div className="max-w-2xl mx-auto w-full mb-8 relative">
                   <Search className={`absolute left-4 top-1/2 -translate-y-1/2 ${isPrivate ? 'text-zinc-500' : 'text-slate-400'}`} size={20} />
                   <input 
                      type="text" 
                      placeholder="Search tabs and history..." 
                      value={tabSearchQuery}
                      onChange={(e) => setTabSearchQuery(e.target.value)}
                      onKeyDown={handleTabSearchKeyDown}
                      className={`w-full pl-12 pr-10 py-3 rounded-full shadow-lg border outline-none text-base transition-all ${
                          isPrivate 
                          ? 'bg-zinc-800 border-zinc-700 text-white focus:border-purple-500' 
                          : 'bg-white border-slate-200 text-slate-900 focus:border-blue-500'
                      }`}
                      autoFocus
                   />
                   {tabSearchQuery && (
                       <button 
                        onClick={() => setTabSearchQuery('')}
                        className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-black/5 transition-all ${isPrivate ? 'text-zinc-500 hover:bg-white/10' : 'text-slate-400'}`}
                       >
                           <X size={16} />
                       </button>
                   )}
              </div>

              <div className="flex-1 overflow-y-auto max-w-5xl mx-auto w-full custom-scrollbar pr-2">
                  
                  {/* Open Tabs Section */}
                  <div className="mb-8">
                      <div className="flex items-center justify-between mb-4">
                          <h3 className={`text-xs font-bold uppercase tracking-widest ${isPrivate ? 'text-zinc-500' : 'text-slate-400'}`}>Open Tabs</h3>
                          <button onClick={createNewTab} className={`flex items-center gap-1 text-sm font-medium px-3 py-1.5 rounded-full hover:bg-black/5 transition-colors ${isPrivate ? 'text-purple-400 hover:bg-white/10' : 'text-blue-600'}`}>
                             <Plus size={16} /> New Tab
                          </button>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                          {filteredTabs.map(tab => (
                              <div 
                                key={tab.id}
                                onClick={() => switchToTab(tab.id)}
                                className={`group relative p-4 rounded-2xl border cursor-pointer transition-all duration-200 ${
                                    activeTabId === tab.id 
                                    ? (isPrivate ? 'bg-purple-900/20 border-purple-500/50 ring-1 ring-purple-500/30' : 'bg-white border-blue-400 ring-2 ring-blue-100 shadow-md')
                                    : (isPrivate ? 'bg-zinc-800 border-zinc-700 hover:bg-zinc-700' : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-md hover:-translate-y-0.5')
                                }`}
                              >
                                  <div className="flex items-start justify-between mb-2">
                                      {tab.favicon ? (
                                        <img src={tab.favicon} className="w-6 h-6 rounded-md bg-white p-0.5" alt="" />
                                      ) : (
                                        <div className={`p-1.5 rounded-md ${isPrivate ? 'bg-zinc-700 text-purple-400' : 'bg-slate-100 text-blue-500'}`}>
                                            <Globe size={14} />
                                        </div>
                                      )}
                                      <button 
                                        onClick={(e) => closeTab(e, tab.id)}
                                        className={`p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity ${
                                            isPrivate ? 'hover:bg-zinc-600 text-zinc-400' : 'hover:bg-slate-100 text-slate-400 hover:text-red-500'
                                        }`}
                                      >
                                          <X size={14} />
                                      </button>
                                  </div>
                                  <div className={`font-semibold text-sm truncate mb-0.5 ${isPrivate ? 'text-zinc-200' : 'text-slate-800'}`}>
                                      {tab.title || 'Untitled'}
                                  </div>
                                  <div className={`text-xs truncate ${isPrivate ? 'text-zinc-500' : 'text-slate-400'}`}>
                                      {tab.url || 'Empty Tab'}
                                  </div>
                              </div>
                          ))}
                      </div>
                      {filteredTabs.length === 0 && (
                          <p className={`text-sm italic ${isPrivate ? 'text-zinc-600' : 'text-slate-400'}`}>No matching tabs found.</p>
                      )}
                  </div>

                  {/* History Section (Visible if searching or history exists) */}
                  {(!isPrivate && (tabSearchQuery || history.length > 0)) && (
                      <div className="mb-8">
                           <div className="flex items-center justify-between mb-4">
                              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                                  {tabSearchQuery ? 'History Matches' : 'Recent History'}
                              </h3>
                              {history.length > 0 && !tabSearchQuery && (
                                  <button onClick={clearHistory} className="text-xs text-red-500 hover:text-red-600 flex items-center gap-1 hover:bg-red-50 px-2 py-1 rounded transition-colors">
                                      <Trash2 size={12} /> Clear
                                  </button>
                              )}
                          </div>
                          
                          <div className={`rounded-2xl border overflow-hidden shadow-sm ${isPrivate ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-slate-200'}`}>
                                {filteredHistory.length === 0 ? (
                                    <div className="p-4 text-center text-slate-400 text-sm">No history found.</div>
                                ) : (
                                    filteredHistory.slice(0, 20).map((item) => (
                                        <button 
                                            key={item.id}
                                            onClick={() => {
                                                updateTab(activeTabId, { query: item.query });
                                                performSearch(activeTabId, item.query);
                                                setShowTabOverview(false);
                                            }}
                                            className={`w-full flex items-center gap-3 p-3 border-b last:border-0 text-left transition-colors ${
                                                isPrivate 
                                                ? 'border-zinc-700 hover:bg-zinc-700/50' 
                                                : 'border-slate-100 hover:bg-slate-50'
                                            }`}
                                        >
                                            <Clock size={16} className={isPrivate ? 'text-zinc-500' : 'text-slate-400'} />
                                            <div className="flex-1 min-w-0">
                                                <div className={`text-sm font-medium truncate ${isPrivate ? 'text-zinc-300' : 'text-slate-700'}`}>{item.query}</div>
                                                <div className={`text-xs ${isPrivate ? 'text-zinc-500' : 'text-slate-400'}`}>{formatTime(item.timestamp)}</div>
                                            </div>
                                        </button>
                                    ))
                                )}
                          </div>
                      </div>
                  )}

              </div>
          </div>
      )}

      {/* --- Active Tab Content (Animated) --- */}
      <div className={`flex-1 overflow-auto p-4 md:p-8 transition-all duration-200 ease-out ${
          showTabOverview ? 'opacity-0 pointer-events-none scale-95' : (isAnimating ? 'opacity-0 translate-y-4 scale-[0.98]' : 'opacity-100 translate-y-0 scale-100')
        } ${isPrivate ? 'bg-zinc-900' : 'bg-slate-50'}`}>
        
        {!displayTab.content && !displayTab.loading && (
          <div className={`flex flex-col items-center justify-center h-full animate-in fade-in zoom-in-95 duration-500 ${isPrivate ? 'text-zinc-600' : 'text-slate-400'}`}>
            <div className={`p-6 rounded-3xl mb-6 shadow-sm ${isPrivate ? 'bg-zinc-800 shadow-none' : 'bg-white'}`}>
                {isPrivate ? <Shield size={64} className="text-purple-500/50" /> : <Globe size={64} className="text-blue-500/50" />}
            </div>
            <p className={`text-2xl font-semibold mb-2 ${isPrivate ? 'text-zinc-400' : 'text-slate-700'}`}>
                {isPrivate ? "Incognito Mode" : "Nebula Browser"}
            </p>
            <p className="text-sm opacity-70 max-w-xs text-center leading-relaxed">
                {isPrivate 
                    ? "Browsing history is not saved. Tabs are isolated." 
                    : "Intelligent web browsing powered by Gemini."}
            </p>

            {/* Restore Button for persisted sessions without content */}
            {displayTab.query && (
                <div className="mt-8">
                    <button 
                        onClick={() => handleSearch(null)}
                        className={`px-5 py-2.5 rounded-full font-medium transition-all text-sm flex items-center gap-2 ${
                            isPrivate 
                            ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-900/20' 
                            : 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-200'
                        }`}
                    >
                        <RotateCw size={16} />
                        Restore Page
                    </button>
                </div>
            )}
          </div>
        )}

        {displayTab.loading && (
          <div className="flex flex-col items-center justify-center h-full">
            <div className={`relative w-16 h-16 mb-4`}>
                 <div className={`absolute inset-0 rounded-full border-4 border-t-transparent animate-spin ${isPrivate ? 'border-purple-500/50' : 'border-blue-500/50'}`}></div>
                 <div className={`absolute inset-2 rounded-full border-4 border-b-transparent animate-spin direction-reverse ${isPrivate ? 'border-purple-400' : 'border-blue-400'}`} style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
            </div>
            <p className={`text-sm font-medium animate-pulse ${isPrivate ? 'text-zinc-500' : 'text-slate-500'}`}>Searching the cosmos...</p>
          </div>
        )}

        {displayTab.content && (
          <div className="max-w-4xl mx-auto">
            {/* Header */}
            <div className="flex items-center gap-4 mb-6 pb-6 border-b border-dashed border-opacity-20 border-current">
               <div className={`p-3 rounded-2xl shadow-sm ${isPrivate ? 'bg-zinc-800' : 'bg-white'}`}>
                  {displayTab.favicon ? (
                      <img src={displayTab.favicon} alt="" className="w-8 h-8 object-contain" />
                  ) : (
                      <Globe size={32} className={isPrivate ? 'text-purple-400' : 'text-blue-500'} />
                  )}
               </div>
               <div>
                  <h1 className={`text-2xl font-bold capitalize leading-tight ${isPrivate ? 'text-zinc-100' : 'text-slate-900'}`}>{displayTab.title}</h1>
                  <p className={`text-xs mt-1 ${isPrivate ? 'text-zinc-500' : 'text-slate-400'}`}>Generated Summary • {new Date().toLocaleDateString()}</p>
               </div>
            </div>
            
            {/* Main Content */}
            <div className={`p-8 rounded-3xl shadow-sm border prose max-w-none mb-8 ${
                isPrivate 
                ? 'bg-zinc-800 border-zinc-700 prose-invert prose-p:text-zinc-300 prose-headings:text-zinc-100 prose-a:text-purple-400' 
                : 'bg-white border-slate-200 prose-slate prose-headings:text-slate-800 prose-a:text-blue-600'
            }`}>
              <div className="whitespace-pre-wrap leading-7 text-base">
                {displayTab.content.text}
              </div>
            </div>

            {/* Sources */}
            {displayTab.content.sources && displayTab.content.sources.length > 0 && (
              <div className="mt-8">
                <div className="flex items-center gap-2 mb-4">
                    <div className={`h-px flex-1 ${isPrivate ? 'bg-zinc-800' : 'bg-slate-200'}`}></div>
                    <span className={`text-xs font-bold uppercase tracking-widest ${isPrivate ? 'text-zinc-600' : 'text-slate-400'}`}>Sources & Citations</span>
                    <div className={`h-px flex-1 ${isPrivate ? 'bg-zinc-800' : 'bg-slate-200'}`}></div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {displayTab.content.sources.map((source, idx) => {
                     const web = source.web;
                     if (!web) return null;
                     return (
                      <a
                        key={idx}
                        href={web.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex items-start gap-4 p-4 border rounded-2xl hover:shadow-lg transition-all duration-300 group ${
                            isPrivate 
                            ? 'bg-zinc-800/50 border-zinc-700/50 hover:bg-zinc-800 hover:border-purple-500/30' 
                            : 'bg-white border-slate-200/60 hover:border-blue-300/50'
                        }`}
                      >
                        <div className={`mt-0.5 min-w-[32px] w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                            isPrivate 
                            ? 'bg-zinc-700 text-purple-400 group-hover:bg-zinc-600' 
                            : 'bg-blue-50 text-blue-500 group-hover:bg-blue-100'
                        }`}>
                          <Globe size={16} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold truncate mb-0.5 group-hover:underline decoration-wavy underline-offset-2 ${isPrivate ? 'text-zinc-200' : 'text-slate-900'}`}>{web.title || "Untitled Source"}</p>
                          <p className={`text-xs truncate opacity-70 ${isPrivate ? 'text-zinc-500' : 'text-slate-500'}`}>{web.uri}</p>
                        </div>
                        <ArrowRight size={14} className={`opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all ${isPrivate ? 'text-purple-400' : 'text-blue-500'}`} />
                      </a>
                     );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Browser;