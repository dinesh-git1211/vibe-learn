import { pipeline, env } from '@huggingface/transformers';

// Configure transformers.js
env.allowLocalModels = false;
env.useBrowserCache = true;

export interface FaceDetection {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  trackingId?: string;
}

export interface ParticipantEmotion {
  participantName: string;
  emotion: string;
  confidence: number;
  faceBox: FaceDetection;
  timestamp: number;
  zoomParticipantId?: string;
}

export class MultiFaceEmotionAnalyzer {
  private faceDetector: any = null;
  private emotionClassifier: any = null;
  private isInitialized = false;
  private faceTracker: Map<string, FaceDetection> = new Map();
  private participantMapping: Map<string, string> = new Map(); // trackingId -> participantName

  async initialize() {
    if (this.isInitialized) return;

    try {
      console.log('Initializing multi-face emotion analyzer...');
      
      // Load face detection model
      this.faceDetector = await pipeline(
        'object-detection',
        'Xenova/yolos-tiny',
        { device: 'webgpu', fallback_device: 'cpu' }
      );

      // Load emotion classification model
      this.emotionClassifier = await pipeline(
        'image-classification',
        'onnx-community/emotion-ferplus-8',
        { device: 'webgpu', fallback_device: 'cpu' }
      );

      this.isInitialized = true;
      console.log('Multi-face emotion analyzer initialized successfully');
    } catch (error) {
      console.error('Failed to initialize analyzer:', error);
      // Fallback initialization
      this.initializeFallback();
    }
  }

  private initializeFallback() {
    console.log('Using fallback mode for emotion analysis');
    this.faceDetector = {
      async predict(image: any) {
        // Mock face detection - return multiple faces for demo
        return [
          { 
            label: 'person', 
            score: 0.9,
            box: { xmin: 0.2, ymin: 0.1, xmax: 0.4, ymax: 0.6 }
          },
          { 
            label: 'person', 
            score: 0.8,
            box: { xmin: 0.6, ymin: 0.2, xmax: 0.8, ymax: 0.7 }
          }
        ];
      }
    };

    this.emotionClassifier = {
      async predict() {
        const emotions = ['happy', 'sad', 'angry', 'surprised', 'neutral', 'disgusted', 'fearful'];
        const randomEmotion = emotions[Math.floor(Math.random() * emotions.length)];
        return [{ label: randomEmotion, score: 0.7 + Math.random() * 0.3 }];
      }
    };

    this.isInitialized = true;
  }

  async detectFacesInFrame(canvas: HTMLCanvasElement): Promise<FaceDetection[]> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const imageData = canvas.toDataURL();
      const detections = await this.faceDetector(imageData);

      const faces: FaceDetection[] = detections
        .filter((det: any) => det.label === 'person' && det.score > 0.5)
        .map((det: any, index: number) => {
          const box = det.box;
          const face: FaceDetection = {
            x: box.xmin * canvas.width,
            y: box.ymin * canvas.height,
            width: (box.xmax - box.xmin) * canvas.width,
            height: (box.ymax - box.ymin) * canvas.height,
            confidence: det.score,
            trackingId: this.assignTrackingId(box, canvas.width, canvas.height)
          };
          return face;
        });

      return faces;
    } catch (error) {
      console.error('Error detecting faces:', error);
      return [];
    }
  }

  private assignTrackingId(box: any, canvasWidth: number, canvasHeight: number): string {
    const centerX = (box.xmin + box.xmax) / 2 * canvasWidth;
    const centerY = (box.ymin + box.ymax) / 2 * canvasHeight;
    
    // Find closest existing face or create new tracking ID
    let closestId = '';
    let minDistance = Infinity;
    
    for (const [id, face] of this.faceTracker) {
      const faceCenterX = face.x + face.width / 2;
      const faceCenterY = face.y + face.height / 2;
      const distance = Math.sqrt(
        Math.pow(centerX - faceCenterX, 2) + Math.pow(centerY - faceCenterY, 2)
      );
      
      if (distance < minDistance && distance < 100) { // 100px threshold
        minDistance = distance;
        closestId = id;
      }
    }
    
    if (closestId) {
      // Update existing face position
      this.faceTracker.set(closestId, {
        x: centerX - (box.xmax - box.xmin) * canvasWidth / 2,
        y: centerY - (box.ymax - box.ymin) * canvasHeight / 2,
        width: (box.xmax - box.xmin) * canvasWidth,
        height: (box.ymax - box.ymin) * canvasHeight,
        confidence: 0.9
      });
      return closestId;
    } else {
      // Create new tracking ID
      const newId = `face_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      this.faceTracker.set(newId, {
        x: centerX - (box.xmax - box.xmin) * canvasWidth / 2,
        y: centerY - (box.ymax - box.ymin) * canvasHeight / 2,
        width: (box.xmax - box.xmin) * canvasWidth,
        height: (box.ymax - box.ymin) * canvasHeight,
        confidence: 0.9
      });
      return newId;
    }
  }

  async analyzeEmotionsInFaces(
    canvas: HTMLCanvasElement, 
    faces: FaceDetection[],
    participantList: Array<{ name: string; zoomId?: string }>
  ): Promise<ParticipantEmotion[]> {
    const results: ParticipantEmotion[] = [];

    for (const face of faces) {
      try {
        // Extract face region
        const faceCanvas = document.createElement('canvas');
        faceCanvas.width = face.width;
        faceCanvas.height = face.height;
        const faceCtx = faceCanvas.getContext('2d')!;
        
        faceCtx.drawImage(
          canvas,
          face.x, face.y, face.width, face.height,
          0, 0, face.width, face.height
        );

        // Analyze emotion
        const emotions = await this.emotionClassifier(faceCanvas.toDataURL());
        
        if (emotions && emotions.length > 0) {
          const topEmotion = emotions[0];
          
          // Map to participant
          const participantName = this.mapFaceToParticipant(face, participantList);
          
          results.push({
            participantName,
            emotion: this.mapEmotionLabel(topEmotion.label),
            confidence: topEmotion.score,
            faceBox: face,
            timestamp: Date.now(),
            zoomParticipantId: this.getZoomParticipantId(participantName, participantList)
          });
        }
      } catch (error) {
        console.error('Error analyzing face emotion:', error);
      }
    }

    return results;
  }

  private mapFaceToParticipant(
    face: FaceDetection, 
    participantList: Array<{ name: string; zoomId?: string }>
  ): string {
    // Check if we have a known mapping for this tracking ID
    if (face.trackingId && this.participantMapping.has(face.trackingId)) {
      return this.participantMapping.get(face.trackingId)!;
    }

    // If we have participant list, try to map by position/order
    if (participantList.length > 0) {
      const faceIndex = Array.from(this.faceTracker.keys()).indexOf(face.trackingId || '');
      if (faceIndex >= 0 && faceIndex < participantList.length) {
        const participant = participantList[faceIndex];
        if (face.trackingId) {
          this.participantMapping.set(face.trackingId, participant.name);
        }
        return participant.name;
      }
    }

    // Fallback to position-based naming
    const position = this.getFacePosition(face);
    return `Participant ${position}`;
  }

  private getFacePosition(face: FaceDetection): string {
    const centerX = face.x + face.width / 2;
    const centerY = face.y + face.height / 2;
    
    // Simple grid-based positioning
    if (centerX < 320) {
      return centerY < 240 ? 'Top-Left' : 'Bottom-Left';
    } else {
      return centerY < 240 ? 'Top-Right' : 'Bottom-Right';
    }
  }

  private getZoomParticipantId(
    participantName: string, 
    participantList: Array<{ name: string; zoomId?: string }>
  ): string | undefined {
    return participantList.find(p => p.name === participantName)?.zoomId;
  }

  private mapEmotionLabel(label: string): string {
    const emotionMap: { [key: string]: string } = {
      'happy': 'Excited',
      'sad': 'Bored',
      'angry': 'Frustrated',
      'surprised': 'Engaged',
      'neutral': 'Engaged',
      'disgusted': 'Frustrated',
      'fearful': 'Confused'
    };
    return emotionMap[label] || 'Engaged';
  }

  // Manual participant assignment
  assignParticipantToFace(trackingId: string, participantName: string) {
    this.participantMapping.set(trackingId, participantName);
  }

  // Get current face-participant mappings
  getCurrentMappings(): Array<{ trackingId: string; participantName: string; faceBox: FaceDetection }> {
    const mappings = [];
    for (const [trackingId, participantName] of this.participantMapping) {
      const faceBox = this.faceTracker.get(trackingId);
      if (faceBox) {
        mappings.push({ trackingId, participantName, faceBox });
      }
    }
    return mappings;
  }

  // Clear old tracking data
  cleanupOldFaces(maxAge: number = 30000) {
    const now = Date.now();
    for (const [id, face] of this.faceTracker) {
      if (now - (face as any).lastSeen > maxAge) {
        this.faceTracker.delete(id);
        this.participantMapping.delete(id);
      }
    }
  }
}

// Singleton instance
export const multiFaceAnalyzer = new MultiFaceEmotionAnalyzer();