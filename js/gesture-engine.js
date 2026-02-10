/**
 * Gesture Engine
 * Handles MediaPipe Hands initialization and gesture recognition logic.
 */

class GestureEngine {
    constructor(videoElement, canvasElement, onGestureDetected) {
        this.videoElement = videoElement;
        this.canvasElement = canvasElement;
        this.canvasCtx = canvasElement.getContext('2d');
        this.onGestureDetected = onGestureDetected;

        this.hands = new Hands({
            locateFile: (file) => {
                return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
            }
        });

        // Optimization: High accuracy model
        this.hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 1,
            minDetectionConfidence: 0.75, // Higher threshold as requested
            minTrackingConfidence: 0.75
        });

        this.hands.onResults(this.onResults.bind(this));

        this.camera = null;
        this.lastGesture = "None";
        this.gestureHistory = []; // For smoothing/debouncing

        // Smoothing Buffer
        this.landmarkBuffer = [];
        this.bufferSize = 5; // Frames to average
    }

    start() {
        this.camera = new Camera(this.videoElement, {
            onFrame: async () => {
                await this.hands.send({ image: this.videoElement });
            },
            width: 640,
            height: 480
        });
        this.camera.start();
    }

    onResults(results) {
        this.canvasCtx.save();
        this.canvasCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);

        // Mirror visuals
        this.canvasCtx.translate(this.canvasElement.width, 0);
        this.canvasCtx.scale(-1, 1);
        this.canvasCtx.drawImage(results.image, 0, 0, this.canvasElement.width, this.canvasElement.height);

        let detectedGesture = "None";
        let smoothedLandmarks = null;
        let confidence = 0;

        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const rawLandmarks = results.multiHandLandmarks[0];
            const handedness = results.multiHandedness[0].label; // Left or Right

            // Apply Smoothing
            smoothedLandmarks = this.smoothLandmarks(rawLandmarks);

            // Draw landmarks
            drawConnectors(this.canvasCtx, smoothedLandmarks, HAND_CONNECTIONS, { color: '#00d2ff', lineWidth: 2 });
            drawLandmarks(this.canvasCtx, smoothedLandmarks, { color: '#ffffff', lineWidth: 1, radius: 2 });

            // Analyze Gesture
            const analysis = this.recognizeGesture(smoothedLandmarks, handedness);
            detectedGesture = analysis.gesture;
            confidence = analysis.confidence;
        } else {
            // Reset buffer if hand lost
            this.landmarkBuffer = [];
        }

        this.canvasCtx.restore();

        if (this.onGestureDetected) {
            this.onGestureDetected(detectedGesture, smoothedLandmarks, confidence);
        }
    }

    smoothLandmarks(landmarks) {
        this.landmarkBuffer.push(landmarks);
        if (this.landmarkBuffer.length > this.bufferSize) {
            this.landmarkBuffer.shift();
        }

        // Average x, y, z for each landmark
        const smoothed = [];
        for (let i = 0; i < 21; i++) {
            let sumX = 0, sumY = 0, sumZ = 0;
            for (let frame of this.landmarkBuffer) {
                sumX += frame[i].x;
                sumY += frame[i].y;
                sumZ += frame[i].z;
            }
            smoothed.push({
                x: sumX / this.landmarkBuffer.length,
                y: sumY / this.landmarkBuffer.length,
                z: sumZ / this.landmarkBuffer.length
            });
        }
        return smoothed;
    }

    recognizeGesture(landmarks, handedness) {
        const thumbTip = landmarks[4];
        const indexTip = landmarks[8];
        const middleTip = landmarks[12];
        const ringTip = landmarks[16];
        const pinkyTip = landmarks[20];

        // Finger States (Extended or not)
        // Check tip Y vs PIP Y (simple vertical check)
        const isIndexExtended = landmarks[8].y < landmarks[6].y;
        const isMiddleExtended = landmarks[12].y < landmarks[10].y;
        const isRingExtended = landmarks[16].y < landmarks[14].y;
        const isPinkyExtended = landmarks[20].y < landmarks[18].y;

        // Thumb is tricky, check x-distance from index mcp
        // Simplified: check if thumb tip is far from index base
        const isThumbExtended = Math.hypot(landmarks[4].x - landmarks[2].x, landmarks[4].y - landmarks[2].y) > 0.05;

        // Pinch Distance
        const pinchDist = Math.hypot(indexTip.x - thumbTip.x, indexTip.y - thumbTip.y);

        let gesture = "Unknown";

        // 1. PINCH (Click)
        if (pinchDist < 0.04) {
            return { gesture: "Pinch", confidence: 0.95 };
        }

        // 2. FIST (Stop) - All fingers curled
        const extendedCount = [isIndexExtended, isMiddleExtended, isRingExtended, isPinkyExtended].filter(Boolean).length;

        if (extendedCount === 0) {
            return { gesture: "Fist", confidence: 0.9 };
        }

        // 3. OPEN PALM (Scroll Engage)
        if (extendedCount >= 4) {
            // Check for Back Palm vs Front Palm
            // Heuristic warnings: handedness and webcam mirroring complicate this.
            // But usually: Right Hand Palm Facing Camera -> Thumb is Left of Pinky (in mirrored view? No, real world)
            // Let's rely on 'Open Palm' generic and let position drive direction as decided in plan
            return { gesture: "Open Palm", confidence: 0.85 };
        }

        // 4. POINT (Cursor)
        if (isIndexExtended && !isMiddleExtended && !isRingExtended && !isPinkyExtended) {
            return { gesture: "Point", confidence: 0.8 };
        }

        // 5. TWO FINGERS (Zoom)
        if (isIndexExtended && isMiddleExtended && !isRingExtended && !isPinkyExtended) {
            return { gesture: "Two Fingers", confidence: 0.8 };
        }

        return { gesture: "Unknown", confidence: 0.5 };
    }
}
