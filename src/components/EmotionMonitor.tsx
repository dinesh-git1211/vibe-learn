import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { emotionAnalyzer, EmotionResult, EmotionType } from '@/utils/emotionAnalysis';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/components/ui/use-toast';
import { Camera, CameraOff, UserPlus, Brain, Users } from 'lucide-react';
import { PrivacyConsentModal } from './PrivacyConsentModal';
import { validateStudentName, sanitizeInput } from '@/utils/validation';

interface EmotionMonitorProps {
  sessionId: string;
  isActive: boolean;
  onEmotionUpdate?: (emotions: EmotionResult[]) => void;
}

interface PrivacyPermissions {
  camera: boolean;
  microphone: boolean;
  emotionMonitoring: boolean;
}

const EmotionMonitor: React.FC<EmotionMonitorProps> = ({ 
  sessionId, 
  isActive, 
  onEmotionUpdate 
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { toast } = useToast();
  
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [currentEmotions, setCurrentEmotions] = useState<EmotionResult[]>([]);
  const [learnedStudents, setLearnedStudents] = useState<string[]>([]);
  const [newStudentName, setNewStudentName] = useState('');
  const [isLearningMode, setIsLearningMode] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [permissions, setPermissions] = useState<PrivacyPermissions>({
    camera: false,
    microphone: false,
    emotionMonitoring: false
  });

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize emotion analyzer
  useEffect(() => {
    if (isActive) {
      initializeAnalyzer();
    }
  }, [isActive]);

  const initializeAnalyzer = async () => {
    setIsInitializing(true);
    try {
      await emotionAnalyzer.initialize();
      setLearnedStudents(emotionAnalyzer.getLearnedStudents());
      toast({
        title: "Emotion Analysis Ready",
        description: "Facial emotion detection is now available",
      });
    } catch (error) {
      console.error('Failed to initialize emotion analyzer:', error);
      toast({
        title: "Initialization Failed",
        description: "Could not start emotion analysis. Please check your browser compatibility.",
        variant: "destructive",
      });
    } finally {
      setIsInitializing(false);
    }
  };

  const startVideoStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        }
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }

      return true;
    } catch (error) {
      console.error('Error accessing camera:', error);
      toast({
        title: "Camera Access Failed",
        description: "Please allow camera access for emotion monitoring",
        variant: "destructive",
      });
      return false;
    }
  };

  const stopVideoStream = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  const captureFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return null;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx || video.videoWidth === 0) return null;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    return canvas;
  }, []);

  const analyzeCurrentFrame = useCallback(async () => {
    const canvas = captureFrame();
    if (!canvas) return;

    try {
      const emotions = await emotionAnalyzer.analyzeEmotion(canvas);
      setCurrentEmotions(emotions);
      onEmotionUpdate?.(emotions);

      // Save emotions to database
      for (const emotion of emotions) {
        if (emotion.studentName !== 'Unknown Student') {
          await saveEmotionToDatabase(emotion);
        }
      }
    } catch (error) {
      console.error('Error analyzing emotions:', error);
    }
  }, [captureFrame, onEmotionUpdate, sessionId]);

  const saveEmotionToDatabase = async (emotionResult: EmotionResult) => {
    try {
      // First, find or create the student
      const { data: students, error: studentError } = await supabase
        .from('students')
        .select('id')
        .eq('session_id', sessionId)
        .eq('name', emotionResult.studentName);

      if (studentError) throw studentError;

      let studentId: string;
      
      if (students && students.length > 0) {
        studentId = students[0].id;
      } else {
        // Create new student
        const { data: newStudent, error: createError } = await supabase
          .from('students')
          .insert({
            session_id: sessionId,
            name: emotionResult.studentName,
            student_identifier: emotionResult.studentName.toLowerCase().replace(/\s+/g, '_')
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
          emotion: emotionResult.emotion,
          confidence: emotionResult.confidence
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

    // Check permissions first
    if (!permissions.camera || !permissions.microphone) {
      setShowPrivacyModal(true);
      return;
    }

    const streamStarted = await startVideoStream();
    if (!streamStarted) return;

    setIsMonitoring(true);
    
    // Only start emotion analysis if permitted
    if (permissions.emotionMonitoring) {
      intervalRef.current = setInterval(analyzeCurrentFrame, 3000);
    }

    toast({
      title: "Monitoring Started",
      description: permissions.emotionMonitoring 
        ? "Camera and emotion analysis active" 
        : "Camera active - emotion analysis disabled",
    });
  };

  const stopMonitoring = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    
    stopVideoStream();
    setIsMonitoring(false);
    setCurrentEmotions([]);

    toast({
      title: "Emotion Monitoring Stopped",
      description: "Real-time analysis has been paused",
    });
  };

  const learnStudentFace = async () => {
    const nameValidation = validateStudentName(newStudentName);
    if (!nameValidation.isValid) {
      toast({
        title: "Invalid Student Name",
        description: nameValidation.error,
        variant: "destructive",
      });
      return;
    }

    const canvas = captureFrame();
    if (!canvas) {
      toast({
        title: "No Video Frame",
        description: "Please ensure your camera is active",
        variant: "destructive",
      });
      return;
    }

    try {
      // For demo purposes, we'll use a simple approach
      // In production, you'd extract face embeddings
      const faceEmbedding = new Float32Array(128); // Placeholder
      const sanitizedName = sanitizeInput(newStudentName);
      emotionAnalyzer.learnStudentFace(sanitizedName, faceEmbedding);
      
      setLearnedStudents(emotionAnalyzer.getLearnedStudents());
      setNewStudentName('');
      setIsLearningMode(false);

      toast({
        title: "Student Added",
        description: `${sanitizedName} has been added to the system`,
      });
    } catch (error) {
      // Remove sensitive data from error logs
      const sanitizedError = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error learning student face:', sanitizedError);
      toast({
        title: "Learning Failed",
        description: "Could not learn student face",
        variant: "destructive",
      });
    }
  };

  const getEmotionColor = (emotion: EmotionType): string => {
    switch (emotion) {
      case 'Excited': return 'bg-green-500';
      case 'Engaged': return 'bg-blue-500';
      case 'Confused': return 'bg-yellow-500';
      case 'Bored': return 'bg-gray-500';
      case 'Frustrated': return 'bg-red-500';
      default: return 'bg-gray-400';
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopMonitoring();
    };
  }, []);

  const handlePrivacyConsent = (newPermissions: PrivacyPermissions) => {
    setPermissions(newPermissions);
    setShowPrivacyModal(false);
    
    // If permissions granted, start monitoring
    if (newPermissions.camera && newPermissions.microphone) {
      startMonitoring();
    }
  };

  const handlePrivacyDecline = () => {
    setShowPrivacyModal(false);
    toast({
      title: "Permissions Required",
      description: "Camera and microphone access are required for monitoring",
      variant: "destructive",
    });
  };

  return (
    <>
      <PrivacyConsentModal
        isOpen={showPrivacyModal}
        onConsent={handlePrivacyConsent}
        onDecline={handlePrivacyDecline}
      />
      
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            Emotion Monitor
            {permissions.emotionMonitoring && (
              <Badge variant="outline" className="ml-auto text-xs">
                Privacy Mode: {permissions.emotionMonitoring ? 'Enabled' : 'Disabled'}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
        {/* Video Feed */}
        <div className="relative">
          <video
            ref={videoRef}
            className="w-full h-48 bg-black rounded-lg object-cover"
            muted
            playsInline
          />
          <canvas
            ref={canvasRef}
            className="hidden"
          />
          
          {isMonitoring && (
            <div className="absolute top-2 right-2">
              <Badge variant="destructive" className="animate-pulse">
                LIVE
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
              <Camera className="h-4 w-4" />
              Start Monitoring
            </Button>
          ) : (
            <Button 
              onClick={stopMonitoring}
              variant="destructive"
              className="flex items-center gap-2"
            >
              <CameraOff className="h-4 w-4" />
              Stop Monitoring
            </Button>
          )}

          <Button
            onClick={() => setIsLearningMode(!isLearningMode)}
            variant="outline"
            className="flex items-center gap-2"
            disabled={!isMonitoring}
          >
            <UserPlus className="h-4 w-4" />
            Learn Student
          </Button>
        </div>

        {/* Learning Mode */}
        {isLearningMode && (
          <div className="p-4 border rounded-lg space-y-3">
            <Label htmlFor="studentName">Student Name</Label>
            <div className="flex gap-2">
              <Input
                id="studentName"
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                placeholder="Enter student name"
              />
              <Button onClick={learnStudentFace}>
                Add Student
              </Button>
            </div>
          </div>
        )}

        {/* Learned Students */}
        {learnedStudents.length > 0 && (
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Learned Students ({learnedStudents.length})
            </Label>
            <div className="flex flex-wrap gap-1">
              {learnedStudents.map((student) => (
                <Badge key={student} variant="outline">
                  {student}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Current Emotions */}
        {currentEmotions.length > 0 && (
          <div className="space-y-2">
            <Label>Current Emotions</Label>
            <div className="space-y-2">
              {currentEmotions.map((emotion, index) => (
                <div key={index} className="flex items-center justify-between p-2 bg-muted rounded">
                  <span className="font-medium">{emotion.studentName}</span>
                  <div className="flex items-center gap-2">
                    <Badge className={getEmotionColor(emotion.emotion)}>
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
            <p className="text-sm text-muted-foreground">Initializing emotion analysis...</p>
          </div>
        )}
        </CardContent>
      </Card>
    </>
  );
};

export default EmotionMonitor;