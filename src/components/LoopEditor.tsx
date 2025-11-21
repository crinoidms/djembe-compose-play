import React from 'react';
import type { LoopTrack } from '../types';
import { Track } from './Track';
import { Plus, Minus, Trash2, Music, Volume2 } from 'lucide-react';
import { StepMenu } from './StepMenu';

interface LoopEditorProps {
    tracks: LoopTrack[];
    currentSixteenths: number;
    onUpdateTrack: (trackId: string, newTrack: LoopTrack) => void;
    onAddTrack: (instrument: string, sampleBase: string, groupId?: string) => void;
    onRemoveTrack: (trackId: string) => void;
}

export const LoopEditor: React.FC<LoopEditorProps> = ({ tracks, currentSixteenths, onUpdateTrack, onAddTrack, onRemoveTrack }) => {

    const [isAdding, setIsAdding] = React.useState(false);
    const [menuState, setMenuState] = React.useState<{
        isOpen: boolean;
        position: { x: number, y: number };
        instrument: string;
        trackId: string;
        stepIndex: number;
    }>({
        isOpen: false,
        position: { x: 0, y: 0 },
        instrument: '',
        trackId: '',
        stepIndex: 0
    });

    const instruments = [
        { label: 'Kenkeni', value: 'Kenkeni', sample: 'Kenkeni_Open' },
        { label: 'Sangban', value: 'Sangban', sample: 'Sangban_Open' },
        { label: 'Dundun', value: 'Dundun', sample: 'Dunun_Open' },
        { label: 'Djembe', value: 'Djembe', sample: 'Djembe_Tone' },
        { label: 'Shekere', value: 'Shekere', sample: 'Shekere' },
    ];

    const handleAddClick = (inst: { value: string; sample: string }) => {
        // Calculate suffix based on existing tracks of this instrument
        // Note: For sets, we base the number on the MAIN instrument (e.g. Kenkeni)
        // and apply it to the Bell as well.
        const existingCount = tracks.filter(t => t.instrument === inst.value).length;
        const suffix = existingCount > 0 ? ` ${existingCount + 1}` : '';
        const instrumentNameWithSuffix = `${inst.value}${suffix}`;

        if (inst.value === 'Sangban' || inst.value === 'Dundun' || inst.value === 'Kenkeni') {
            // Set
            const groupId = `group-${Date.now()}`;

            // Drum Track
            onAddTrack(inst.value, inst.sample, groupId, instrumentNameWithSuffix);

            // Bell Track
            let bellSample = 'Kenkeni_Bell';
            let bellInstrumentBase = 'K-Bell';

            if (inst.value === 'Sangban') {
                bellSample = 'Sangban_Bell';
                bellInstrumentBase = 'S-Bell';
            }
            if (inst.value === 'Dundun') {
                bellSample = 'Dunun_Bell';
                bellInstrumentBase = 'D-Bell';
            }

            const bellNameWithSuffix = `${bellInstrumentBase}${suffix}`;
            onAddTrack(bellInstrumentBase, bellSample, groupId, bellNameWithSuffix);
        } else {
            // Single Track
            onAddTrack(inst.value, inst.sample, undefined, instrumentNameWithSuffix);
        }
        setIsAdding(false);
    };

    const handleToggleStep = (trackId: string, stepIndex: number, coords: { x: number, y: number }) => {
        const track = tracks.find(t => t.id === trackId);
        if (!track) return;

        // If Djembe, open menu on click
        if (track.instrument === 'Djembe') {
            // Check if this step is actually part of a previous triplet
            // Iterate backwards to find if any previous step covers this one
            let targetIndex = stepIndex;

            for (let i = stepIndex - 1; i >= 0; i--) {
                const prevStep = track.steps[i];
                let span = 1;
                if (prevStep.timing === '3:2') span = 2;
                if (prevStep.timing === '3:4') span = 4;

                // If the previous step spans enough to cover the current stepIndex
                if (i + span > stepIndex) {
                    targetIndex = i;
                    break;
                }
            }

            handleOpenMenu(track, targetIndex, coords);
            return;
        }

        const step = track.steps[stepIndex];
        const currentSymbol = step.isActive && step.notes.length > 0 ? step.notes[0].symbol : '';
        let nextSymbol = '';

        if (['Kenkeni', 'Sangban', 'Dundun'].includes(track.instrument)) {
            // Drum Track: Empty -> O (Open) -> M (Muffled) -> Empty
            if (!currentSymbol) nextSymbol = 'O';
            else if (currentSymbol === 'O') nextSymbol = 'M';
            else nextSymbol = '';
        } else if (track.instrument.includes('Bell')) {
            // Bell Track: Empty -> X -> Empty
            if (!currentSymbol) nextSymbol = 'X';
            else nextSymbol = '';
        } else if (track.instrument === 'Shekere') {
            // Shekere: Empty -> O -> Empty
            if (!currentSymbol) nextSymbol = 'O';
            else nextSymbol = '';
        }

        // Update the track
        const newSteps = [...track.steps];
        const newStep = { ...step, isActive: !!nextSymbol, notes: nextSymbol ? [{ symbol: nextSymbol, velocity: 1, volume: 1 }] : [] };
        newSteps[stepIndex] = newStep;
        onUpdateTrack(trackId, { ...track, steps: newSteps });
    };

    const handleOpenMenu = (track: LoopTrack, stepIndex: number, coords: { x: number, y: number }) => {
        // Only Djembe has a menu
        if (track.instrument !== 'Djembe') return;

        setMenuState({
            isOpen: true,
            position: coords,
            instrument: track.instrument,
            trackId: track.id,
            stepIndex
        });
    };

    const handleMenuSelect = (symbol: string, notes?: { symbol: string, velocity: number }[], timing?: '3:2' | '3:4' | null) => {
        const track = tracks.find(t => t.id === menuState?.trackId);
        if (!track || !menuState) return;

        const newSteps = [...track.steps];

        // If clearing (no notes or explicit null timing), create a FRESH step object
        // This ensures no lingering properties like 'timing' persist
        if ((notes && notes.length === 0) || (!notes && !symbol) || timing === null) {
            newSteps[menuState.stepIndex] = {
                // Force a NEW ID to ensure React completely re-mounts the component
                id: `${track.id}-${menuState.stepIndex}-${Date.now()}`,
                notes: [],
                isActive: false
                // timing is implicitly undefined
            };
        } else {
            // Updating with new content
            const newStep = { ...newSteps[menuState.stepIndex] };
            newStep.notes = notes ? notes.map(n => ({ ...n, volume: 1 })) : (symbol ? [{ symbol, velocity: 1, volume: 1 }] : []);
            newStep.isActive = newStep.notes.length > 0;
            newStep.timing = timing || undefined; // Ensure null becomes undefined if passed
            newSteps[menuState.stepIndex] = newStep;
        }

        onUpdateTrack(track.id, { ...track, steps: newSteps });
        setMenuState(prev => ({ ...prev, isOpen: false }));
    };

    const changeLength = (track: LoopTrack, delta: number) => {
        const currentLength = track.steps.length;
        const newLength = Math.max(16, currentLength + delta); // Minimum 1 bar (16 steps)

        let newSteps = [...track.steps];
        if (delta > 0) {
            const added = Array(delta).fill(null).map((_, i) => ({
                id: `${track.id}-${currentLength + i}`,
                isActive: false,
                notes: []
            }));
            newSteps = [...newSteps, ...added];
        } else {
            newSteps = newSteps.slice(0, newLength);
        }

        onUpdateTrack(track.id, { ...track, length: newLength, steps: newSteps });
    };

    // Calculate max bars across all tracks
    const maxBars = React.useMemo(() => {
        if (tracks.length === 0) return 0;
        return Math.max(...tracks.map(t => Math.ceil(t.steps.length / 16)));
    }, [tracks]);

    // Group tracks for rendering (same as before)
    const groupedTracks = React.useMemo(() => {
        const groups: { id: string, tracks: LoopTrack[] }[] = [];
        const processedIds = new Set<string>();

        tracks.forEach(track => {
            if (processedIds.has(track.id)) return;

            if (track.groupId) {
                const groupMembers = tracks.filter(t => t.groupId === track.groupId);
                groups.push({ id: track.groupId, tracks: groupMembers });
                groupMembers.forEach(t => processedIds.add(t.id));
            } else {
                groups.push({ id: track.id, tracks: [track] });
                processedIds.add(track.id);
            }
        });
        return groups;
    }, [tracks]);

    // Helper component for a single track row in a bar
    const LoopTrackRow: React.FC<{
        track: LoopTrack;
        barIndex: number;
        onToggleStep: (stepIndex: number, coords: { x: number, y: number }) => void;
        onOpenMenu: (stepIndex: number, coords: { x: number, y: number }) => void;
        onToggleMute: () => void;
        activeMenuStepIndex: number | null;
    }> = ({ track, barIndex, onToggleStep, onOpenMenu, onToggleMute, activeMenuStepIndex }) => {

        const startStep = barIndex * 16;
        const endStep = startStep + 16;
        const barSteps = track.steps.slice(startStep, endStep);

        // If this bar doesn't exist for this track (track is shorter), render nothing or empty?
        // User wants "KB KB", if K is 2 bars and B is 1 bar, Bar 2 will only have K.
        if (barSteps.length === 0) return null;

        return (
            <div className="flex items-center gap-2 mb-1">
                {/* Track Header (Repeated per bar as requested) */}
                <div className="w-32 flex items-center justify-between bg-gray-900 p-2 rounded text-white h-12">
                    <span className="text-xs font-bold truncate">{track.instrument}</span>
                    {/* Mute button placeholder - LoopTrack needs isMuted in types, assuming it exists or adding later */}
                    <button onClick={onToggleMute} className="hover:text-gray-300">
                        {/* {track.isMuted ? <VolumeX size={14} className="text-red-500" /> : <Volume2 size={14} />} */}
                        {/* For now just a placeholder icon since LoopTrack might not have isMuted yet */}
                        <Volume2 size={14} />
                    </button>
                </div>

                {/* Steps Grid */}
                <div className="flex gap-1">
                    {barSteps.map((step, idx) => {
                        const absoluteIndex = startStep + idx;
                        return (
                            <div key={step.id} className="relative">
                                {/* We reuse the Track component's internal Step rendering logic? 
                                    No, Track component renders ALL steps. We need to render individual Steps here.
                                    We need to import Step component or inline it. 
                                    Let's assume we can import Step from './Step'.
                                */}
                                {/* Wait, I need to import Step. It wasn't imported in the original file. 
                                    I need to add the import at the top. 
                                    For now, I'll use a placeholder div if Step is not imported, 
                                    but I should add the import in a separate edit or assume it's available.
                                    Actually, Track.tsx uses Step. I should check imports.
                                    Original file imported Track, Plus, Minus, Trash2, Music, StepMenu.
                                    It did NOT import Step. I need to add it.
                                */}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    // Wait, I can't easily add the import in the same `replace_file_content` if I'm replacing the body.
    // And I need to render the Steps properly.
    // The `Track` component has complex logic for Djembe triplets etc.
    // Re-implementing that here is risky.
    // Better approach: Modify `Track` component to accept `barIndex` and render only that bar.
    // This keeps logic in one place.

    return (
        <div className="bg-gray-900 p-6 rounded-lg shadow-lg mb-8">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Music className="text-blue-400" />
                    Loop Section
                </h2>
                <div className="relative">
                    <button
                        onClick={() => setIsAdding(!isAdding)}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 rounded hover:bg-blue-500 transition-colors"
                    >
                        <Plus size={16} /> Add Track
                    </button>

                    {isAdding && (
                        <div className="absolute right-0 top-12 bg-gray-800 rounded shadow-xl border border-gray-700 p-2 w-48 z-50">
                            <div className="text-xs text-gray-400 mb-2 px-2">Select Instrument</div>
                            {instruments.map(inst => (
                                <button
                                    key={inst.value}
                                    onClick={() => handleAddClick(inst)}
                                    className="w-full text-left px-4 py-2 hover:bg-gray-700 rounded text-sm"
                                >
                                    {inst.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <div className="space-y-4">
                {groupedTracks.map(group => {
                    // Calculate bars for this group (assuming all tracks in group have same length, or use max)
                    const barCount = Math.ceil(group.tracks[0].steps.length / 16);

                    return (
                        <div
                            key={group.id}
                            className="relative rounded-lg p-2 hover:bg-gray-800/30 transition-colors group/set"
                        >
                            {/* Group Header (Optional, maybe just for Delete button?) */}
                            <div className="absolute right-2 top-2 opacity-0 group-hover/set:opacity-100 transition-opacity z-10">
                                <button
                                    onClick={() => {
                                        if (confirm(`Delete ${group.tracks[0].instrument} set?`)) {
                                            group.tracks.forEach(t => onRemoveTrack(t.id));
                                        }
                                    }}
                                    className="p-1.5 text-gray-500 hover:text-red-500 bg-gray-900/80 rounded hover:bg-gray-900"
                                    title="Delete Set"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>

                            {/* Vertical Line for the Group */}
                            <div className="absolute left-0 top-2 bottom-4 w-1 bg-gray-700 rounded-r opacity-50" />

                            {/* Bars Loop */}
                            <div className="space-y-4"> {/* Gap between bars */}
                                {Array.from({ length: barCount }).map((_, barIndex) => (
                                    <div key={barIndex} className="relative pl-3"> {/* Indent for the line */}
                                        {/* Tracks in this Bar */}
                                        <div className="flex flex-col gap-1"> {/* Gap-1 between tracks in set */}
                                            {group.tracks.map((track) => (
                                                <div key={track.id}>
                                                    <Track
                                                        track={track}
                                                        currentStepIndex={currentSixteenths % track.steps.length}
                                                        onToggleStep={(stepIndex, coords) => handleToggleStep(track.id, stepIndex, coords)}
                                                        onOpenMenu={(stepIndex, coords) => handleOpenMenu(track, stepIndex, coords)}
                                                        onToggleMute={() => handleToggleMute(track.id)}
                                                        activeMenuStepIndex={menuState?.isOpen && menuState.trackId === track.id ? menuState.stepIndex : null}
                                                        renderBarIndex={barIndex}
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Add/Remove Bar Controls (Bottom of Group) */}
                            <div className="mt-2 pl-3 flex items-center gap-2 opacity-0 group-hover/set:opacity-100 transition-opacity">
                                <button
                                    onClick={() => {
                                        group.tracks.forEach(t => changeLength(t, 16));
                                    }}
                                    className="flex items-center gap-1 px-2 py-1 text-xs text-blue-400 hover:text-blue-300 bg-gray-800 rounded border border-gray-700 hover:border-blue-500 transition-colors"
                                >
                                    <Plus size={12} /> Add Bar
                                </button>
                                {barCount > 1 && (
                                    <button
                                        onClick={() => {
                                            group.tracks.forEach(t => changeLength(t, -16));
                                        }}
                                        className="flex items-center gap-1 px-2 py-1 text-xs text-gray-500 hover:text-red-400 bg-gray-800 rounded border border-gray-700 hover:border-red-500 transition-colors"
                                    >
                                        <Minus size={12} /> Remove Bar
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {menuState.isOpen && (
                <StepMenu
                    position={menuState.position}
                    instrument={menuState.instrument}
                    onSelect={handleMenuSelect}
                    onClose={() => setMenuState(prev => ({ ...prev, isOpen: false }))}
                />
            )}
        </div>
    );
};
