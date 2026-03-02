import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sphere, MeshDistortMaterial, Trail, Float } from '@react-three/drei';
import * as THREE from 'three';
import { PostureMetrics } from '../../utils/postureMath';

/**
 * PostureVisualizer.tsx
 * "The Orb of Balance" - Abstract Posture Representation.
 * 
 * DESIGN RULES:
 * 1. NO Humanoid features.
 * 2. NO Camera stream.
 * 3. NO Raw Landmarks.
 * 4. Input: Derived Metrics Only.
 */

interface PostureVisualizerProps {
    metrics: PostureMetrics;
}

const CoreOrb = ({ metrics }: { metrics: PostureMetrics }) => {
    const mesh = useRef<THREE.Mesh>(null);
    const material = useRef<any>(null);

    // Color Logic
    // Good (80+) -> Cyan/Blue
    // Warning (60-80) -> Yellow/Orange
    // Bad (<60) -> Red/Pink
    const targetColor = useMemo(() => {
        if (metrics.total >= 80) return new THREE.Color("#22d3ee"); // Cyan 400
        if (metrics.total >= 60) return new THREE.Color("#fbbf24"); // Amber 400
        return new THREE.Color("#f87171"); // Red 400
    }, [metrics.total]);

    useFrame((state, delta) => {
        if (!mesh.current || !material.current) return;

        // 1. Color Transition (Smooth Lerp)
        material.current.color.lerp(targetColor, delta * 2);
        material.current.emissive.lerp(targetColor, delta * 2);

        // 2. Distortion (Stress Level)
        // Good posture = Low distortion (Calm)
        // Bad posture = High distortion (Chaotic)
        const stress = (100 - metrics.total) / 100; // 0.0 to 1.0
        const targetDistort = 0.3 + (stress * 0.8);
        const targetSpeed = 2 + (stress * 8); // 2 to 10

        material.current.distort = THREE.MathUtils.lerp(material.current.distort, targetDistort, delta);
        material.current.speed = THREE.MathUtils.lerp(material.current.speed, targetSpeed, delta);

        // 3. Scale Pulse (Breathing)
        // Base scale 1.5. Pulse intensity depends on "Neck" metric (Focus)
        const pulse = Math.sin(state.clock.elapsedTime * 2) * 0.05 + 1.5;
        mesh.current.scale.setScalar(pulse);

        // 4. Cursor Interaction (Look at Pointer) - PRIVACY SAFE (UI Only)
        // state.pointer.x/y are normalized (-1 to 1)
        const targetRotX = state.pointer.y * 0.2; // Invert or scale as needed
        const targetRotY = state.pointer.x * 0.2;

        // Smoothly lerp rotation (Dampening = "Calm")
        mesh.current.rotation.x = THREE.MathUtils.lerp(mesh.current.rotation.x, targetRotX, delta * 2);
        mesh.current.rotation.y = THREE.MathUtils.lerp(mesh.current.rotation.y, targetRotY, delta * 2);
    });

    return (
        <Sphere ref={mesh} args={[1, 64, 64]}>
            <MeshDistortMaterial
                ref={material}
                color={targetColor}
                emissive={targetColor}
                emissiveIntensity={0.5}
                roughness={0.2}
                metalness={0.8}
                distort={0.3}
                speed={2}
            />
        </Sphere>
    );
};

const SatelliteRing = ({ metrics, axis, radius, speed }: { metrics: PostureMetrics, axis: 'x' | 'y' | 'z', radius: number, speed: number }) => {
    const ref = useRef<THREE.Group>(null);

    useFrame((state, delta) => {
        if (!ref.current) return;

        // Rotation based on specific metrics
        // Spine -> Y axis stability
        // Shoulders -> Z axis stability

        let stability = 1.0;
        if (axis === 'y') stability = metrics.spine / 100;
        if (axis === 'z') stability = metrics.shoulders / 100;
        if (axis === 'x') stability = metrics.neck / 100;

        // Lower stability = Higher chaotic rotation
        const chaos = (1 - stability) * 5;

        if (axis === 'x') ref.current.rotation.x += delta * speed * (1 + chaos);
        if (axis === 'y') ref.current.rotation.y += delta * speed * (1 + chaos);
        if (axis === 'z') ref.current.rotation.z += delta * speed * (1 + chaos);
    });

    return (
        <group ref={ref}>
            <mesh position={[radius, 0, 0]}>
                <sphereGeometry args={[0.05, 16, 16]} />
                <meshStandardMaterial color="white" emissive="white" emissiveIntensity={2} />
            </mesh>
            <Trail
                width={2}
                length={8}
                color={new THREE.Color("#4ade80")}
                attenuation={(t) => t * t}
            >
                <mesh position={[radius, 0, 0]}>
                    <sphereGeometry args={[0.01, 16, 16]} />
                    <meshBasicMaterial color="transparent" opacity={0} transparent />
                </mesh>
            </Trail>
        </group>
    );
};


export const PostureVisualizer = ({ metrics }: PostureVisualizerProps) => {
    return (
        <div className="w-full h-full relative">
            <Canvas camera={{ position: [0, 0, 8], fov: 45 }}>
                <ambientLight intensity={0.5} />
                <pointLight position={[10, 10, 10]} intensity={1} />
                <pointLight position={[-10, -10, -10]} intensity={0.5} />

                <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
                    {/* The Core */}
                    <CoreOrb metrics={metrics} />

                    {/* Satellites representing metrics */}
                    <SatelliteRing metrics={metrics} axis="x" radius={2.5} speed={1} />
                    <SatelliteRing metrics={metrics} axis="y" radius={3.0} speed={0.8} />
                    <SatelliteRing metrics={metrics} axis="z" radius={3.5} speed={0.5} />
                </Float>

                {/* Environment Particles (Optional dust/stars) */}
                {/* Could add Stars from drei for 'Space' feel */}
            </Canvas>
        </div>
    );
};
