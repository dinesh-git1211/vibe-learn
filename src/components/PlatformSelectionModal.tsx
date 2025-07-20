import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Video, Users } from 'lucide-react';

interface PlatformSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPlatform: (platform: 'zoom' | 'google-meet') => void;
}

export function PlatformSelectionModal({ isOpen, onClose, onSelectPlatform }: PlatformSelectionModalProps) {
  const handlePlatformSelect = (platform: 'zoom' | 'google-meet') => {
    onSelectPlatform(platform);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Video className="h-5 w-5" />
            Choose Meeting Platform
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 pt-4">
          <p className="text-sm text-muted-foreground text-center">
            Select your preferred platform to start the session
          </p>
          
          <div className="grid grid-cols-1 gap-3">
            <Button
              variant="outline"
              className="h-16 flex-col gap-2 hover:bg-blue-50 hover:border-blue-200"
              onClick={() => handlePlatformSelect('zoom')}
            >
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-blue-500 rounded flex items-center justify-center">
                  <Video className="h-4 w-4 text-white" />
                </div>
                <span className="font-medium">Zoom</span>
              </div>
              <span className="text-xs text-muted-foreground">Start Zoom meeting</span>
            </Button>
            
            <Button
              variant="outline"
              className="h-16 flex-col gap-2 hover:bg-green-50 hover:border-green-200"
              onClick={() => handlePlatformSelect('google-meet')}
            >
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-green-500 rounded flex items-center justify-center">
                  <Users className="h-4 w-4 text-white" />
                </div>
                <span className="font-medium">Google Meet</span>
              </div>
              <span className="text-xs text-muted-foreground">Start Google Meet</span>
            </Button>
          </div>
          
          <Button 
            variant="ghost" 
            onClick={onClose}
            className="w-full mt-4"
          >
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}