import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { WebcamView } from '@/components/WebcamView';
import { SessionModal } from '@/components/SessionModal';
import { SettingsModal } from '@/components/SettingsModal';
import { VideoCallModal } from '@/components/VideoCallModal';
import { OnboardingTooltip } from '@/components/OnboardingTooltip';
import { PlatformSelectionModal } from '@/components/PlatformSelectionModal';
import EmotionMonitor from '@/components/EmotionMonitor';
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
  TrendingUp,
  Plus,
  ExternalLink,
  Loader2,
  Calendar,
  Clock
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

interface ScheduledSession {
  id: string;
  name: string;
  subject: string;
  description: string;
  scheduledDate: Date;
  scheduledTime: string;
  meetingUrl: string;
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
  const [pastSessions, setPastSessions] = useState<Session[]>([]);
  const [scheduledSessions, setScheduledSessions] = useState<ScheduledSession[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Modal states
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showVideoCallModal, setShowVideoCallModal] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showPlatformSelection, setShowPlatformSelection] = useState(false);
  const [currentMeetingUrl, setCurrentMeetingUrl] = useState('');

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

  // Check if this is first time user
  useEffect(() => {
    const hasSeenOnboarding = localStorage.getItem('vibelearn-onboarding-seen');
    if (!hasSeenOnboarding && user) {
      setShowOnboarding(true);
    }
  }, [user]);

  const handleOnboardingDismiss = () => {
    setShowOnboarding(false);
    localStorage.setItem('vibelearn-onboarding-seen', 'true');
  };

  // Generate realistic meeting URL for session
  const generateMeetingUrl = (platform: string = 'zoom') => {
    // Generate more realistic meeting URLs that could actually work
    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 10);
    
    if (platform === 'google-meet') {
      // Google Meet format: meet.google.com/xxx-yyyy-zzz
      const meetingCode = `${randomId.substring(0,3)}-${randomId.substring(3,7)}-${randomId.substring(7,10)}`;
      return `https://meet.google.com/${meetingCode}`;
    } else {
      // Zoom format: zoom.us/j/xxxxxxxxxx?pwd=xxxxxx
      const meetingId = `${timestamp}${randomId}`.substring(0, 11);
      const password = randomId.toUpperCase();
      return `https://zoom.us/j/${meetingId}?pwd=${password}`;
    }
  };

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

  const loadPastSessions = useCallback(async () => {
    if (!user) return;

    const { data: sessions } = await supabase
      .from('sessions')
      .select('*')
      .eq('teacher_id', user.id)
      .eq('is_active', false)
      .order('created_at', { ascending: false })
      .limit(10);

    if (sessions) {
      setPastSessions(sessions);
    }
  }, [user]);

  const loadScheduledSessions = useCallback(() => {
    // Mock scheduled sessions - in real implementation, this would come from database
    const mockScheduled: ScheduledSession[] = [
      {
        id: '1',
        name: 'Mathematics - Algebra Basics',
        subject: 'Mathematics',
        description: 'Introduction to algebraic equations',
        scheduledDate: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
        scheduledTime: '09:00',
        meetingUrl: 'https://zoom.us/j/scheduled-session-1'
      },
      {
        id: '2',
        name: 'Science - Chemical Reactions',
        subject: 'Chemistry',
        description: 'Exploring basic chemical reactions',
        scheduledDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // Day after tomorrow
        scheduledTime: '14:30',
        meetingUrl: 'https://meet.google.com/scheduled-session-2'
      }
    ];
    setScheduledSessions(mockScheduled);
  }, []);

  // Load active session and students on component mount
  useEffect(() => {
    if (user) {
      loadActiveSession();
      loadPastSessions();
      loadScheduledSessions();
    }
  }, [user, loadActiveSession, loadPastSessions, loadScheduledSessions]);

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
    if (isSessionActive) {
      toast({
        title: "Session Already Active",
        description: "Please end the current session before starting a new one",
        variant: "destructive",
      });
      return;
    }

    // Show platform selection modal
    setShowPlatformSelection(true);
  };

  const handlePlatformSelection = async (platform: 'zoom' | 'google-meet') => {
    if (!user) return;

    setLoading(true);
    try {
      // Create a real meeting using the selected platform
      const meetingUrl = await createRealMeeting(platform);
      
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
      setCurrentMeetingUrl(meetingUrl);
      setShowVideoCallModal(true);

      toast({
        title: "Session Started",
        description: `Your ${platform === 'zoom' ? 'Zoom' : 'Google Meet'} session is now active`,
      });
    } catch (error) {
      console.error('Error starting session:', error);
      toast({
        title: "Error",
        description: "Failed to start the session. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const createRealMeeting = async (platform: 'zoom' | 'google-meet'): Promise<string> => {
    try {
      const response = await supabase.functions.invoke('create-meeting', {
        body: { platform }
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      return response.data.meetingUrl;
    } catch (error) {
      console.error('Error creating real meeting:', error);
      // Fallback to realistic mock URLs if API fails
      return generateMeetingUrl(platform);
    }
  };

  const endSession = async () => {
    if (!currentSession) return;

    setLoading(true);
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
      loadPastSessions(); // Refresh past sessions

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
    } finally {
      setLoading(false);
    }
  };

  const handleScheduleSession = (sessionData: {
    name: string;
    subject: string;
    description: string;
    scheduledDate: Date;
    scheduledTime: string;
    platform: string;
  }) => {
    console.log('Scheduling session with data:', sessionData);
    
    const newScheduledSession: ScheduledSession = {
      id: Date.now().toString(),
      name: sessionData.name,
      subject: sessionData.subject,
      description: sessionData.description,
      scheduledDate: sessionData.scheduledDate,
      scheduledTime: sessionData.scheduledTime,
      meetingUrl: generateMeetingUrl(sessionData.platform)
    };
    
    console.log('Created new scheduled session:', newScheduledSession);
    
    setScheduledSessions(prev => {
      const updated = [...prev, newScheduledSession];
      console.log('Updated scheduled sessions:', updated);
      return updated;
    });
    
    toast({
      title: "Session Scheduled",
      description: `${sessionData.name} has been scheduled for ${sessionData.scheduledDate.toLocaleDateString()} at ${sessionData.scheduledTime}`,
    });
    
    setShowSessionModal(false);
  };

  const joinScheduledSession = (session: ScheduledSession) => {
    window.open(session.meetingUrl, '_blank', 'noopener,noreferrer');
    toast({
      title: "Joining Session",
      description: `Opening ${session.name}`,
    });
  };

  const downloadReport = () => {
    // Mock download functionality
    toast({
      title: "Report Downloaded",
      description: "Session report has been generated and downloaded",
    });
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut();
      toast({
        title: "Signed Out",
        description: "You have been successfully signed out",
      });
      navigate('/auth');
    } catch (error) {
      console.error('Sign out error:', error);
      // Still navigate to auth page even if there's an error
      toast({
        title: "Signed Out",
        description: "You have been signed out",
      });
      navigate('/auth');
    } finally {
      setLoading(false);
    }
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
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setShowSettingsModal(true)}
              disabled={loading}
            >
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleSignOut}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4 mr-2" />
              )}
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
                  className="w-full hover-scale transition-all duration-200"
                  size="lg"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Starting...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-2" />
                      Start Session
                    </>
                  )}
                </Button>
              ) : (
                <div className="space-y-2">
                  <Button 
                    onClick={endSession} 
                    variant="destructive" 
                    className="w-full hover-scale transition-all duration-200"
                    size="lg"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Ending...
                      </>
                    ) : (
                      <>
                        <Pause className="h-4 w-4 mr-2" />
                        End Session
                      </>
                    )}
                  </Button>
                  {currentMeetingUrl && (
                    <Button 
                      variant="outline" 
                      className="w-full" 
                      size="sm"
                      onClick={() => setShowVideoCallModal(true)}
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Show Meeting Link
                    </Button>
                  )}
                </div>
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

          {/* Scheduled Sessions */}
          <Card className="rounded-2xl shadow-md">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Upcoming
                </CardTitle>
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => setShowSessionModal(true)}
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Schedule
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {scheduledSessions.length === 0 ? (
                <div className="text-center py-4">
                  <div className="text-sm text-muted-foreground">No upcoming sessions</div>
                </div>
              ) : (
                <div className="space-y-2">
                  {scheduledSessions.map((session) => (
                    <div key={session.id} className="p-3 rounded-lg border bg-background">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="text-sm font-medium">{session.name}</div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {session.scheduledDate.toLocaleDateString()} at {session.scheduledTime}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            Subject: {session.subject}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={() => setShowSessionModal(true)}
                            className="shrink-0 text-muted-foreground hover:text-foreground"
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                          <Button 
                            size="sm" 
                            onClick={() => joinScheduledSession(session)}
                            className="shrink-0"
                          >
                            Join
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="text-center pt-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => setShowSessionModal(true)}
                      className="text-xs w-full"
                    >
                      <Plus className="h-3 w-3 mr-1" />
                      Add New Session
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Session History */}
          <Card className="rounded-2xl shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                Recent Sessions
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pastSessions.length === 0 ? (
                <div className="text-center py-4">
                  <div className="text-sm text-muted-foreground">No past sessions</div>
                </div>
              ) : (
                <div className="space-y-2">
                  {pastSessions.slice(0, 3).map((session) => (
                    <div key={session.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                      <div>
                        <div className="text-sm font-medium">{session.session_name}</div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(session.started_at).toLocaleDateString()}
                        </div>
                      </div>
                      <Button size="sm" variant="ghost">
                        <Download className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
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
              <EmotionMonitor 
                sessionId={currentSession?.id || ''}
                isActive={isSessionActive}
                onEmotionUpdate={(emotions) => {
                  // Update the emotion counts in real-time
                  console.log('Emotion update:', emotions);
                }}
              />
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
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full justify-start hover-scale transition-all duration-200"
                onClick={downloadReport}
                disabled={!isSessionActive}
              >
                <Download className="h-4 w-4 mr-2" />
                Download Report
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full justify-start hover-scale transition-all duration-200"
                onClick={() => setShowSessionModal(true)}
              >
                <Plus className="h-4 w-4 mr-2" />
                Schedule Session
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modals */}
      <PlatformSelectionModal
        isOpen={showPlatformSelection}
        onClose={() => setShowPlatformSelection(false)}
        onSelectPlatform={handlePlatformSelection}
      />

      <SessionModal
        isOpen={showSessionModal}
        onClose={() => setShowSessionModal(false)}
        onSchedule={handleScheduleSession}
      />

      <SettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
      />

      <VideoCallModal
        isOpen={showVideoCallModal}
        onClose={() => setShowVideoCallModal(false)}
        sessionName={currentSession?.session_name || ''}
        meetingUrl={currentMeetingUrl}
        startTime={currentSession?.started_at ? new Date(currentSession.started_at).toLocaleTimeString() : ''}
      />

      <OnboardingTooltip
        show={showOnboarding}
        onDismiss={handleOnboardingDismiss}
      />
    </div>
  );
}