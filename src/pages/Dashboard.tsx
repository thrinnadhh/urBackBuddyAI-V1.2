import { useEffect } from 'react';
import { usePoseDetection } from '../hooks/usePoseDetection';
import { PostureVisualizer } from '../components/dashboard/PostureVisualizer';
import { ScoreGrid } from '../components/dashboard/ScoreGrid';

export default function Dashboard() {
    // We now use updated usePoseDetection which listens to Backend events.
    // videoRef is null/unused but kept in hook return for compatibility if needed (but currently unused)
    const { postureState, isAnalyzing, toggleAnalysis } = usePoseDetection();

    // Auto-start (Mount Logic)
    useEffect(() => {
        if (!isAnalyzing) {
            toggleAnalysis();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className="h-screen w-full bg-slate-900 flex flex-col items-center justify-center relative overflow-hidden">

            {/* BACKGROUND: Abstract Gradient Mesh could go here */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-800 via-slate-900 to-black z-0" />

            {/* THE VISUALS (The Orb of Balance) */}
            <div className="w-full h-[60%] flex items-center justify-center z-10">
                <PostureVisualizer metrics={postureState} />
            </div>

            {/* THE DATA (Score Grid) */}
            <div className="w-full h-[40%] flex items-start justify-center pt-8 bg-slate-900/50 backdrop-blur-sm z-20 border-t border-slate-800">
                <ScoreGrid scores={postureState} />
            </div>

            {/* DEBUG / STATUS OVERLAY */}
            {!isAnalyzing && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-50">
                    <div className="text-cyan-400 font-mono text-xl animate-pulse">
                        CONNECTING TO PRIVACY CORE...
                    </div>
                </div>
            )}
        </div>
    );
}
