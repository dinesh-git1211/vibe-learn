import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { X, ArrowRight, Lightbulb } from 'lucide-react';

interface OnboardingTooltipProps {
  show: boolean;
  onDismiss: () => void;
}

export function OnboardingTooltip({ show, onDismiss }: OnboardingTooltipProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const steps = [
    {
      title: "Welcome to VibeLearn!",
      content: "Monitor your students' emotions in real-time during online sessions.",
      position: "center"
    },
    {
      title: "Start Your First Session",
      content: "Click 'Start Session' to begin monitoring and create a video meeting link.",
      position: "left"
    },
    {
      title: "View Real-time Emotions",
      content: "Watch live emotion analysis from student webcams in the center panel.",
      position: "center"
    },
    {
      title: "Monitor Class Overview",
      content: "Track overall mood and individual emotion counts in the right panel.",
      position: "right"
    }
  ];

  useEffect(() => {
    if (!show) {
      setCurrentStep(0);
    }
  }, [show]);

  const nextStep = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      onDismiss();
    }
  };

  const skipTour = () => {
    onDismiss();
  };

  if (!show) return null;

  const currentStepData = steps[currentStep];

  return (
    <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <Card className="max-w-md w-full animate-fade-in">
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <div className="shrink-0 w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
              <Lightbulb className="h-4 w-4 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg mb-2">{currentStepData.title}</h3>
              <p className="text-muted-foreground mb-4">{currentStepData.content}</p>
              
              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  {steps.map((_, index) => (
                    <div
                      key={index}
                      className={`w-2 h-2 rounded-full transition-colors ${
                        index === currentStep ? 'bg-primary' : 'bg-muted'
                      }`}
                    />
                  ))}
                </div>
                
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={skipTour}>
                    Skip Tour
                  </Button>
                  <Button size="sm" onClick={nextStep}>
                    {currentStep === steps.length - 1 ? (
                      "Get Started"
                    ) : (
                      <>
                        Next
                        <ArrowRight className="ml-1 h-3 w-3" />
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onDismiss}
              className="shrink-0 -mt-2 -mr-2"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}