-- Create classroom sessions table
CREATE TABLE public.sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL REFERENCES public.profiles(user_id),
  session_name TEXT NOT NULL,
  subject_area TEXT,
  is_active BOOLEAN NOT NULL DEFAULT false,
  started_at TIMESTAMP WITH TIME ZONE,
  ended_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create students table
CREATE TABLE public.students (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  student_identifier TEXT NOT NULL, -- could be student ID or unique code
  joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_connected BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(session_id, student_identifier)
);

-- Create emotion readings table
CREATE TABLE public.emotion_readings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  emotion TEXT NOT NULL CHECK (emotion IN ('engaged', 'confused', 'bored', 'excited', 'frustrated')),
  confidence DECIMAL(3,2) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create alerts table
CREATE TABLE public.alerts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('confusion', 'boredom', 'low_engagement', 'frustration')),
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emotion_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for sessions
CREATE POLICY "Teachers can manage their own sessions" 
ON public.sessions 
FOR ALL 
USING (teacher_id = auth.uid());

-- Create RLS policies for students
CREATE POLICY "Teachers can manage students in their sessions" 
ON public.students 
FOR ALL 
USING (
  session_id IN (
    SELECT id FROM public.sessions WHERE teacher_id = auth.uid()
  )
);

-- Create RLS policies for emotion readings
CREATE POLICY "Teachers can view emotion readings from their sessions" 
ON public.emotion_readings 
FOR SELECT 
USING (
  student_id IN (
    SELECT s.id FROM public.students s
    JOIN public.sessions sess ON s.session_id = sess.id
    WHERE sess.teacher_id = auth.uid()
  )
);

CREATE POLICY "System can insert emotion readings" 
ON public.emotion_readings 
FOR INSERT 
WITH CHECK (true); -- This will be restricted by API keys in practice

-- Create RLS policies for alerts
CREATE POLICY "Teachers can manage alerts from their sessions" 
ON public.alerts 
FOR ALL 
USING (
  session_id IN (
    SELECT id FROM public.sessions WHERE teacher_id = auth.uid()
  )
);

-- Create indexes for better performance
CREATE INDEX idx_sessions_teacher_id ON public.sessions(teacher_id);
CREATE INDEX idx_sessions_active ON public.sessions(is_active) WHERE is_active = true;
CREATE INDEX idx_students_session_id ON public.students(session_id);
CREATE INDEX idx_emotion_readings_student_id ON public.emotion_readings(student_id);
CREATE INDEX idx_emotion_readings_timestamp ON public.emotion_readings(timestamp DESC);
CREATE INDEX idx_alerts_session_id ON public.alerts(session_id);
CREATE INDEX idx_alerts_unread ON public.alerts(is_read) WHERE is_read = false;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_sessions_updated_at
  BEFORE UPDATE ON public.sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_students_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_alerts_updated_at
  BEFORE UPDATE ON public.alerts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();