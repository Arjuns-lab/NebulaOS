import React, { useRef, useEffect, useState } from 'react';
import { Camera as CameraIcon, Video, AlertCircle, RefreshCw, PowerOff } from 'lucide-react';

const Camera: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const startCamera = async () => {
    setLoading(true);
    setError(null);

    // Check for API support
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
       setError("Camera API is not supported in this browser context (requires HTTPS).");
       setLoading(false);
       return;
    }

    try {
      // Add a timeout to getUserMedia because sometimes it hangs indefinitely in some environments
      const streamPromise = navigator.mediaDevices.getUserMedia({ video: true });
      const timeoutPromise = new Promise<never>((_, reject) => 
         setTimeout(() => reject(new Error("Request timed out")), 10000)
      );

      const stream = await Promise.race([streamPromise, timeoutPromise]) as MediaStream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError("Access denied. Please check your browser permissions.");
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setError("No camera device found on this system.");
      } else if (err.name === 'NotReadableError') {
        setError("Camera is currently in use by another application.");
      } else if (err.message === "Request timed out") {
        setError("Camera request timed out. Please try again.");
      } else {
        setError("Unable to access camera: " + (err.message || "Unknown error"));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    startCamera();

    return () => {
      // Cleanup stream on unmount
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  return (
    <div className="flex flex-col h-full bg-black text-white select-none">
      <div className="flex-1 relative overflow-hidden flex items-center justify-center bg-zinc-900">
        
        {loading && (
             <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/80 backdrop-blur-sm animate-in fade-in duration-300">
                 <div className="w-10 h-10 border-4 border-zinc-600 border-t-white rounded-full animate-spin mb-4"></div>
                 <p className="text-sm font-medium tracking-wide">Initializing Camera...</p>
             </div>
        )}

        {error ? (
          <div className="text-center p-8 max-w-sm animate-in zoom-in-95 duration-300">
            <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6 text-red-500 ring-1 ring-red-500/20">
                {error.includes("found") ? <PowerOff size={32} /> : <AlertCircle size={32} />}
            </div>
            <h3 className="text-lg font-bold mb-2">Camera Unavailable</h3>
            <p className="text-zinc-400 text-sm mb-8 leading-relaxed">{error}</p>
            <button 
                onClick={startCamera}
                className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-600 rounded-full font-medium transition-all flex items-center gap-2 mx-auto border border-white/10 shadow-lg"
            >
                <RefreshCw size={16} />
                <span>Try Again</span>
            </button>
          </div>
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover transform scale-x-[-1]" 
          />
        )}
        
        {/* Camera Controls Overlay (Only visible when no error) */}
        {!error && !loading && (
            <div className="absolute bottom-8 left-0 right-0 flex justify-center items-center gap-10 animate-in slide-in-from-bottom-8 fade-in duration-700">
                <button 
                    className="p-4 rounded-full bg-black/30 backdrop-blur-md hover:bg-black/50 transition-all border border-white/10 active:scale-95 group"
                    title="Switch Mode"
                >
                    <Video size={24} className="text-white opacity-80 group-hover:opacity-100" />
                </button>
                
                <button 
                    className="w-20 h-20 rounded-full border-[5px] border-white flex items-center justify-center hover:scale-105 transition-transform active:scale-95 ring-4 ring-black/10 shadow-2xl"
                    title="Take Photo"
                >
                    <div className="w-16 h-16 bg-white rounded-full hover:bg-zinc-100 transition-colors"></div>
                </button>
                
                <button 
                    className="p-4 rounded-full bg-black/30 backdrop-blur-md hover:bg-black/50 transition-all border border-white/10 active:scale-95 group"
                    title="Filters"
                >
                    <CameraIcon size={24} className="text-white opacity-80 group-hover:opacity-100" />
                </button>
            </div>
        )}
      </div>
    </div>
  );
};

export default Camera;