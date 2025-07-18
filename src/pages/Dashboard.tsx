import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { 
  Video, 
  VideoOff, 
  Mic, 
  MicOff, 
  Users, 
  AlertTriangle, 
  TrendingUp,
  Heart,
  Brain,
  Zap,
  Settings,
  LogOut,
  Plus,
  UserPlus
} from 'lucide-react';
import type { Tables } from '@/integrations/supabase/types';

type Session = Tables<'sessions'>;
type Student = Tables<'students'>;
type EmotionReading = Tables<'emotion_readings'>;
type Alert = Tables<'alerts'>;

interface StudentWithEmotion extends Student {
  latest_emotion?: EmotionReading;
}

const Dashboard = () => {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const [currentSession, setCurrentSession] = useState<Session | null>(null);
  const [students, setStudents] = useState<StudentWithEmotion[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isMicOn, setIsMicOn] = useState(false);
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [loading, setLoading] = useState(false);

  const getEmotionColor = (emotion: string) => {
    switch (emotion) {
      case 'engaged': return 'bg-green-500';
      case 'excited': return 'bg-blue-500';
      case 'confused': return 'bg-yellow-500';
      case 'frustrated': return 'bg-orange-500';
      case 'bored': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getEmotionIcon = (emotion: string) => {
    switch (emotion) {
      case 'engaged': return <Heart className="h-4 w-4" />;
      case 'excited': return <Zap className="h-4 w-4" />;
      case 'confused': return <Brain className="h-4 w-4" />;
      case 'frustrated': return <AlertTriangle className="h-4 w-4" />;
      case 'bored': return <TrendingUp className="h-4 w-4 rotate-180" />;
      default: return null;
    }
  };

  const getOverallMood = () => {
    if (students.length === 0) return 'none';
    
    const moodCounts = students.reduce((acc, student) => {
      const emotion = student.latest_emotion?.emotion || 'unknown';
      acc[emotion] = (acc[emotion] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const dominant = Object.entries(moodCounts).reduce((a, b) => 
      moodCounts[a[0]] > moodCounts[b[0]] ? a : b
    );

    return dominant[0];
  };

  const getEmotionCounts = () => {
    const counts = {
      engaged: 0,
      confused: 0,
      bored: 0,
      excited: 0,
      frustrated: 0
    };

    students.forEach(student => {
      const emotion = student.latest_emotion?.emotion;
      if (emotion && emotion in counts) {
        counts[emotion as keyof typeof counts]++;
      }
    });

    return counts;
  };

  // Load active session and students on component mount
  useEffect(() => {
    if (user) {
      loadActiveSession();
    }
  }, [user]);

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
  }, [currentSession]);

  const loadActiveSession = async () => {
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
      await loadStudents();
      await loadAlerts();
    }
  };

  const loadStudents = async () => {
    if (!currentSession) return;

    // Get students with their latest emotion reading
    const { data: studentsData } = await supabase
      .from('students')
      .select(`
        *,
        emotion_readings(*)
      `)
      .eq('session_id', currentSession.id)
      .order('name');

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
  };

  const loadAlerts = async () => {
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
  };

  const startSession = async () => {
    if (!user) return;
    setLoading(true);

    try {
      const sessionName = `Session ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`;
      
      const { data: session, error } = await supabase
        .from('sessions')
        .insert({
          session_name: sessionName,
          teacher_id: user.id,
          is_active: true,
          started_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) throw error;

      setCurrentSession(session);
      setIsSessionActive(true);
      setIsCameraOn(true);
      setIsMicOn(true);

      toast({
        title: "Session Started",
        description: "Your classroom session is now active"
      });
    } catch (error) {
      console.error('Error starting session:', error);
      toast({
        title: "Error",
        description: "Failed to start session",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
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
      setIsCameraOn(false);
      setIsMicOn(false);
      setStudents([]);
      setAlerts([]);

      toast({
        title: "Session Ended",
        description: "Your classroom session has been stopped"
      });
    } catch (error) {
      console.error('Error ending session:', error);
      toast({
        title: "Error",
        description: "Failed to end session",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const addStudent = async () => {
    if (!currentSession || !newStudentName.trim()) return;
    setLoading(true);

    try {
      const { error } = await supabase
        .from('students')
        .insert({
          name: newStudentName.trim(),
          session_id: currentSession.id,
          student_identifier: `student_${Date.now()}`
        });

      if (error) throw error;

      setNewStudentName('');
      setIsAddStudentOpen(false);
      
      toast({
        title: "Student Added",
        description: `${newStudentName} has been added to the session`
      });
    } catch (error) {
      console.error('Error adding student:', error);
      toast({
        title: "Error",
        description: "Failed to add student",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const markAlertAsRead = async (alertId: string) => {
    try {
      await supabase
        .from('alerts')
        .update({ is_read: true })
        .eq('id', alertId);
      
      setAlerts(alerts.filter(alert => alert.id !== alertId));
    } catch (error) {
      console.error('Error marking alert as read:', error);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="p-2 rounded-lg bg-primary/10">
                <Video className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">VibeLearn Dashboard</h1>
                <p className="text-muted-foreground">AI Emotion Monitoring</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Badge variant="outline" className="px-3 py-1">
                {isSessionActive ? 'Session Active' : 'Session Inactive'}
              </Badge>
              <Button variant="ghost" size="sm">
                <Settings className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={signOut}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Main Control Panel */}
          <div className="lg:col-span-2 space-y-6">
            {/* Session Controls */}
            <Card>
              <CardHeader>
                <CardTitle>Session Controls</CardTitle>
                <CardDescription>
                  Start monitoring student emotions during your class
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div className="flex space-x-3">
                    {!isSessionActive ? (
                      <Button onClick={startSession} size="lg" disabled={loading}>
                        <Video className="h-5 w-5 mr-2" />
                        {loading ? 'Starting...' : 'Start Session'}
                      </Button>
                    ) : (
                      <Button onClick={endSession} variant="destructive" size="lg" disabled={loading}>
                        <VideoOff className="h-5 w-5 mr-2" />
                        {loading ? 'Ending...' : 'End Session'}
                      </Button>
                    )}
                    
                    {isSessionActive && (
                      <Dialog open={isAddStudentOpen} onOpenChange={setIsAddStudentOpen}>
                        <DialogTrigger asChild>
                          <Button variant="outline">
                            <UserPlus className="h-4 w-4 mr-2" />
                            Add Student
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Add Student</DialogTitle>
                            <DialogDescription>
                              Add a student to the current session for emotion monitoring.
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div>
                              <Label htmlFor="studentName">Student Name</Label>
                              <Input
                                id="studentName"
                                value={newStudentName}
                                onChange={(e) => setNewStudentName(e.target.value)}
                                placeholder="Enter student name"
                                onKeyDown={(e) => e.key === 'Enter' && addStudent()}
                              />
                            </div>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setIsAddStudentOpen(false)}>
                              Cancel
                            </Button>
                            <Button onClick={addStudent} disabled={loading || !newStudentName.trim()}>
                              {loading ? 'Adding...' : 'Add Student'}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    )}
                    
                    <Button 
                      variant={isCameraOn ? "default" : "outline"}
                      onClick={() => setIsCameraOn(!isCameraOn)}
                      disabled={!isSessionActive}
                    >
                      {isCameraOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                    </Button>
                    
                    <Button 
                      variant={isMicOn ? "default" : "outline"}
                      onClick={() => setIsMicOn(!isMicOn)}
                      disabled={!isSessionActive}
                    >
                      {isMicOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                    </Button>
                  </div>
                  
                  <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                    <Users className="h-4 w-4" />
                    <span>{students.length} students connected</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Real-time Emotion Grid */}
            <Card>
              <CardHeader>
                <CardTitle>Student Emotions</CardTitle>
                <CardDescription>
                  Live emotion analysis from connected students
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!isSessionActive ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Video className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Start a session to begin monitoring student emotions</p>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {students.length === 0 ? (
                      <div className="col-span-2 text-center py-8 text-muted-foreground">
                        <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                        <p>No students added yet</p>
                        <p className="text-xs">Add students to begin emotion monitoring</p>
                      </div>
                    ) : (
                      students.map((student) => {
                        const emotion = student.latest_emotion?.emotion || 'unknown';
                        const confidence = student.latest_emotion?.confidence || 0;
                        const lastUpdate = student.latest_emotion?.timestamp 
                          ? new Date(student.latest_emotion.timestamp)
                          : new Date(student.joined_at);

                        return (
                          <div key={student.id} className="flex items-center space-x-3 p-3 rounded-lg border bg-card/50">
                            <Avatar>
                              <AvatarFallback>
                                {student.name.split(' ').map(n => n[0]).join('')}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1">
                              <div className="flex items-center justify-between">
                                <p className="font-medium">{student.name}</p>
                                <div className="flex items-center space-x-2">
                                  <div className={`w-3 h-3 rounded-full ${student.is_connected ? 'bg-green-500' : 'bg-gray-400'}`} />
                                  {student.latest_emotion && (
                                    <>
                                      {getEmotionIcon(emotion)}
                                      <Badge 
                                        variant="secondary" 
                                        className={`${getEmotionColor(emotion)} text-white border-none`}
                                      >
                                        {emotion}
                                      </Badge>
                                    </>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center justify-between mt-1">
                                <p className="text-xs text-muted-foreground">
                                  {student.latest_emotion 
                                    ? `Confidence: ${Math.round(confidence * 100)}%`
                                    : 'No emotion data yet'
                                  }
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {lastUpdate.toLocaleTimeString()}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Sidebar - Analytics & Alerts */}
          <div className="space-y-6">
            {/* Class Overview */}
            <Card>
              <CardHeader>
                <CardTitle>Class Overview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-sm">
                    <span>Overall Mood</span>
                    <Badge variant="outline">{getOverallMood()}</Badge>
                  </div>
                </div>
                <Separator />
                <div className="space-y-2">
                  {(() => {
                    const counts = getEmotionCounts();
                    return (
                      <>
                        <div className="flex justify-between text-sm">
                          <span>Engaged</span>
                          <span className="text-green-600">{counts.engaged}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Confused</span>
                          <span className="text-yellow-600">{counts.confused}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Bored</span>
                          <span className="text-red-600">{counts.bored}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Excited</span>
                          <span className="text-blue-600">{counts.excited}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Frustrated</span>
                          <span className="text-orange-600">{counts.frustrated}</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </CardContent>
            </Card>

            {/* Alerts */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <AlertTriangle className="h-5 w-5 text-orange-500" />
                  <span>Active Alerts</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!isSessionActive ? (
                  <p className="text-sm text-muted-foreground">No active session</p>
                ) : alerts.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No active alerts</p>
                ) : (
                  <div className="space-y-3">
                    {alerts.map((alert) => (
                      <div 
                        key={alert.id}
                        className={`p-3 rounded-lg border cursor-pointer hover:opacity-80 ${
                          alert.alert_type === 'confusion' ? 'bg-yellow-500/10 border-yellow-500/20' :
                          alert.alert_type === 'boredom' ? 'bg-red-500/10 border-red-500/20' :
                          alert.alert_type === 'frustration' ? 'bg-orange-500/10 border-orange-500/20' :
                          'bg-blue-500/10 border-blue-500/20'
                        }`}
                        onClick={() => markAlertAsRead(alert.id)}
                      >
                        <div className="flex items-start space-x-2">
                          {alert.alert_type === 'confusion' && <Brain className="h-4 w-4 text-yellow-600 mt-0.5" />}
                          {alert.alert_type === 'boredom' && <TrendingUp className="h-4 w-4 text-red-600 mt-0.5 rotate-180" />}
                          {alert.alert_type === 'frustration' && <AlertTriangle className="h-4 w-4 text-orange-600 mt-0.5" />}
                          <div className="flex-1">
                            <p className="text-sm font-medium capitalize">{alert.alert_type} Alert</p>
                            <p className="text-xs text-muted-foreground">
                              {alert.message}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {new Date(alert.created_at).toLocaleTimeString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button variant="outline" size="sm" className="w-full" disabled={!isSessionActive}>
                  Take Screenshot
                </Button>
                <Button variant="outline" size="sm" className="w-full" disabled={!isSessionActive}>
                  Export Report
                </Button>
                <Button variant="outline" size="sm" className="w-full" disabled={!isSessionActive}>
                  Send Engagement Prompt
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;