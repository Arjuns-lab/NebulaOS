import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Mic, MicOff } from 'lucide-react';
import { generateText } from '../../services/geminiService';
import { useVoiceInput } from '../../hooks/useVoiceInput';

interface Message {
  role: 'user' | 'assistant';
  text: string;
}

const Chat: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', text: "Hello! I'm Aether, your AI assistant on NebulaOS. How can I help you today?" }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  
  const { isListening, startListening, stopListening, hasSupport } = useVoiceInput();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMsg = input.trim();
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setInput('');
    setIsLoading(true);

    try {
      // Build a simple context string from previous messages
      const context = messages.slice(-5).map(m => `${m.role}: ${m.text}`).join('\n');
      const prompt = `${context}\nuser: ${userMsg}\nassistant:`;
      
      const response = await generateText(prompt, "You are a helpful assistant living inside a web-based OS called NebulaOS. Keep answers concise and friendly.");
      setMessages(prev => [...prev, { role: 'assistant', text: response }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'assistant', text: "I encountered a connection error." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVoiceInput = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening((text) => setInput(prev => (prev ? prev + ' ' : '') + text));
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 text-white">
      <div className="flex-1 overflow-auto p-4 space-y-4" ref={scrollRef}>
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex items-start gap-3 ${
              msg.role === 'user' ? 'flex-row-reverse' : ''
            }`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                msg.role === 'assistant' ? 'bg-indigo-600' : 'bg-slate-600'
              }`}
            >
              {msg.role === 'assistant' ? <Bot size={16} /> : <User size={16} />}
            </div>
            <div
              className={`p-3 rounded-2xl max-w-[80%] text-sm leading-relaxed ${
                msg.role === 'assistant'
                  ? 'bg-slate-800 border border-slate-700 rounded-tl-none'
                  : 'bg-indigo-600 text-white rounded-tr-none'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center">
              <Bot size={16} />
            </div>
            <div className="bg-slate-800 border border-slate-700 p-3 rounded-2xl rounded-tl-none">
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
              </div>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={sendMessage} className="p-4 bg-slate-950 border-t border-white/10">
        <div className="flex items-center gap-2 bg-slate-800 rounded-full px-4 py-2 border border-slate-700 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Aether..."
            className="flex-1 bg-transparent border-none outline-none text-sm placeholder-slate-500"
          />
          
          {hasSupport && (
            <button
              type="button"
              onClick={handleVoiceInput}
              className={`p-1.5 rounded-full transition-colors ${isListening ? 'bg-red-500/20 text-red-400 animate-pulse' : 'text-slate-400 hover:text-white'}`}
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
          )}

          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="text-indigo-400 hover:text-indigo-300 disabled:opacity-50 p-1"
          >
            <Send size={18} />
          </button>
        </div>
      </form>
    </div>
  );
};

export default Chat;
