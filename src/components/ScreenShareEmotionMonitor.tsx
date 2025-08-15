import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { multiFaceAnalyzer, ParticipantEmotion, FaceDetection } from '@/utils/multiFaceEmotionAnalysis';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/components/ui/use-toast';
import { Monitor, MonitorOff, Users, Eye, Settings } from 'lucide-react';

interface ScreenShareEmotionMonitorProps {
  sessionId: string;
  isActive: boolean;
  participants: Array<{ name: string; zoomId?: string; isConnected: boolean }>;
  onEmotionUpdate?: (emotions: ParticipantEmotion[]) => void;
}

interface FaceAssignment {
  trackingId: string;
  participantName: string;
  faceBox: FaceDetection;
}

const ScreenShareEmotionMonitor: React.FC<ScreenShareEmotionMonitorProps> = ({
  sessionId,
  isActive,
  participants,
  onEmotionUpdate
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const { toast } = useToast();

  const [isMonitoring, setIsMonitoring] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [currentEmotions, setCurrentEmotions] = useState<ParticipantEmotion[]>([]);
  const [faceAssignments, setFaceAssignments] = useState<FaceAssignment[]>([]);
  const [showAssignmentMode, setShowAssignmentMode] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize analyzer
  useEffect(() => {
    if (isActive) {
      initializeAnalyzer();
    }
  }, [isActive]);

  const initializeAnalyzer = async () => {
    setIsInitializing(true);
    try {
      await multiFaceAnalyzer.initialize();
      toast({
        title: "Multi-Face Analysis Ready",
        description: "Advanced emotion detection is now available",
      });
    } catch (error) {
      console.error('Failed to initialize analyzer:', error);
      toast({
        title: "Initialization Failed",
        description: "Could not start advanced emotion analysis",
        variant: "destructive",
      });
    } finally {
      setIsInitializing(false);
    }
  };

  const startScreenShare = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 15 }
        },
        audio: false
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }

      // Handle stream end
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        stopScreenShare();
      });

      setIsScreenSharing(true);
      return true;
    } catch (error) {
      console.error('Error starting screen share:', error);
      toast({
        title: "Screen Share Failed",
        description: "Please allow screen sharing to monitor Zoom participants",
        variant: "destructive",
      });
      return false;
    }
  };

  const stopScreenShare = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsScreenSharing(false);
    if (isMonitoring) {
      stopMonitoring();
    }
  };

  const captureFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !overlayCanvasRef.current) return null;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    const ctx = canvas.getContext('2d');
    const overlayCtx = overlayCanvas.getContext('2d');

    if (!ctx || !overlayCtx || video.videoWidth === 0) return null;

    // Set canvas sizes
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    overlayCanvas.width = video.videoWidth;
    overlayCanvas.height = video.videoHeight;

    // Draw video frame
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    return canvas;
  }, []);

  const analyzeCurrentFrame = useCallback(async () => {
    const canvas = captureFrame();
    if (!canvas) return;

    try {
      // Detect faces
      const faces = await multiFaceAnalyzer.detectFacesInFrame(canvas);
      
      // Analyze emotions
      const emotions = await multiFaceAnalyzer.analyzeEmotionsInFaces(
        canvas, 
        faces, 
        participants.filter(p => p.isConnected)
      );

      // Update face assignments
      const assignments = multiFaceAnalyzer.getCurrentMappings();
      setFaceAssignments(assignments);

      // Draw face boxes and labels
      drawFaceOverlays(faces, emotions);

      setCurrentEmotions(emotions);
      onEmotionUpdate?.(emotions);

      // Save to database
      for (const emotion of emotions) {
        await saveEmotionToDatabase(emotion);
      }

      // Cleanup old faces
      multiFaceAnalyzer.cleanupOldFaces(30000);
    } catch (error) {
      console.error('Error analyzing frame:', error);
    }
  }, [captureFrame, participants, onEmotionUpdate, sessionId]);

  const drawFaceOverlays = (faces: FaceDetection[], emotions: ParticipantEmotion[]) => {
    const overlayCanvas = overlayCanvasRef.current;
    if (!overlayCanvas) return;

    const ctx = overlayCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

    faces.forEach((face, index) => {
      const emotion = emotions.find(e => e.faceBox.trackingId === face.trackingId);
      
      // Draw face box
      ctx.strokeStyle = emotion ? getEmotionColor(emotion.emotion) : '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(face.x, face.y, face.width, face.height);

      // Draw participant name and emotion
      if (emotion) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(face.x, face.y - 30, face.width, 30);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px Arial';
        ctx.fillText(
          `${emotion.participantName}: ${emotion.emotion}`,
          face.x + 5,
          face.y - 10
        );
      }
    });
  };

  const getEmotionColor = (emotion: string): string => {
    const colorMap: { [key: string]: string } = {
      'Excited': '#22c55e',
      'Engaged': '#3b82f6',
      'Confused': '#f59e0b',
      'Bored': '#6b7280',
      'Frustrated': '#ef4444'
    };
    return colorMap[emotion] || '#6b7280';
  };

  const saveEmotionToDatabase = async (emotion: ParticipantEmotion) => {
    try {
      // Find or create student
      const { data: students, error: studentError } = await supabase
        .from('students')
        .select('id')
        .eq('session_id', sessionId)
        .eq('name', emotion.participantName);

      if (studentError) throw studentError;

      let studentId: string;
      
      if (students && students.length > 0) {
        studentId = students[0].id;
      } else {
        const { data: newStudent, error: createError } = await supabase
          .from('students')
          .insert({
            session_id: sessionId,
            name: emotion.participantName,
            student_identifier: emotion.participantName.toLowerCase().replace(/\s+/g, '_'),
            zoom_participant_id: emotion.zoomParticipantId
          })
          .select('id')
          .single();

        if (createError) throw createError;
        studentId = newStudent.id;
      }

      // Save emotion reading
      const { error: emotionError } = await supabase
        .from('emotion_readings')
        .insert({
          student_id: studentId,
          emotion: emotion.emotion,
          confidence: emotion.confidence
        });

      if (emotionError) throw emotionError;
    } catch (error) {
      console.error('Error saving emotion to database:', error);
    }
  };

  const startMonitoring = async () => {
    if (!isActive) {
      toast({
        title: "Session Not Active",
        description: "Please start a session first",
        variant: "destructive",
      });
      return;
    }

    if (!isScreenSharing) {
      const started = await startScreenShare();
      if (!started) return;
    }

    setIsMonitoring(true);
    intervalRef.current = setInterval(analyzeCurrentFrame, 2000); // Every 2 seconds

    toast({
      title: "Screen Monitoring Started",
      description: "Now analyzing emotions from screen share",
    });
  };

  const stopMonitoring = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    
    setIsMonitoring(false);
    setCurrentEmotions([]);

    toast({
      title: "Screen Monitoring Stopped",
      description: "Emotion analysis has been paused",
    });
  };

  const assignParticipantToFace = (trackingId: string, participantName: string) => {
    multiFaceAnalyzer.assignParticipantToFace(trackingId, participantName);
    const assignments = multiFaceAnalyzer.getCurrentMappings();
    setFaceAssignments(assignments);
    
    toast({
      title: "Participant Assigned",
      description: `${participantName} has been assigned to the selected face`,
    });
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopMonitoring();
      stopScreenShare();
    };
  }, []);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Monitor className="h-5 w-5" />
          Screen Share Emotion Monitor
          <Badge variant="outline" className="ml-auto">
            Multi-Face Detection
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Screen Share Display */}
        <div className="relative">
          <video
            ref={videoRef}
            className="w-full h-64 bg-black rounded-lg object-contain"
            muted
            playsInline
          />
          <canvas
            ref={canvasRef}
            className="hidden"
          />
          <canvas
            ref={overlayCanvasRef}
            className="absolute inset-0 w-full h-64 rounded-lg pointer-events-none"
          />
          
          {isMonitoring && (
            <div className="absolute top-2 right-2">
              <Badge variant="destructive" className="animate-pulse">
                ANALYZING
              </Badge>
            </div>
          )}

          {isScreenSharing && (
            <div className="absolute top-2 left-2">
              <Badge variant="secondary">
                SCREEN SHARING
              </Badge>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex gap-2 flex-wrap">
          {!isMonitoring ? (
            <Button 
              onClick={startMonitoring}
              disabled={isInitializing || !isActive}
              className="flex items-center gap-2"
            >
              <Monitor className="h-4 w-4" />
              Start Screen Monitoring
            </Button>
          ) : (
            <Button 
              onClick={stopMonitoring}
              variant="destructive"
              className="flex items-center gap-2"
            >
              <MonitorOff className="h-4 w-4" />
              Stop Monitoring
            </Button>
          )}

          <Button
            onClick={() => setShowAssignmentMode(!showAssignmentMode)}
            variant="outline"
            className="flex items-center gap-2"
            disabled={!isMonitoring}
          >
            <Settings className="h-4 w-4" />
            Assign Participants
          </Button>
        </div>

        {/* Participant Assignment Mode */}
        {showAssignmentMode && faceAssignments.length > 0 && (
          <div className="p-4 border rounded-lg space-y-3">
            <h4 className="font-medium">Assign Participants to Detected Faces</h4>
            {faceAssignments.map((assignment, index) => (
              <div key={assignment.trackingId} className="flex items-center gap-2">
                <span className="text-sm">Face {index + 1}:</span>
                <Select
                  value={assignment.participantName}
                  onValueChange={(value) => assignParticipantToFace(assignment.trackingId, value)}
                >
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Select participant" />
                  </SelectTrigger>
                  <SelectContent>
                    {participants.filter(p => p.isConnected).map((participant) => (
                      <SelectItem key={participant.name} value={participant.name}>
                        {participant.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        )}

        {/* Current Participants */}
        {participants.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="font-medium">Zoom Participants ({participants.filter(p => p.isConnected).length})</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {participants.map((participant) => (
                <Badge 
                  key={participant.name} 
                  variant={participant.isConnected ? "default" : "outline"}
                >
                  {participant.name}
                  {!participant.isConnected && " (disconnected)"}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Live Emotions */}
        {currentEmotions.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4" />
              <span className="font-medium">Live Emotions</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {currentEmotions.map((emotion, index) => (
                <div key={index} className="flex items-center justify-between p-2 bg-muted rounded">
                  <span className="font-medium">{emotion.participantName}</span>
                  <div className="flex items-center gap-2">
                    <Badge style={{ backgroundColor: getEmotionColor(emotion.emotion) }}>
                      {emotion.emotion}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {(emotion.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {isInitializing && (
          <div className="text-center py-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
            <p className="text-sm text-muted-foreground">Initializing multi-face analysis...</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ScreenShareEmotionMonitor;