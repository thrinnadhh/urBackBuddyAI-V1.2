import { useRef, useEffect, useState, useCallback } from 'react';
import { bridge, Landmark } from '../services/bridge';
import { calculatePostureMetrics, PostureMetrics } from '../utils/postureMath';

// THIS VERSION IS A "DUMB" LISTENER.
// IT NO LONGER ACCESSES THE CAMERA DIRECTLY.
// IT LISTENS FOR EVENTS FROM THE RUST BACKEND.

export const usePoseDetection = () => {
    // Legacy ref to satisfy UI but it won't have a stream
    const videoRef = useRef<HTMLVideoElement>(null);
    const unlistenRef = useRef<(() => void) | null>(null);

    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [postureState, setPostureState] = useState<PostureMetrics>({
        total: 100, neck: 100, shoulders: 100, spine: 100, isGood: true
    });

    // Store landmarks for UI rendering if needed (optional)
    const [landmarks, setLandmarks] = useState<Landmark[]>([]);

    const stopTracking = useCallback(async () => {
        setIsAnalyzing(false);
        if (unlistenRef.current) {
            unlistenRef.current();
            unlistenRef.current = null;
        }
        try {
            await bridge.stopTracking();
        } catch (e) {
            console.error("Failed to stop tracking:", e);
        }
    }, []);

    const startTracking = async () => {
        try {
            // 1. Tell Backend to Start
            console.log("Starting Tracking...");
            const res = await bridge.startTracking();
            console.log("Backend Start Response:", res);
            setIsAnalyzing(true);

            // 2. Listen for 'pose_update' from Rust
            if (unlistenRef.current) unlistenRef.current();

            console.log("Setting up listener...");
            unlistenRef.current = await bridge.onPoseUpdate((newLandmarks: Landmark[]) => {
                console.log("📷 Pose Update Received:", newLandmarks.length, "landmarks");
                // Determine Posture State locally (Display Logic)
                // OR receive it from backend. 
                // For now, calculating in frontend using backend landmarks.
                const metrics = calculatePostureMetrics(newLandmarks);
                console.log("📊 Calculated Metrics:", metrics);
                setPostureState(metrics);
                setLandmarks(newLandmarks);
            });

        } catch (err) {
            console.error("Backend Tracking Error:", err);
            setIsAnalyzing(false);
        }
    };

    const toggleAnalysis = () => {
        if (isAnalyzing) stopTracking();
        else startTracking();
    };

    useEffect(() => {
        return () => {
            stopTracking();
        };
    }, [stopTracking]);

    return {
        videoRef, // Null/Unused now
        postureState,
        isAnalyzing,
        toggleAnalysis,
        landmarks // Return this so UI can render the skeleton if it wants
    };
};
