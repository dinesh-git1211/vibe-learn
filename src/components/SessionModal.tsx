import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CalendarIcon, Clock, Video } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { validateSessionName, sanitizeInput } from '@/utils/validation';
import { toast } from '@/hooks/use-toast';

interface SessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSchedule: (sessionData: {
    name: string;
    subject: string;
    description: string;
    scheduledDate: Date;
    scheduledTime: string;
    platform: string;
  }) => void;
}

export function SessionModal({ isOpen, onClose, onSchedule }: SessionModalProps) {
  const [sessionName, setSessionName] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledDate, setScheduledDate] = useState<Date>();
  const [scheduledTime, setScheduledTime] = useState('');
  const [platform, setPlatform] = useState('zoom');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate session name
    const nameValidation = validateSessionName(sessionName);
    if (!nameValidation.isValid) {
      toast({
        title: "Invalid Session Name",
        description: nameValidation.error,
        variant: "destructive",
      });
      return;
    }
    
    // Validate required fields
    if (!subject.trim()) {
      toast({
        title: "Subject Required",
        description: "Please enter a subject area",
        variant: "destructive",
      });
      return;
    }
    if (!scheduledDate) {
      toast({
        title: "Date Required", 
        description: "Please select a scheduled date",
        variant: "destructive",
      });
      return;
    }
    if (!scheduledTime) {
      toast({
        title: "Time Required",
        description: "Please select a scheduled time", 
        variant: "destructive",
      });
      return;
    }
    
    // Sanitize inputs before submission
    const sanitizedData = {
      name: sanitizeInput(sessionName),
      subject: sanitizeInput(subject),
      description: sanitizeInput(description),
      scheduledDate,
      scheduledTime,
      platform,
    };
    
    onSchedule(sanitizedData);
    
    // Reset form
    setSessionName('');
    setSubject('');
    setDescription('');
    setScheduledDate(undefined);
    setScheduledTime('');
    setPlatform('zoom');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Schedule New Session</DialogTitle>
          <DialogDescription>
            Fill in the details below to schedule a new teaching session.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="sessionName">Session Name</Label>
            <Input
              id="sessionName"
              value={sessionName}
              onChange={(e) => setSessionName(e.target.value)}
              placeholder="Enter session name"
              required
            />
          </div>
          
          <div>
            <Label htmlFor="subject">Subject Area</Label>
            <Input
              id="subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Mathematics, Science"
              required
            />
          </div>
          
          <div>
            <Label htmlFor="description">Description (Optional)</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Session description..."
              className="min-h-[80px]"
            />
          </div>
          
          <div>
            <Label>Scheduled Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !scheduledDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {scheduledDate ? format(scheduledDate, "PPP") : "Pick a date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={scheduledDate}
                  onSelect={setScheduledDate}
                  disabled={(date) => date < new Date()}
                />
              </PopoverContent>
            </Popover>
          </div>
          
          <div>
            <Label htmlFor="time">Scheduled Time</Label>
            <div className="relative">
              <Clock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="time"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="pl-10"
                required
              />
            </div>
          </div>
          
          <div>
            <Label htmlFor="platform">Meeting Platform</Label>
            <Select value={platform} onValueChange={setPlatform}>
              <SelectTrigger className="w-full">
                <div className="flex items-center">
                  <Video className="mr-2 h-4 w-4" />
                  <SelectValue placeholder="Choose platform" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="zoom">Zoom</SelectItem>
                <SelectItem value="google-meet">Google Meet</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button 
              type="submit" 
              className="flex-1"
              onClick={() => console.log('Schedule button clicked!')}
            >
              Schedule Session
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}