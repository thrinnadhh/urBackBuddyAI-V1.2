import { Landmark } from '../services/bridge';

/**
 * postureMath.ts
 * The Brain: Calculates posture metrics from Backend Landmarks.
 * NOW UPDATED for Rust/MediaPipe Index-based Landmarks.
 */

// MoveNet / MediaPipe Body Landmarks Mapping
const KEYPOINTS = {
    NOSE: 0,
    LEFT_EYE: 1,
    RIGHT_EYE: 2,
    LEFT_EAR: 3,
    RIGHT_EAR: 4,
    LEFT_SHOULDER: 5,
    RIGHT_SHOULDER: 6,
    LEFT_ELBOW: 7,
    RIGHT_ELBOW: 8,
    LEFT_WRIST: 9,
    RIGHT_WRIST: 10,
    LEFT_HIP: 11,
    RIGHT_HIP: 12,
    LEFT_KNEE: 13,
    RIGHT_KNEE: 14,
    LEFT_ANKLE: 15,
    RIGHT_ANKLE: 16,
};

export interface PostureMetrics {
    total: number;
    neck: number;
    shoulders: number;
    spine: number;
    isGood: boolean;
}

export function calculatePostureMetrics(landmarks: Landmark[]): PostureMetrics {
    // Safety Fallback
    const fallback = { total: 0, neck: 0, shoulders: 0, spine: 0, isGood: false };

    // Ensure we have enough landmarks (Needs at least up to hips for full calc)
    if (!landmarks || landmarks.length <= KEYPOINTS.RIGHT_HIP) {
        return fallback;
    }

    // Helper to get point safely
    const getPoint = (index: number) => {
        const pt = landmarks[index];
        // Visibility threshold (Rust sends 0.0 - 1.0)
        if (pt && pt.visibility > 0.5) return pt;
        return null;
    };

    const nose = getPoint(KEYPOINTS.NOSE);
    const leftEar = getPoint(KEYPOINTS.LEFT_EAR);
    const rightEar = getPoint(KEYPOINTS.RIGHT_EAR);
    const leftShoulder = getPoint(KEYPOINTS.LEFT_SHOULDER);
    const rightShoulder = getPoint(KEYPOINTS.RIGHT_SHOULDER);
    const leftHip = getPoint(KEYPOINTS.LEFT_HIP);
    const rightHip = getPoint(KEYPOINTS.RIGHT_HIP);

    // Missing crucial upper body points? Return bad score
    if (!nose || !leftEar || !rightEar || !leftShoulder || !rightShoulder) {
        return fallback;
    }

    // --- FORMULAS (Scaled for Normalized Coordinates 0.0-1.0 from Rust/ORT) ---
    // Note: Rust input to ORT was normalized, but landmarks output might be pixel or normalized depending on model.
    // MoveNet Lightning usually returns [y, x, score] normalized 0-1.
    // BUT our Rust `pose.rs` parses output indices. 
    // IF the model output is normalized, we need to treat X/Y as 0-1.
    // IF the logic below assumes pixels (original code used 640x480), we might need to adjust multipliers.
    // Original code: 100 - abs(diff) * 2. If diff is in pixels (e.g. 20px), penalty is 40.
    // If diff is normalized (e.g. 0.03), penalty is 0.06 -> Score 99.9. Too lenient.
    // we should assume the FrontEnd will receive whatever the model spits out.
    // MoveNet Output usually is Normalized [0, 1].
    // so we need to MULTIPLY by a factor (e.g. 1000) to get "pixel-like" sensitivity.

    const SCALAR = 1000; // Treat 0.01 diff as 10 units.

    // 1. Neck: Vertical alignment of ears vs shoulders 
    // Ideally ears should be centered between shoulders? No, ears above shoulders.
    // Original formula: abs(earX - shoulderX). "Text Neck" = head forward/down?
    // Actually "Text Neck" usually means head is forward (Lower Y if camera is side, but checks X alignment if camera is front).
    // Let's stick to the previous Logic: Symmetry/Alignment.

    const earX = (leftEar.x + rightEar.x) / 2;
    const shoulderX = (leftShoulder.x + rightShoulder.x) / 2;
    let neck = 100 - Math.abs(earX - shoulderX) * SCALAR * 2;

    // 2. Shoulders: Levelness (Y coordinate diff)
    let shoulders = 100 - Math.abs(leftShoulder.y - rightShoulder.y) * SCALAR * 4;

    // 3. Spine: Nose vs Hips (Forward Lean / Slouch)
    let spine = 100;
    if (leftHip && rightHip) {
        const hipsX = (leftHip.x + rightHip.x) / 2;
        spine = 100 - Math.abs(nose.x - hipsX) * SCALAR * 2;
    } else {
        spine = shoulders; // Fallback
    }

    // --- CLAMPING ---
    const clamp = (v: number) => Math.min(Math.max(v, 0), 100);
    neck = clamp(neck);
    shoulders = clamp(shoulders);
    spine = clamp(spine);

    // --- TOTAL WEIGHTED ---
    const total = (neck * 0.4) + (spine * 0.4) + (shoulders * 0.2);

    return {
        total: Math.round(total),
        neck: Math.round(neck),
        shoulders: Math.round(shoulders),
        spine: Math.round(spine),
        isGood: total > 80
    };
}
