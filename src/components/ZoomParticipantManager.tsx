import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/components/ui/use-toast';
import { Users, UserPlus, UserMinus, RefreshCw } from 'lucide-react';

interface ZoomParticipant {
  id: string;
  name: string;
  zoomParticipantId?: string;
  zoomUserId?: string;
  isConnected: boolean;
  joinedAt: string;
  lastSeen: string;
}

interface ZoomParticipantManagerProps {
  sessionId: string;
  onParticipantsUpdate?: (participants: ZoomParticipant[]) => void;
}

const ZoomParticipantManager: React.FC<ZoomParticipantManagerProps> = ({
  sessionId,
  onParticipantsUpdate
}) => {
  const [participants, setParticipants] = useState<ZoomParticipant[]>([]);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  // Load participants from database
  const loadParticipants = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('session_id', sessionId)
        .order('joined_at', { ascending: false });

      if (error) throw error;

      const participantList: ZoomParticipant[] = data.map(student => ({
        id: student.id,
        name: student.name,
        zoomParticipantId: student.zoom_participant_id,
        zoomUserId: student.zoom_user_id,
        isConnected: student.is_connected,
        joinedAt: student.joined_at,
        lastSeen: student.updated_at
      }));

      setParticipants(participantList);
      onParticipantsUpdate?.(participantList);
    } catch (error) {
      console.error('Error loading participants:', error);
      toast({
        title: "Failed to Load Participants",
        description: "Could not fetch participant list",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Set up real-time subscriptions
  useEffect(() => {
    loadParticipants();

    const channel = supabase
      .channel('participants-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'students',
          filter: `session_id=eq.${sessionId}`
        },
        (payload) => {
          console.log('Participant change:', payload);
          loadParticipants(); // Reload on any change
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  // Manually add a participant (for testing or manual management)
  const addManualParticipant = async () => {
    const name = prompt('Enter participant name:');
    if (!name) return;

    try {
      const { error } = await supabase
        .from('students')
        .insert({
          session_id: sessionId,
          name: name.trim(),
          student_identifier: name.toLowerCase().replace(/\s+/g, '_'),
          is_connected: true
        });

      if (error) throw error;

      toast({
        title: "Participant Added",
        description: `${name} has been added to the session`,
      });
    } catch (error) {
      console.error('Error adding participant:', error);
      toast({
        title: "Failed to Add Participant",
        description: "Could not add participant to session",
        variant: "destructive",
      });
    }
  };

  // Remove a participant
  const removeParticipant = async (participantId: string, participantName: string) => {
    try {
      const { error } = await supabase
        .from('students')
        .delete()
        .eq('id', participantId);

      if (error) throw error;

      toast({
        title: "Participant Removed",
        description: `${participantName} has been removed from the session`,
      });
    } catch (error) {
      console.error('Error removing participant:', error);
      toast({
        title: "Failed to Remove Participant",
        description: "Could not remove participant from session",
        variant: "destructive",
      });
    }
  };

  // Toggle participant connection status
  const toggleParticipantConnection = async (participantId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('students')
        .update({ is_connected: !currentStatus })
        .eq('id', participantId);

      if (error) throw error;
    } catch (error) {
      console.error('Error updating participant status:', error);
      toast({
        title: "Failed to Update Status",
        description: "Could not update participant connection status",
        variant: "destructive",
      });
    }
  };

  const getConnectionStatusColor = (isConnected: boolean): string => {
    return isConnected ? 'bg-green-500' : 'bg-gray-500';
  };

  const formatTime = (dateString: string): string => {
    return new Date(dateString).toLocaleTimeString();
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Zoom Participants
            <Badge variant="outline">
              {participants.filter(p => p.isConnected).length} / {participants.length}
            </Badge>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={loadParticipants}
              variant="outline"
              size="sm"
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
            <Button
              onClick={addManualParticipant}
              variant="outline"
              size="sm"
            >
              <UserPlus className="h-4 w-4" />
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {participants.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No participants yet</p>
            <p className="text-sm">Participants will appear when they join the Zoom meeting</p>
          </div>
        ) : (
          <div className="space-y-3">
            {participants.map((participant) => (
              <div
                key={participant.id}
                className="flex items-center justify-between p-3 border rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-3 h-3 rounded-full ${getConnectionStatusColor(participant.isConnected)}`}
                  />
                  <div>
                    <h4 className="font-medium">{participant.name}</h4>
                    <p className="text-sm text-muted-foreground">
                      Joined: {formatTime(participant.joinedAt)}
                      {participant.zoomParticipantId && (
                        <span className="ml-2">• Zoom ID: {participant.zoomParticipantId}</span>
                      )}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Badge 
                    variant={participant.isConnected ? "default" : "secondary"}
                    className="cursor-pointer"
                    onClick={() => toggleParticipantConnection(participant.id, participant.isConnected)}
                  >
                    {participant.isConnected ? 'Connected' : 'Disconnected'}
                  </Badge>
                  
                  <Button
                    onClick={() => removeParticipant(participant.id, participant.name)}
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                  >
                    <UserMinus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Instructions */}
        <div className="mt-4 p-3 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">How it works:</h4>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Participants automatically appear when they join your Zoom meeting</li>
            <li>• Use screen sharing to capture the Zoom window for emotion analysis</li>
            <li>• Assign detected faces to participants using the emotion monitor</li>
            <li>• Connection status updates in real-time via Zoom webhooks</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
};

export default ZoomParticipantManager;