import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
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
  LogOut
} from 'lucide-react';

interface StudentEmotion {
  id: string;
  name: string;
  emotion: 'engaged' | 'confused' | 'bored' | 'excited' | 'frustrated';
  confidence: number;
  lastUpdate: Date;
}

const Dashboard = () => {
  const { user, signOut } = useAuth();
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isMicOn, setIsMicOn] = useState(false);
  const [students] = useState<StudentEmotion[]>([
    {
      id: '1',
      name: 'Alex Chen',
      emotion: 'engaged',
      confidence: 0.85,
      lastUpdate: new Date()
    },
    {
      id: '2', 
      name: 'Sarah Johnson',
      emotion: 'confused',
      confidence: 0.72,
      lastUpdate: new Date()
    },
    {
      id: '3',
      name: 'Mike Rodriguez',
      emotion: 'bored',
      confidence: 0.68,
      lastUpdate: new Date()
    },
    {
      id: '4',
      name: 'Emma Wilson',
      emotion: 'excited',
      confidence: 0.91,
      lastUpdate: new Date()
    }
  ]);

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
    const moodCounts = students.reduce((acc, student) => {
      acc[student.emotion] = (acc[student.emotion] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const dominant = Object.entries(moodCounts).reduce((a, b) => 
      moodCounts[a[0]] > moodCounts[b[0]] ? a : b
    );

    return dominant[0];
  };

  const startSession = () => {
    setIsSessionActive(true);
    setIsCameraOn(true);
    setIsMicOn(true);
  };

  const endSession = () => {
    setIsSessionActive(false);
    setIsCameraOn(false);
    setIsMicOn(false);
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
                      <Button onClick={startSession} size="lg">
                        <Video className="h-5 w-5 mr-2" />
                        Start Session
                      </Button>
                    ) : (
                      <Button onClick={endSession} variant="destructive" size="lg">
                        <VideoOff className="h-5 w-5 mr-2" />
                        End Session
                      </Button>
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
                    {students.map((student) => (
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
                              {getEmotionIcon(student.emotion)}
                              <Badge 
                                variant="secondary" 
                                className={`${getEmotionColor(student.emotion)} text-white border-none`}
                              >
                                {student.emotion}
                              </Badge>
                            </div>
                          </div>
                          <div className="flex items-center justify-between mt-1">
                            <p className="text-xs text-muted-foreground">
                              Confidence: {Math.round(student.confidence * 100)}%
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {student.lastUpdate.toLocaleTimeString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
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
                  <div className="flex justify-between text-sm">
                    <span>Engaged</span>
                    <span className="text-green-600">1</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Confused</span>
                    <span className="text-yellow-600">1</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Bored</span>
                    <span className="text-red-600">1</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Excited</span>
                    <span className="text-blue-600">1</span>
                  </div>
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
                ) : (
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                      <div className="flex items-start space-x-2">
                        <Brain className="h-4 w-4 text-yellow-600 mt-0.5" />
                        <div>
                          <p className="text-sm font-medium">Confusion Detected</p>
                          <p className="text-xs text-muted-foreground">
                            Sarah seems confused. Consider clarifying current topic.
                          </p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                      <div className="flex items-start space-x-2">
                        <TrendingUp className="h-4 w-4 text-red-600 mt-0.5 rotate-180" />
                        <div>
                          <p className="text-sm font-medium">Low Engagement</p>
                          <p className="text-xs text-muted-foreground">
                            Mike appears bored. Try interactive elements.
                          </p>
                        </div>
                      </div>
                    </div>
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