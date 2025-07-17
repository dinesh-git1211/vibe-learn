import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Loader2, GraduationCap } from 'lucide-react';

const Index = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null; // Will redirect to auth
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-6">
        <div className="flex justify-center">
          <div className="p-4 rounded-full bg-primary/10">
            <GraduationCap className="h-12 w-12 text-primary" />
          </div>
        </div>
        <div>
          <h1 className="text-4xl font-bold mb-4">Welcome to VibeLearn</h1>
          <p className="text-xl text-muted-foreground mb-6">
            AI Emotional Mirror for Online Classrooms
          </p>
          <p className="text-muted-foreground mb-4">
            Hello, {user.email}! Ready to transform your classroom experience?
          </p>
        </div>
        <Button 
          size="lg"
          onClick={() => {
            // TODO: Navigate to dashboard when built
            console.log('Navigate to dashboard');
          }}
        >
          Start Teaching
        </Button>
      </div>
    </div>
  );
};

export default Index;
