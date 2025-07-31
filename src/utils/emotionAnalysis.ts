import { pipeline, env } from '@huggingface/transformers';

// Configure transformers.js to use browser cache and WebGPU for better performance
env.allowLocalModels = false;
env.useBrowserCache = true;

// Emotion labels mapping
export const EMOTION_LABELS = {
  'happy': 'Excited',
  'surprise': 'Engaged', 
  'neutral': 'Engaged',
  'sadness': 'Bored',
  'anger': 'Frustrated',
  'fear': 'Confused',
  'disgust': 'Frustrated'
} as const;

export type EmotionType = 'Engaged' | 'Confused' | 'Bored' | 'Excited' | 'Frustrated';

export interface EmotionResult {
  emotion: EmotionType;
  confidence: number;
  studentName?: string;
  faceBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export class EmotionAnalyzer {
  private classifier: any = null;
  private isInitialized = false;
  private studentFaces: Map<string, Float32Array> = new Map();

  async initialize() {
    if (this.isInitialized) return;

    try {
      console.log('Initializing emotion analyzer...');
      
      // Load emotion classification model
      this.classifier = await pipeline(
        'image-classification',
        'onnx-community/emotion-ferplus-8',
        { device: 'webgpu' }
      );
      
      this.isInitialized = true;
      console.log('Emotion analyzer initialized successfully');
    } catch (error) {
      console.error('Failed to initialize emotion analyzer:', error);
      // Fallback to CPU if WebGPU fails
      try {
        this.classifier = await pipeline(
          'image-classification',
          'onnx-community/emotion-ferplus-8'
        );
        this.isInitialized = true;
        console.log('Emotion analyzer initialized with CPU fallback');
      } catch (fallbackError) {
        console.error('Failed to initialize emotion analyzer with CPU fallback:', fallbackError);
        throw fallbackError;
      }
    }
  }

  async detectFaces(imageData: ImageData): Promise<Array<{ x: number; y: number; width: number; height: number }>> {
    // Simple face detection using basic image processing
    // In a real implementation, you'd use a proper face detection model
    const canvas = document.createElement('canvas');
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    const ctx = canvas.getContext('2d')!;
    ctx.putImageData(imageData, 0, 0);

    // For demo purposes, return a centered face box
    // In production, use a proper face detection model
    return [{
      x: imageData.width * 0.25,
      y: imageData.height * 0.25,
      width: imageData.width * 0.5,
      height: imageData.height * 0.5
    }];
  }

  async analyzeEmotion(canvas: HTMLCanvasElement, studentName?: string): Promise<EmotionResult[]> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Cannot get canvas context');

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      
      // Convert to image for emotion analysis
      const imageCanvas = document.createElement('canvas');
      imageCanvas.width = canvas.width;
      imageCanvas.height = canvas.height;
      const imageCtx = imageCanvas.getContext('2d')!;
      imageCtx.putImageData(imageData, 0, 0);

      // Detect faces
      const faces = await this.detectFaces(imageData);
      const results: EmotionResult[] = [];

      for (const face of faces) {
        // Extract face region
        const faceCanvas = document.createElement('canvas');
        faceCanvas.width = face.width;
        faceCanvas.height = face.height;
        const faceCtx = faceCanvas.getContext('2d')!;
        
        faceCtx.drawImage(
          imageCanvas,
          face.x, face.y, face.width, face.height,
          0, 0, face.width, face.height
        );

        // Analyze emotion
        const emotions = await this.classifier(faceCanvas.toDataURL());
        
        if (emotions && emotions.length > 0) {
          const topEmotion = emotions[0];
          const mappedEmotion = EMOTION_LABELS[topEmotion.label as keyof typeof EMOTION_LABELS] || 'Engaged';
          
          results.push({
            emotion: mappedEmotion,
            confidence: topEmotion.score,
            studentName: studentName || 'Unknown Student',
            faceBox: face
          });
        }
      }

      return results;
    } catch (error) {
      console.error('Error analyzing emotion:', error);
      // Return default result on error
      return [{
        emotion: 'Engaged',
        confidence: 0.5,
        studentName: studentName || 'Unknown Student'
      }];
    }
  }

  // Store student face for recognition
  learnStudentFace(studentName: string, faceEmbedding: Float32Array) {
    this.studentFaces.set(studentName, faceEmbedding);
  }

  // Get list of learned students
  getLearnedStudents(): string[] {
    return Array.from(this.studentFaces.keys());
  }
}

// Singleton instance
export const emotionAnalyzer = new EmotionAnalyzer();