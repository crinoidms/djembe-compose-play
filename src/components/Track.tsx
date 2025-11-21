import React from 'react';
import { Step } from './Step';
import type { LoopTrack } from '../types';
import { Volume2, VolumeX } from 'lucide-react';

interface TrackProps {
    track: LoopTrack;
    currentStepIndex: number;
    onToggleStep: (stepIndex: number, coords: { x: number, y: number }) => void;
    onOpenMenu: (stepIndex: number, coords: { x: number, y: number }) => void;
    onToggleMute: () => void;
    activeMenuStepIndex: number | null;
    renderBarIndex?: number;
}

export const Track: React.FC<TrackProps> = ({
    track,
    currentStepIndex,
    onToggleStep,
    onOpenMenu,
    onToggleMute,
    activeMenuStepIndex,
    renderBarIndex
}) => {
    // Helper to determine color based on instrument name
    const getColor = (name: string) => {
        if (name.includes('Djembe')) return 'orange';
        if (name.includes('Dundun')) return 'blue';
        if (name.includes('Sangban')) return 'red';
        if (name.includes('Kenkeni')) return 'purple';
        if (name.includes('Bell')) return 'gray'; // All Bells are gray
        return 'gray';
    };

    // If renderBarIndex is provided, we only render that specific bar (16 steps)
    // Otherwise we render all bars (default behavior, though we might want to deprecate that if we always use bar-major)

    const stepsToRender = React.useMemo(() => {
        if (renderBarIndex !== undefined) {
            const start = renderBarIndex * 16;
            const end = start + 16;
            // Check if track has this bar
            if (start >= track.steps.length) return null;
            return track.steps.slice(start, end).map((s, i) => ({ ...s, originalIndex: start + i }));
        }
        return track.steps.map((s, i) => ({ ...s, originalIndex: i }));
    }, [track.steps, renderBarIndex]);

    if (!stepsToRender) return null;

    // Determine if this is a "Subtle" track (Bell)
    const isSubtle = track.instrument.includes('Bell');
    const headerTextColor = isSubtle ? 'text-gray-500' : 'text-white';

    return (
        <div className="flex items-center gap-2">
            {/* Track Header */}
            <div className="w-32 flex items-center justify-between bg-gray-900 p-2 rounded text-white h-12 shrink-0">
                <span className={`text-xs font-bold truncate ${headerTextColor}`}>{track.name}</span>
                <button onClick={onToggleMute} className="hover:text-gray-300">
                    {track.isMuted ? <VolumeX size={14} className="text-red-500" /> : <Volume2 size={14} />}
                </button>
            </div>

            {/* Steps Grid */}
            <div className="flex gap-1">
                {(() => {
                    const renderedSteps = [];
                    // We iterate through the sliced steps
                    // Note: The triplet logic needs to be careful about indices.
                    // Since we are rendering a slice, the 'i' is relative to the slice.
                    // But 'originalIndex' helps us track the real step index for callbacks.

                    for (let i = 0; i < stepsToRender.length; i++) {
                        const step = stepsToRender[i];
                        const realIndex = step.originalIndex;

                        // Determine span for triplets
                        let span = 1;
                        if (step.timing === '3:2') span = 2; // Covers next step
                        if (step.timing === '3:4') span = 4; // Covers next 3 steps

                        // Check if we are covered by a previous triplet (only if we are not the start of the slice)
                        // Actually, if a triplet starts in the previous bar and overflows, we have a problem.
                        // But for now, let's assume triplets don't cross bar boundaries (usually true in 4/4).

                        const isMenuOpen = activeMenuStepIndex === realIndex;

                        // Calculate width based on span
                        // Base width w-8 is 2rem. Gap is 0.25rem.
                        let width = '2rem';
                        if (span === 2) width = '4.25rem'; // 2*2 + 0.25
                        if (span === 4) width = '8.75rem'; // 4*2 + 3*0.25

                        // Render the main step
                        renderedSteps.push(
                            <Step
                                key={step.id}
                                isActive={step.isActive}
                                isCurrent={currentStepIndex === realIndex}
                                color="gray" // Always gray as requested
                                notes={step.notes}
                                timing={step.timing}
                                width={width}
                                onClick={(coords) => onToggleStep(realIndex, coords)}
                                onContextMenu={(coords) => onOpenMenu(realIndex, coords)}
                                isMenuOpen={isMenuOpen}
                                isSubtle={isSubtle}
                            />
                        );

                        // If span > 1, we need to skip the next steps in the loop
                        // But we also need to render them as "covered" or just skip them?
                        // The Step component handles the width (w-8 vs w-16 etc).
                        // So we just need to skip pushing the next steps.

                        i += (span - 1);
                    }
                    return renderedSteps;
                })()}
            </div>
        </div>
    );
};
