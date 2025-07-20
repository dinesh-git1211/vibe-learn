import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Copy, ExternalLink, Users, Calendar, Clock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface VideoCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionName: string;
  meetingUrl: string;
  startTime: string;
}

export function VideoCallModal({ 
  isOpen, 
  onClose, 
  sessionName, 
  meetingUrl, 
  startTime 
}: VideoCallModalProps) {
  const { toast } = useToast();

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied!",
        description: "Meeting link copied to clipboard",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const openInNewTab = () => {
    window.open(meetingUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Video Meeting Ready
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="bg-muted/50 p-4 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{sessionName}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4" />
              <span>Started at {startTime}</span>
            </div>
          </div>
          
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Meeting Link</span>
              <Badge variant="secondary" className="text-xs">Live</Badge>
            </div>
            <div className="flex items-center gap-2 p-3 bg-background border rounded-lg">
              <div className="flex-1 text-sm font-mono text-muted-foreground break-all">
                {meetingUrl}
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => copyToClipboard(meetingUrl)}
                className="shrink-0"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
          
          <Separator />
          
          <div className="space-y-3">
            <div className="text-sm text-muted-foreground">
              Share this link with your students to let them join the session.
            </div>
            
            <div className="flex gap-2">
              <Button onClick={openInNewTab} className="flex-1">
                <ExternalLink className="mr-2 h-4 w-4" />
                Join Meeting
              </Button>
              <Button 
                variant="outline" 
                onClick={() => copyToClipboard(meetingUrl)}
                className="flex-1"
              >
                <Copy className="mr-2 h-4 w-4" />
                Copy Link
              </Button>
            </div>
            
            <Button variant="outline" onClick={onClose} className="w-full">
              Continue Monitoring
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}