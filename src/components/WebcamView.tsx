import { useState, useRef, useEffect, useCallback } from 'react';
import { Video, VideoOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface WebcamViewProps {
  isActive: boolean;
  onToggle: () => void;
}

export const WebcamView = ({ isActive, onToggle }: WebcamViewProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const stopWebcam = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [stream]);

  useEffect(() => {
    if (isActive) {
      startWebcam();
      setIsAnalyzing(true);
    } else {
      stopWebcam();
      setIsAnalyzing(false);
    }

    return () => stopWebcam();
  }, [isActive, stopWebcam]);

  const startWebcam = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: false
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setStream(mediaStream);
    } catch (error) {
      console.error('Error accessing webcam:', error);
    }
  };


  if (!isActive) {
    return null;
  }

  return (
    <Card className="p-4 rounded-2xl shadow-md">
      <div className="relative">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-64 bg-gray-100 rounded-lg object-cover"
        />
        
        {isAnalyzing && (
          <div className="absolute top-2 left-2 bg-red-500 text-white px-2 py-1 rounded-md text-xs font-medium animate-pulse">
            ● LIVE
          </div>
        )}
        
        <div className="absolute bottom-2 right-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={onToggle}
            className="bg-white/80 hover:bg-white/90"
          >
            {isActive ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          </Button>
        </div>
        
        {isAnalyzing && (
          <div className="absolute bottom-2 left-2 bg-black/50 text-white px-2 py-1 rounded-md text-xs">
            Analyzing emotions...
          </div>
        )}
      </div>
    </Card>
  );
};