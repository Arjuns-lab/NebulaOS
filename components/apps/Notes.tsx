import React, { useState, useEffect, useMemo } from 'react';
import { Wand2, Save, Trash2, Mic, MicOff, FolderOpen, FileText, Check, Eye, Edit3, Bot, Loader2, AlertCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { generateText } from '../../services/geminiService';
import { useVoiceInput } from '../../hooks/useVoiceInput';
import { fileSystem } from '../../services/fileSystem';

// Helper to detect language based on code content
const detectLanguage = (code: string): string => {
  const c = code.trim();
  
  // JSON: Starts/ends with braces/brackets and has quoted keys
  if (((c.startsWith('{') && c.endsWith('}')) || (c.startsWith('[') && c.endsWith(']'))) && /"\s*:/.test(c)) {
      return 'json';
  }

  // HTML/XML: Tags
  if (/^<[!a-zA-Z]/.test(c) && />/.test(c)) return 'html';
  
  // CSS: Selectors and braces
  if (/^([.#][\w-]+|[a-z]+)\s*\{[\s\S]*:[^;]+;/.test(c) || /@media|@import/.test(c)) return 'css';

  // SQL: Keywords
  if (/^(SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|WITH|BEGIN|DECLARE)\b/i.test(c)) return 'sql';
  
  // Python: Keywords and indentation style (colons)
  // Check for def/class/if/try followed by colon
  if (/(^(def|class|if|elif|else|try|except|while|for)\b.*:$)/m.test(c)) return 'python';
  // Check for unique python keywords
  if (/\b(import|from|None|True|False|len|str|int|list|dict|tuple|set|lambda|pass)\b/.test(c)) {
      // Exclude if it looks like JS
      if (!/\b(function|var|let|const|=>|\{)\b/.test(c)) return 'python';
  }

  // TypeScript: Interfaces, types, explicit typing, access modifiers
  if (/\b(interface|type|enum|readonly|private|public|protected|implements|namespace|as)\b/.test(c) || /:\s*(string|number|boolean|any|void|never|object|unknown)\b/.test(c)) {
      return 'typescript';
  }

  // Default to JavaScript for C-like syntax or unknown
  return 'javascript';
};

// --- Simple Syntax Highlighter ---
// Tokenizes code string into colored spans and adds AI explanation capabilities
const SimpleSyntaxHighlighter = ({ code, language }: { code: string; language?: string }) => {
  const [explanation, setExplanation] = useState<string | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);

  const detectedLang = useMemo(() => {
    if (language) return language.toLowerCase();
    return detectLanguage(code);
  }, [code, language]);

  const highlightedTokens = useMemo(() => {
    let tokens: { type: string; regex: RegExp; color: string }[] = [];

    if (detectedLang === 'html' || detectedLang === 'xml') {
      tokens = [
        { type: 'comment', regex: /<!--[\s\S]*?-->/g, color: 'text-slate-500 italic' },
        { type: 'tag', regex: /<\/?[\w-]+/g, color: 'text-blue-400' },
        { type: 'attr', regex: /\b[\w-]+(?==)/g, color: 'text-yellow-200' },
        { type: 'string', regex: /"[^"]*"|'[^']*'/g, color: 'text-green-400' },
        { type: 'angle', regex: /[<>]/g, color: 'text-slate-400' }
      ];
    } else if (detectedLang === 'css') {
      tokens = [
        { type: 'comment', regex: /\/\*[\s\S]*?\*\//g, color: 'text-slate-500 italic' },
        { type: 'selector', regex: /[^\{\}]+(?=\{)/g, color: 'text-yellow-400' },
        { type: 'property', regex: /[\w-]+(?=:)/g, color: 'text-blue-300' },
        { type: 'string', regex: /"[^"]*"|'[^']*'/g, color: 'text-green-400' },
        { type: 'number', regex: /#[\da-fA-F]{3,6}|\b\d+(?:px|em|rem|%|vh|vw|s|ms|deg)?\b/g, color: 'text-purple-400' }
      ];
    } else if (detectedLang === 'json') {
      tokens = [
        { type: 'key', regex: /"(?:[^"\\]|\\.)*"(?=\s*:)/g, color: 'text-sky-300' },
        { type: 'string', regex: /"(?:[^"\\]|\\.)*"(?!\s*:)/g, color: 'text-green-400' },
        { type: 'boolean', regex: /\b(true|false|null)\b/g, color: 'text-orange-400' },
        { type: 'number', regex: /\b-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g, color: 'text-purple-400' },
        { type: 'punctuation', regex: /[{}[\]:,]/g, color: 'text-slate-400' },
      ];
    } else if (detectedLang === 'sql') {
      tokens = [
        { type: 'string', regex: /'(?:[^'\\]|\\.)*'/g, color: 'text-green-400' },
        { type: 'comment', regex: /--.*/g, color: 'text-slate-500 italic' },
        { type: 'keyword', regex: /\b(SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|DROP|ALTER|INDEX|JOIN|LEFT|RIGHT|INNER|OUTER|ON|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|AND|OR|NOT|NULL|IS|AS|DISTINCT|COUNT|SUM|AVG|MAX|MIN)\b/gi, color: 'text-purple-400 font-bold' },
        { type: 'number', regex: /\b\d+\b/g, color: 'text-orange-400' },
        { type: 'punctuation', regex: /[;(),.]/g, color: 'text-slate-400' }
      ];
    } else if (detectedLang === 'python') {
      tokens = [
        { type: 'string', regex: /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, color: 'text-green-400' },
        { type: 'comment', regex: /#.*/g, color: 'text-slate-500 italic' },
        { type: 'keyword', regex: /\b(def|class|if|elif|else|while|for|try|except|finally|with|as|import|from|return|pass|break|continue|lambda|yield|raise|assert|global|nonlocal|del|in|is|not|and|or)\b/g, color: 'text-purple-400 font-semibold' },
        { type: 'builtin', regex: /\b(print|len|range|str|int|float|bool|list|dict|set|tuple|super|isinstance|open|True|False|None)\b/g, color: 'text-orange-400' },
        { type: 'decorator', regex: /@\w+/g, color: 'text-yellow-400' },
        { type: 'number', regex: /\b\d+(\.\d+)?\b/g, color: 'text-blue-400' },
      ];
    } else {
      // JavaScript / TypeScript / Default
      tokens = [
        { type: 'string', regex: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g, color: 'text-green-400' },
        { type: 'comment', regex: /(\/\/.*)|(\/\*[\s\S]*?\*\/)/g, color: 'text-slate-500 italic' },
        { type: 'keyword', regex: /\b(const|let|var|function|return|import|export|from|if|else|for|while|switch|case|break|default|class|interface|type|extends|implements|new|this|async|await|try|catch|throw|void|typeof|instanceof|enum|namespace|private|public|protected|readonly)\b/g, color: 'text-purple-400 font-semibold' },
        { type: 'boolean', regex: /\b(true|false|null|undefined)\b/g, color: 'text-orange-400' },
        { type: 'function', regex: /\b\w+(?=\()/g, color: 'text-blue-400' },
        { type: 'number', regex: /\b\d+(\.\d+)?\b/g, color: 'text-yellow-400' },
        { type: 'type', regex: /\b[A-Z]\w+\b/g, color: 'text-yellow-200' },
      ];
    }

    let segments: { text: string; color: string }[] = [{ text: code, color: 'text-slate-200' }];

    tokens.forEach(({ regex, color }) => {
      const newSegments: { text: string; color: string }[] = [];
      segments.forEach((segment) => {
        if (segment.color !== 'text-slate-200') {
          newSegments.push(segment);
          return;
        }

        let lastIndex = 0;
        let match;
        regex.lastIndex = 0; 
        
        while ((match = regex.exec(segment.text)) !== null) {
          if (match.index > lastIndex) {
            newSegments.push({ text: segment.text.slice(lastIndex, match.index), color: 'text-slate-200' });
          }
          newSegments.push({ text: match[0], color: color });
          lastIndex = regex.lastIndex;
        }

        if (lastIndex < segment.text.length) {
          newSegments.push({ text: segment.text.slice(lastIndex), color: 'text-slate-200' });
        }
      });
      segments = newSegments;
    });

    return segments;
  }, [code, detectedLang]);

  const handleExplain = async () => {
    if (explanation) {
        setExplanation(null);
        return;
    }
    
    setIsExplaining(true);
    try {
        const prompt = `Explain the following ${detectedLang} code snippet concisely and clearly. Focus on what it does:\n\n${code}`;
        const result = await generateText(prompt);
        setExplanation(result);
    } catch (e) {
        console.error(e);
        setExplanation("Failed to generate explanation. Please try again.");
    } finally {
        setIsExplaining(false);
    }
  };

  return (
    <div className="relative group my-4 rounded-lg overflow-hidden border border-slate-700/50 shadow-md transition-all">
      {/* Action Button */}
      <div className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-2">
        <button 
            onClick={handleExplain}
            disabled={isExplaining}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-700/90 hover:bg-slate-600 text-slate-200 text-xs font-medium rounded-md backdrop-blur-md shadow-sm border border-white/10 transition-all"
        >
            {isExplaining ? <Loader2 className="animate-spin" size={12} /> : <Bot size={12} />}
            <span>{isExplaining ? 'Analyzing...' : (explanation ? 'Hide Info' : 'Explain')}</span>
        </button>
      </div>

      <div className="bg-slate-800 text-sm font-mono overflow-x-auto">
        <div className="flex bg-slate-900/50 border-b border-white/5 px-4 py-1.5 justify-between items-center select-none">
            <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                {language || detectedLang} { !language && '(Detected)'}
            </span>
            <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500/20 border border-red-500/30"></div>
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/20 border border-yellow-500/30"></div>
                <div className="w-2.5 h-2.5 rounded-full bg-green-500/20 border border-green-500/30"></div>
            </div>
        </div>
        
        <div className="flex p-4">
            {/* Line Numbers */}
            <div className="flex flex-col text-right pr-4 text-slate-600 select-none border-r border-slate-700/50 mr-4 font-mono">
                {code.split('\n').map((_, i) => (
                    <span key={i} className="leading-6">{i + 1}</span>
                ))}
            </div>
            
            {/* Code */}
            <code className="flex-1 leading-6 whitespace-pre">
                {highlightedTokens.map((token, i) => (
                    <span key={i} className={token.color}>{token.text}</span>
                ))}
            </code>
        </div>
      </div>

      {/* Explanation Panel */}
      {explanation && (
          <div className="bg-slate-700/50 border-t border-slate-600/50 p-4 text-sm text-slate-200 animate-in fade-in slide-in-from-top-2">
             <div className="flex items-center gap-2 mb-2 text-indigo-400 font-semibold text-xs uppercase tracking-wide">
                <Bot size={14} />
                <span>AI Explanation</span>
             </div>
             <p className="leading-relaxed opacity-90">{explanation}</p>
          </div>
      )}
    </div>
  );
};


const Notes: React.FC = () => {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('Untitled.md');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showFileMenu, setShowFileMenu] = useState(false);
  const [savedFiles, setSavedFiles] = useState<string[]>([]);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [isPreview, setIsPreview] = useState(false);

  const { isListening, startListening, stopListening, hasSupport } = useVoiceInput();

  // Load file list when menu opens
  useEffect(() => {
    if (showFileMenu) {
        setSavedFiles(fileSystem.listFiles());
    }
  }, [showFileMenu]);

  // Reset save status after 2 seconds
  useEffect(() => {
    if (saveStatus === 'saved' || saveStatus === 'error') {
        const timer = setTimeout(() => setSaveStatus('idle'), 2000);
        return () => clearTimeout(timer);
    }
  }, [saveStatus]);

  const handleAIAction = async (action: 'summarize' | 'expand' | 'fix') => {
    if (!text.trim()) return;
    setIsProcessing(true);

    let prompt = "";
    switch (action) {
      case 'summarize': prompt = `Summarize the following markdown text concisely:\n\n${text}`; break;
      case 'expand': prompt = `Expand on the following ideas with more detail, maintaining markdown formatting:\n\n${text}`; break;
      case 'fix': prompt = `Fix grammar and improve the writing of the following text, keeping markdown structure:\n\n${text}`; break;
    }

    try {
      const result = await generateText(prompt);
      setText(result);
    } catch (e) {
      console.error(e);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleVoiceInput = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening((transcript) => setText(prev => (prev ? prev + ' ' : '') + transcript));
    }
  };

  const handleSave = () => {
    if (!fileName.trim()) return;
    try {
      fileSystem.saveFile(fileName, text);
      setSaveStatus('saved');
      // Refresh list if menu is open or to keep sync
      setSavedFiles(fileSystem.listFiles());
    } catch (error) {
      console.error(error);
      setSaveStatus('error');
    }
  };

  const handleLoad = (name: string) => {
    const file = fileSystem.readFile(name);
    if (file) {
        setText(file.content);
        setFileName(file.name);
        setShowFileMenu(false);
    }
  };

  const handleDelete = (e: React.MouseEvent, name: string) => {
    e.stopPropagation();
    fileSystem.deleteFile(name);
    setSavedFiles(prev => prev.filter(f => f !== name));
  };

  return (
    <div className="flex flex-col h-full bg-yellow-50 relative">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-2 border-b border-yellow-200 bg-yellow-100/80 backdrop-blur-sm z-20 sticky top-0">
        <div className="flex items-center gap-2">
            <div className="flex items-center bg-white/50 rounded-md border border-yellow-200/50 focus-within:bg-white focus-within:border-yellow-300 transition-colors">
                 <input 
                    type="text" 
                    value={fileName}
                    onChange={(e) => setFileName(e.target.value)}
                    className="bg-transparent border-none outline-none text-xs font-medium text-slate-700 w-24 px-2 py-1 placeholder-slate-400"
                    placeholder="Filename"
                 />
            </div>

            <button 
                className={`p-1.5 rounded transition-colors ${
                  saveStatus === 'saved' ? 'text-green-600 bg-green-100' : 
                  saveStatus === 'error' ? 'text-red-600 bg-red-100' :
                  'text-slate-600 hover:bg-yellow-200'
                }`}
                onClick={handleSave}
                title={saveStatus === 'error' ? "Storage Full" : "Save"}
            >
                {saveStatus === 'saved' ? <Check size={16} /> : 
                 saveStatus === 'error' ? <AlertCircle size={16} /> :
                 <Save size={16} />}
            </button>
            
            <div className="relative">
                <button 
                    className={`p-1.5 rounded transition-colors ${showFileMenu ? 'bg-yellow-200 text-slate-800' : 'text-slate-600 hover:bg-yellow-200'}`}
                    onClick={() => setShowFileMenu(!showFileMenu)}
                    title="Open File"
                >
                    <FolderOpen size={16} />
                </button>
            </div>

            <button className="p-1.5 hover:bg-yellow-200 rounded text-slate-600" onClick={() => setText('')} title="Clear">
                <Trash2 size={16} />
            </button>

            {hasSupport && (
                <button 
                  className={`p-1.5 rounded transition-colors ${isListening ? 'bg-red-200 text-red-600 animate-pulse' : 'hover:bg-yellow-200 text-slate-600'}`}
                  onClick={handleVoiceInput}
                  title="Dictate"
                >
                    {isListening ? <MicOff size={16} /> : <Mic size={16} />}
                </button>
            )}

            {/* Separator */}
            <div className="w-px h-4 bg-yellow-300 mx-1"></div>

            {/* View Toggle */}
            <button
                onClick={() => setIsPreview(!isPreview)}
                className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                    isPreview 
                    ? 'bg-blue-100 text-blue-700 hover:bg-blue-200' 
                    : 'bg-white/50 text-slate-600 hover:bg-yellow-200'
                }`}
                title={isPreview ? "Edit Mode" : "Preview Mode"}
            >
                {isPreview ? <Edit3 size={14} /> : <Eye size={14} />}
                <span className="hidden sm:inline">{isPreview ? 'Edit' : 'Preview'}</span>
            </button>
        </div>

        <div className="flex gap-1">
          <button 
            onClick={() => handleAIAction('fix')}
            disabled={isProcessing}
            className="flex items-center gap-1 px-2 py-1 bg-white/50 hover:bg-white rounded text-xs font-medium text-slate-700 transition-colors"
          >
            <Wand2 size={12} /> Fix
          </button>
          <button 
            onClick={() => handleAIAction('expand')}
            disabled={isProcessing}
            className="flex items-center gap-1 px-2 py-1 bg-white/50 hover:bg-white rounded text-xs font-medium text-slate-700 transition-colors"
          >
            <Wand2 size={12} /> Expand
          </button>
          <button 
             onClick={() => handleAIAction('summarize')}
             disabled={isProcessing}
            className="flex items-center gap-1 px-2 py-1 bg-white/50 hover:bg-white rounded text-xs font-medium text-slate-700 transition-colors"
          >
            <Wand2 size={12} /> Summary
          </button>
        </div>
      </div>

      {/* File Menu Dropdown */}
      {showFileMenu && (
        <div className="absolute top-10 left-2 z-30 w-56 bg-white border border-slate-200 shadow-xl rounded-lg p-1 animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1 mb-1">Saved Files</div>
            <div className="max-h-48 overflow-y-auto space-y-0.5">
                {savedFiles.length === 0 ? (
                    <div className="p-3 text-xs text-slate-400 text-center italic">No saved files yet.</div>
                ) : (
                    savedFiles.map(file => (
                        <div key={file} onClick={() => handleLoad(file)} className="flex items-center justify-between p-2 hover:bg-yellow-50 rounded cursor-pointer group transition-colors">
                            <div className="flex items-center gap-2 overflow-hidden">
                                <FileText size={14} className="text-yellow-500 flex-shrink-0"/>
                                <span className="text-xs font-medium text-slate-700 truncate">{file}</span>
                            </div>
                            <button 
                                onClick={(e) => handleDelete(e, file)} 
                                className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-100 text-slate-400 hover:text-red-500 rounded transition-all"
                                title="Delete"
                            >
                                <Trash2 size={12}/>
                            </button>
                        </div>
                    ))
                )}
            </div>
        </div>
      )}

      {/* Content Area */}
      <div className="flex-1 overflow-hidden relative">
          {isPreview ? (
              <div className="h-full w-full overflow-y-auto p-8 bg-white selection:bg-yellow-200">
                  <article className="prose prose-slate prose-sm max-w-none">
                      <ReactMarkdown components={{
                          pre: ({children}) => <>{children}</>, // Unwrap default pre
                          code(props) {
                              const {children, className, node, ...rest} = props
                              const match = /language-(\w+)/.exec(className || '')
                              // @ts-ignore
                              const isInline = props.inline;

                              // If it's a block (not inline), use syntax highlighter even if no language specified
                              if (!isInline) {
                                  return (
                                      <SimpleSyntaxHighlighter 
                                          language={match ? match[1] : undefined} 
                                          code={String(children).replace(/\n$/, '')} 
                                      />
                                  );
                              }

                              // Inline code
                              return (
                                  <code {...rest} className="bg-slate-100 text-red-500 px-1 py-0.5 rounded text-sm font-medium">{children}</code>
                              )
                          }
                      }}>
                          {text || "*Nothing to preview*"}
                      </ReactMarkdown>
                  </article>
              </div>
          ) : (
            <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type your notes here... (Markdown supported)"
                className="w-full h-full p-6 bg-transparent border-none outline-none resize-none font-mono text-sm leading-relaxed text-slate-800 placeholder-slate-400/70"
                disabled={isProcessing}
                spellCheck={false}
            />
          )}
      </div>
      
      {/* Loading Overlay */}
      {isProcessing && (
        <div className="absolute inset-0 bg-white/50 backdrop-blur-sm flex items-center justify-center z-40">
            <div className="flex flex-col items-center animate-pulse">
                <Wand2 className="animate-spin text-yellow-600 mb-2" />
                <span className="text-xs font-bold text-yellow-800">AI working...</span>
            </div>
        </div>
      )}
    </div>
  );
};

export default Notes;