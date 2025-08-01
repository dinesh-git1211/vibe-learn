import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Camera, Mic, Shield, Eye } from 'lucide-react';

interface PrivacyConsentModalProps {
  isOpen: boolean;
  onConsent: (permissions: { camera: boolean; microphone: boolean; emotionMonitoring: boolean }) => void;
  onDecline: () => void;
}

export const PrivacyConsentModal = ({ isOpen, onConsent, onDecline }: PrivacyConsentModalProps) => {
  const [permissions, setPermissions] = useState({
    camera: false,
    microphone: false,
    emotionMonitoring: false
  });

  const handlePermissionChange = (type: keyof typeof permissions, checked: boolean) => {
    setPermissions(prev => ({ ...prev, [type]: checked }));
  };

  const handleConsent = () => {
    onConsent(permissions);
  };

  const canProceed = permissions.camera && permissions.microphone;

  return (
    <Dialog open={isOpen} onOpenChange={onDecline}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Privacy & Permissions
          </DialogTitle>
          <DialogDescription>
            VibeLearn requires certain permissions to provide the best learning experience. 
            Please review and grant the necessary permissions.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-start space-x-3">
              <Checkbox
                id="camera"
                checked={permissions.camera}
                onCheckedChange={(checked) => handlePermissionChange('camera', checked as boolean)}
              />
              <div className="space-y-1">
                <label htmlFor="camera" className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <Camera className="h-4 w-4" />
                  Camera Access (Required)
                </label>
                <p className="text-xs text-muted-foreground">
                  Used for video calls and optional emotion monitoring during sessions.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <Checkbox
                id="microphone"
                checked={permissions.microphone}
                onCheckedChange={(checked) => handlePermissionChange('microphone', checked as boolean)}
              />
              <div className="space-y-1">
                <label htmlFor="microphone" className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <Mic className="h-4 w-4" />
                  Microphone Access (Required)
                </label>
                <p className="text-xs text-muted-foreground">
                  Used for audio communication during video calls and sessions.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <Checkbox
                id="emotion"
                checked={permissions.emotionMonitoring}
                onCheckedChange={(checked) => handlePermissionChange('emotionMonitoring', checked as boolean)}
              />
              <div className="space-y-1">
                <label htmlFor="emotion" className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <Eye className="h-4 w-4" />
                  Emotion Monitoring (Optional)
                </label>
                <p className="text-xs text-muted-foreground">
                  Analyzes facial expressions to help understand student engagement. 
                  Can be disabled at any time in settings.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-muted/50 p-3 rounded-lg text-xs text-muted-foreground">
            <p className="font-medium mb-1">Privacy Notice:</p>
            <p>
              • Video and audio data is processed locally when possible<br/>
              • Emotion data is anonymized and used only for engagement insights<br/>
              • You can revoke permissions at any time in your browser settings<br/>
              • Data is not shared with third parties without explicit consent
            </p>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={onDecline} className="flex-1">
              Cancel
            </Button>
            <Button 
              onClick={handleConsent} 
              disabled={!canProceed}
              className="flex-1"
            >
              Grant Permissions
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};