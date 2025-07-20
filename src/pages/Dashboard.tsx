import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { WebcamView } from '@/components/WebcamView';
import { 
  Play, 
  Pause, 
  Mic, 
  MicOff, 
  Video, 
  VideoOff, 
  Settings, 
  LogOut, 
  Download, 
  History,
  Users,
  AlertTriangle,
  TrendingUp
} from 'lucide-react';

interface Session {
  id: string;
  teacher_id: string;
  session_name: string;
  subject_area: string;
  is_active: boolean;
  started_at: string;
  ended_at: string;
  created_at: string;
  updated_at: string;
}

interface Student {
  id: string;
  session_id: string;
  name: string;
  student_identifier: string;
  is_connected: boolean;
  joined_at: string;
  created_at: string;
  updated_at: string;
}

interface EmotionReading {
  id: string;
  student_id: string;
  emotion: string;
  confidence: number;
  timestamp: string;
  created_at: string;
}

interface StudentWithEmotion extends Student {
  latest_emotion?: EmotionReading;
}

interface Alert {
  id: string;
  session_id: string;
  message: string;
  alert_type: string;
  student_id: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [isSessionActive, setIsSessionActive] = useState(false);
  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const [isMicActive, setIsMicActive] = useState(false);
  const [currentSession, setCurrentSession] = useState<Session | null>(null);
  const [students, setStudents] = useState<StudentWithEmotion[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  // Emotion counts for the overview
  const emotionCounts = {
    Engaged: students.filter(s => s.latest_emotion?.emotion === 'Engaged').length,
    Confused: students.filter(s => s.latest_emotion?.emotion === 'Confused').length,
    Bored: students.filter(s => s.latest_emotion?.emotion === 'Bored').length,
    Excited: students.filter(s => s.latest_emotion?.emotion === 'Excited').length,
    Frustrated: students.filter(s => s.latest_emotion?.emotion === 'Frustrated').length,
  };

  const overallMood = students.length > 0 
    ? Object.entries(emotionCounts).reduce((a, b) => emotionCounts[a[0]] > emotionCounts[b[0]] ? a : b)[0]
    : 'none';

  // Functions to load data
  const loadStudents = useCallback(async () => {
    if (!currentSession) return;

    const { data: studentsData } = await supabase
      .from('students')
      .select(`
        *,
        emotion_readings (*)
      `)
      .eq('session_id', currentSession.id)
      .order('joined_at', { ascending: false });

    if (studentsData) {
      const studentsWithLatestEmotion = studentsData.map(student => ({
        ...student,
        latest_emotion: student.emotion_readings && student.emotion_readings.length > 0 
          ? student.emotion_readings.sort((a: any, b: any) => 
              new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            )[0]
          : undefined
      }));
      setStudents(studentsWithLatestEmotion);
    }
  }, [currentSession]);

  const loadAlerts = useCallback(async () => {
    if (!currentSession) return;

    const { data: alertsData } = await supabase
      .from('alerts')
      .select('*')
      .eq('session_id', currentSession.id)
      .eq('is_read', false)
      .order('created_at', { ascending: false });

    if (alertsData) {
      setAlerts(alertsData);
    }
  }, [currentSession]);

  const loadActiveSession = useCallback(async () => {
    if (!user) return;

    const { data: sessions } = await supabase
      .from('sessions')
      .select('*')
      .eq('teacher_id', user.id)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1);

    if (sessions && sessions.length > 0) {
      setCurrentSession(sessions[0]);
      setIsSessionActive(true);
    }
  }, [user]);

  // Load active session and students on component mount
  useEffect(() => {
    if (user) {
      loadActiveSession();
    }
  }, [user, loadActiveSession]);

  // Load students and alerts when session changes
  useEffect(() => {
    if (currentSession) {
      loadStudents();
      loadAlerts();
    }
  }, [currentSession, loadStudents, loadAlerts]);

  // Set up real-time subscriptions for students and emotion readings
  useEffect(() => {
    if (!currentSession) return;

    const studentsChannel = supabase
      .channel('students-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'students',
          filter: `session_id=eq.${currentSession.id}`
        },
        () => {
          loadStudents();
        }
      )
      .subscribe();

    const emotionsChannel = supabase
      .channel('emotions-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'emotion_readings'
        },
        () => {
          loadStudents(); // Reload to get latest emotions
        }
      )
      .subscribe();

    const alertsChannel = supabase
      .channel('alerts-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'alerts',
          filter: `session_id=eq.${currentSession.id}`
        },
        () => {
          loadAlerts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(studentsChannel);
      supabase.removeChannel(emotionsChannel);
      supabase.removeChannel(alertsChannel);
    };
  }, [currentSession, loadStudents, loadAlerts]);

  const startSession = async () => {
    if (!user) return;

    try {
      const sessionName = `Session ${new Date().toLocaleString()}`;
      
      const { data: newSession, error } = await supabase
        .from('sessions')
        .insert({
          teacher_id: user.id,
          session_name: sessionName,
          subject_area: 'General',
          is_active: true,
          started_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) throw error;

      setCurrentSession(newSession);
      setIsSessionActive(true);
      setIsWebcamActive(true);

      toast({
        title: "Session Started",
        description: `${sessionName} is now active`,
      });
    } catch (error) {
      console.error('Error starting session:', error);
      toast({
        title: "Error",
        description: "Failed to start session",
        variant: "destructive",
      });
    }
  };

  const endSession = async () => {
    if (!currentSession) return;

    try {
      const { error } = await supabase
        .from('sessions')
        .update({
          is_active: false,
          ended_at: new Date().toISOString()
        })
        .eq('id', currentSession.id);

      if (error) throw error;

      setCurrentSession(null);
      setIsSessionActive(false);
      setIsWebcamActive(false);
      setStudents([]);
      setAlerts([]);

      toast({
        title: "Session Ended",
        description: "The session has been successfully ended",
      });
    } catch (error) {
      console.error('Error ending session:', error);
      toast({
        title: "Error",
        description: "Failed to end session",
        variant: "destructive",
      });
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  return (
    <div className="min-h-screen bg-background p-4 lg:p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">VibeLearn Dashboard</h1>
            <p className="text-muted-foreground">AI Emotion Monitoring</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={isSessionActive ? "default" : "secondary"}>
              {isSessionActive ? "Active Session" : "No Active Session"}
            </Badge>
            <Button variant="outline" size="sm">
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </Button>
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </div>

      {/* Main Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Session Controls - Left Column */}
        <div className="lg:col-span-3 space-y-4">
          <Card className="rounded-2xl shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Play className="h-5 w-5" />
                Session Controls
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isSessionActive ? (
                <Button 
                  onClick={startSession} 
                  className="w-full"
                  size="lg"
                >
                  <Play className="h-4 w-4 mr-2" />
                  Start Session
                </Button>
              ) : (
                <Button 
                  onClick={endSession} 
                  variant="destructive" 
                  className="w-full"
                  size="lg"
                >
                  <Pause className="h-4 w-4 mr-2" />
                  End Session
                </Button>
              )}
              
              <div className="flex gap-2">
                <Button
                  variant={isMicActive ? "default" : "outline"}
                  size="sm"
                  className="flex-1"
                  onClick={() => setIsMicActive(!isMicActive)}
                  disabled={!isSessionActive}
                >
                  {isMicActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                </Button>
                <Button
                  variant={isWebcamActive ? "default" : "outline"}
                  size="sm"
                  className="flex-1"
                  onClick={() => setIsWebcamActive(!isWebcamActive)}
                  disabled={!isSessionActive}
                >
                  {isWebcamActive ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                </Button>
              </div>
              
              <div className="text-center p-3 bg-muted rounded-lg">
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Users className="h-4 w-4" />
                  {students.length} students connected
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Live Emotion Feed - Center Column */}
        <div className="lg:col-span-6">
          <Card className="rounded-2xl shadow-md h-fit">
            <CardHeader>
              <CardTitle>Live Emotion Feed</CardTitle>
              <CardDescription>
                Real-time emotion analysis from student webcams
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!isSessionActive ? (
                <div className="text-center py-12">
                  <div className="text-muted-foreground mb-4">
                    Start a session to begin monitoring student emotions
                  </div>
                  <div className="w-32 h-32 mx-auto bg-muted rounded-lg flex items-center justify-center">
                    <Video className="h-12 w-12 text-muted-foreground" />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <WebcamView 
                    isActive={isWebcamActive} 
                    onToggle={() => setIsWebcamActive(!isWebcamActive)} 
                  />
                  <div className="text-center text-lg font-medium animate-pulse">
                    Analyzing student emotions...
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Class Overview & Actions - Right Column */}
        <div className="lg:col-span-3 space-y-4">
          {/* Class Overview */}
          <Card className="rounded-2xl shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Class Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm text-muted-foreground mb-1">Overall Mood</div>
                <div className="text-lg font-semibold">{overallMood}</div>
              </div>
              
              <div className="space-y-2">
                {Object.entries(emotionCounts).map(([emotion, count]) => (
                  <div key={emotion} className="flex justify-between items-center">
                    <span className="text-sm">{emotion}</span>
                    <Badge variant="secondary">{count}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Active Alerts */}
          <Card className="rounded-2xl shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Active Alerts
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!isSessionActive || alerts.length === 0 ? (
                <div className="text-sm text-muted-foreground text-center py-4">
                  No active alerts
                </div>
              ) : (
                <div className="space-y-2">
                  {alerts.slice(0, 3).map((alert) => (
                    <div key={alert.id} className="p-2 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <div className="text-xs font-medium text-yellow-800">
                        {alert.alert_type}
                      </div>
                      <div className="text-xs text-yellow-700">
                        {alert.message}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card className="rounded-2xl shadow-md">
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="outline" size="sm" className="w-full justify-start">
                <Download className="h-4 w-4 mr-2" />
                Download Report
              </Button>
              <Button variant="outline" size="sm" className="w-full justify-start">
                <History className="h-4 w-4 mr-2" />
                View History
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}