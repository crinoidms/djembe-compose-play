
import React from 'react';
import type { Phrase, Bar, PhraseTrack, LoopTrack } from '../types';
import { Plus, Play, Repeat, Trash2, Volume2, VolumeX } from 'lucide-react';
import { Step } from './Step';
import { StepMenu } from './StepMenu';

interface SheetMusicProps {
    phrases: Phrase[];
    activePhraseId: string | null;
    playbackMode: 'linear' | 'interactive';
    playbackState: { phraseIndex: number; barIndex: number; stepIndex: number; isPlaying: boolean };
    loopTracks: LoopTrack[];
    onUpdatePhrase: (phraseId: string, newPhrase: Phrase) => void;
    onAddPhrase: () => void;
    onRemovePhrase: (phraseId: string) => void;
    onSetPlaybackMode: (mode: 'linear' | 'interactive') => void;
    onTriggerPhrase: (phraseId: string) => void;
}

// --- Sub-components for Vertical Layout ---

// 1. TrackRow: Renders a single track's slice for a specific bar
// Mimics the Track component but for a specific Bar object
const TrackRow: React.FC<{
    track: PhraseTrack;
    bar: Bar;
    isActive: boolean;
    currentStepIndex: number;
    currentStepIndex: number;
    onUpdateBar: (newBar: Bar) => void;
    onToggleMute: () => void;
    onOpenMenu: (stepIndex: number, coords: { x: number, y: number }) => void;
    activeMenuStepIndex: number | null;
}> = ({ track, bar, isActive, currentStepIndex, onUpdateBar, onToggleMute, onOpenMenu, activeMenuStepIndex }) => {

    const handleToggleStep = (stepIndex: number, coords: { x: number, y: number }) => {
        // Basic toggle logic for now (reusing simple logic, can be upgraded to full StepMenu later)
        // For Djembe/Solo, we might want the full menu.
        // For now, let's implement the basic cycle logic to keep it working, 
        // but we should ideally pass this up or use a shared handler if we want the full menu.
        // Since the user asked for UI refactor first, let's keep the simple toggle 
        // but prepare for the menu by accepting coords.

        const newSteps = [...bar.steps];
        const step = newSteps[stepIndex];
        const currentSymbol = step.notes[0]?.symbol;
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
        } else {
            // Default (Djembe/Solo): B -> T -> S -> Empty
            if (!currentSymbol) nextSymbol = 'B';
            else if (currentSymbol === 'B') nextSymbol = 'T';
            else if (currentSymbol === 'T') nextSymbol = 'S';
            else nextSymbol = '';
        }

        if (nextSymbol) {
            step.notes = [{ symbol: nextSymbol, velocity: 1, volume: 1 }];
            step.isActive = true;
        } else {
            step.notes = [];
            step.isActive = false;
        }
        onUpdateBar({ ...bar, steps: newSteps });
    };

    const isSubtle = track.instrument.includes('Bell');
    const headerTextColor = isSubtle ? 'text-gray-500' : 'text-white';

    return (
        <div className="flex items-center gap-2 mb-1">
            {/* Left Column: Header (Matches Loop Editor width w-32) */}
            <div className="w-32 flex items-center justify-between bg-gray-900 p-2 rounded text-white h-12">
                <span className={`text-xs font-bold truncate ${headerTextColor}`}>{track.name}</span>
                <button onClick={onToggleMute} className="hover:text-gray-300">
                    {track.isMuted ? <VolumeX size={14} className="text-red-500" /> : <Volume2 size={14} />}
                </button>
            </div>

            {/* Right Column: Steps Grid */}
            <div className="flex gap-1">
                {(() => {
                    const stepsToRender = [];
                    let skipCount = 0;

                    for (let i = 0; i < bar.steps.length; i++) {
                        if (skipCount > 0) {
                            skipCount--;
                            continue;
                        }

                        const step = bar.steps[i];
                        let width = '2rem'; // Default w-8

                        if (step.timing === '3:2') {
                            width = '4.25rem'; // 2 steps + 1 gap
                            skipCount = 1;
                        } else if (step.timing === '3:4') {
                            width = '8.75rem'; // 4 steps + 3 gaps
                            skipCount = 3;
                        }

                        stepsToRender.push(
                            <Step
                                key={step.id}
                                isActive={step.isActive}
                                isCurrent={isActive && currentStepIndex === i}
                                color="gray"
                                notes={step.notes}
                                timing={step.timing}
                                width={width}
                                onClick={(coords) => {
                                    if (track.instrument === 'Djembe') {
                                        onOpenMenu(i, coords);
                                    } else {
                                        handleToggleStep(i, coords);
                                    }
                                }}
                                onContextMenu={(coords) => {
                                }}
                                isMenuOpen={activeMenuStepIndex === i}
                                isSubtle={isSubtle}
                            />
                        );
                    }
                    return stepsToRender;
                })()}
            </div>
        </div>
    );
};

// 2. BarRow: Renders a "Block" containing all tracks for a specific bar index
const BarRow: React.FC<{
    barIndex: number;
    phrase: Phrase;
    playbackState: { phraseIndex: number; barIndex: number; stepIndex: number; isPlaying: boolean };
    isActivePhrase: boolean;
    loopTracks: LoopTrack[];
    onUpdatePhrase: (newPhrase: Phrase) => void;
    onOpenMenu: (trackIndex: number, barIndex: number, stepIndex: number, coords: { x: number, y: number }) => void;
    menuState: {
        isOpen: boolean;
        phraseId: string;
        trackIndex: number;
        barIndex: number;
        stepIndex: number;
    };
}> = ({ barIndex, phrase, playbackState, isActivePhrase, loopTracks, onUpdatePhrase, onOpenMenu, menuState }) => {

    const handleDeleteBar = () => {
        if (!confirm(`Delete Bar ${barIndex + 1}?`)) return;

        const newPhrase = { ...phrase };
        newPhrase.tracks.forEach(track => {
            // Remove the bar at barIndex
            track.bars = track.bars.filter((_, idx) => idx !== barIndex);
        });
        onUpdatePhrase(newPhrase);
    };

    const [addMenuState, setAddMenuState] = React.useState<{ isOpen: boolean; x: number; y: number; barIndex: number } | null>(null);
    const [replaceLoop, setReplaceLoop] = React.useState(true);

    // Group tracks for the menu
    const menuItems = React.useMemo(() => {
        const items: { label: string; tracks: LoopTrack[] }[] = [];
        const processedIds = new Set<string>();

        loopTracks.forEach(lt => {
            if (lt.instrument === 'Djembe') return; // Skip Djembe
            if (processedIds.has(lt.id)) return;

            if (lt.groupId) {
                const groupMembers = loopTracks.filter(t => t.groupId === lt.groupId);
                // Check if ANY member is available to be added to this bar
                // Actually, for simplicity, if the group is "available", we show it.
                // What defines "available"?
                // If the group is NOT already fully present/replaced in this bar?
                // Or if we want to allow "re-adding" or "switching"?
                // Let's stick to: If any track in the group is NOT currently active in this bar, show the group.

                // But wait, the previous logic was:
                // if (!pt) return true; // Not in phrase
                // return !pt.bars[barIndex]?.isReplacement; // In phrase, but not active

                // For a group, we should probably show it if *any* member is not active.
                // But simpler: Just show all non-Djembe groups/tracks.
                // And let the user "add" them (which sets isReplacement=true).
                // If it's already added, maybe show a checkmark or disable?
                // The user said "Clicking it doesn't show Track". Maybe my filter was too strict.

                items.push({
                    label: groupMembers[0].name,
                    tracks: groupMembers
                });
                groupMembers.forEach(m => processedIds.add(m.id));
            } else {
                items.push({ label: lt.name, tracks: [lt] });
                processedIds.add(lt.id);
            }
        });
        return items;
    }, [loopTracks]);

    const handleAddTracksToBar = (tracksToAdd: LoopTrack[], targetBarIndex: number) => {
        const newPhrase = { ...phrase };

        tracksToAdd.forEach(loopTrack => {
            // Check if phrase already has this track
            let phraseTrack = newPhrase.tracks.find(t => t.name === loopTrack.name);

            if (!phraseTrack) {
                // Create new track if it doesn't exist
                const barCount = newPhrase.tracks[0].bars.length;

                phraseTrack = {
                    id: `${phrase.id}-${loopTrack.name.replace(/\s+/g, '')}`,
                    name: loopTrack.name,
                    instrument: loopTrack.instrument,
                    sampleBase: loopTrack.instrument === 'Djembe' ? 'Djembe_Bass' :
                        loopTrack.instrument === 'Dundun' ? 'Dundun_Open' :
                            loopTrack.instrument === 'Sangban' ? 'Sangban_Open' :
                                loopTrack.instrument === 'Kenkeni' ? 'Kenkeni_Open' : 'Djembe_Bass',
                    isMuted: false,
                    volume: 1,
                    bars: Array(barCount).fill(null).map((_, i) => ({
                        id: `${phrase.id}-${loopTrack.name}-b${i + 1}`,
                        timeSignature: [4, 4],
                        steps: Array(16).fill(null).map((__, stepIdx) => ({
                            id: `${phrase.id}-${loopTrack.name}-b${i + 1}-${stepIdx}`,
                            notes: [],
                            isActive: false
                        })),
                        isReplacement: false
                    })),
                    replaceLoopTrackId: loopTrack.id // Store the ID of the loop track this replaces
                };
                newPhrase.tracks.push(phraseTrack);
            }

            // Mark the specific bar as replacement
            if (phraseTrack && phraseTrack.bars[targetBarIndex]) {
                phraseTrack.bars[targetBarIndex].isReplacement = replaceLoop;
            }
        });

        onUpdatePhrase(newPhrase);
        setAddMenuState(null);
    };

    return (
        <div className="mb-4 flex items-start gap-2 group relative">
            {/* Tracks Stack */}
            {/* Tracks in this Bar */}
            <div className="flex flex-col pl-3">
                {phrase.tracks.map((track, trackIndex) => {
                    // Only render if it's Djembe OR if it's explicitly added to this bar
                    const isDjembe = track.instrument === 'Djembe';
                    const isAdded = track.bars[barIndex]?.isReplacement;

                    if (!isDjembe && !isAdded) return null;

                    return (

                        <div key={track.id} className="relative group flex items-center gap-2">
                            <div className="flex-1">
                                <TrackRow
                                    track={track}
                                    bar={track.bars[barIndex]}
                                    isActive={isActivePhrase && playbackState.barIndex === barIndex}
                                    currentStepIndex={playbackState.stepIndex}
                                    onUpdateBar={(newBar) => {
                                        const newPhrase = { ...phrase };
                                        newPhrase.tracks[trackIndex].bars[barIndex] = newBar;
                                        onUpdatePhrase(newPhrase);
                                    }}
                                    onOpenMenu={(stepIndex, coords) => {
                                        onOpenMenu(trackIndex, barIndex, stepIndex, coords);
                                    }}
                                    activeMenuStepIndex={
                                        menuState.isOpen &&
                                            menuState.phraseId === phrase.id &&
                                            menuState.trackIndex === trackIndex &&
                                            menuState.barIndex === barIndex
                                            ? menuState.stepIndex : null
                                    }
                                    onToggleMute={() => {
                                        const newPhrase = { ...phrase };
                                        newPhrase.tracks[trackIndex].isMuted = !newPhrase.tracks[trackIndex].isMuted;
                                        onUpdatePhrase(newPhrase);
                                    }}
                                />
                            </div>
                            {/* Remove Track Button (Only for non-Djembe) */}
                            {!isDjembe && (
                                <button
                                    onClick={() => {
                                        if (!confirm("Remove this track from this bar?")) return;
                                        const newPhrase = { ...phrase };

                                        // Helper to remove a track from a bar
                                        const removeTrackFromBar = (tIndex: number, bIndex: number) => {
                                            if (newPhrase.tracks[tIndex]?.bars[bIndex]) {
                                                newPhrase.tracks[tIndex].bars[bIndex].isReplacement = false;
                                            }
                                        };

                                        removeTrackFromBar(trackIndex, barIndex);

                                        // Check if this is a Main Instrument (S/D/K) and remove its Bell if present
                                        // We can check the name or look up the group from loopTracks
                                        // Simple name check:
                                        const isMain = ['Sangban', 'Dundun', 'Kenkeni'].some(inst => track.name.startsWith(inst));
                                        if (isMain) {
                                            // Find associated Bell (e.g., Sangban -> S-Bell)
                                            const bellName = track.name.startsWith('Sangban') ? 'S-Bell' :
                                                track.name.startsWith('Dundun') ? 'D-Bell' :
                                                    track.name.startsWith('Kenkeni') ? 'K-Bell' : null;

                                            if (bellName) {
                                                // Find the bell track in the phrase
                                                // Note: If we have multiple sets (Kenkeni 2), we need to be careful.
                                                // But currently phrase tracks are unique by name/id.
                                                // If we have "Kenkeni 2", its bell should be "K-Bell 2".
                                                // So we should look for a track that matches the pattern.
                                                // If track.name is "Kenkeni 2", bell is "K-Bell 2".

                                                let targetBellName = bellName;
                                                const numberMatch = track.name.match(/\d+$/);
                                                if (numberMatch) {
                                                    targetBellName += ` ${numberMatch[0]}`;
                                                }

                                                const bellTrackIndex = newPhrase.tracks.findIndex(t => t.name === targetBellName);
                                                if (bellTrackIndex !== -1) {
                                                    removeTrackFromBar(bellTrackIndex, barIndex);
                                                }
                                            }
                                        }

                                        onUpdatePhrase(newPhrase);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 transition-opacity"
                                    title="Remove Track"
                                >
                                    <Trash2 size={14} />
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Right Side Controls: Add Track & Delete Bar (Horizontal) */}
            <div className="pt-3 opacity-0 group-hover:opacity-100 transition-opacity flex flex-row gap-2">
                {/* Add Track Button */}
                {menuItems.length > 0 && (
                    <button
                        onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            // Calculate position to avoid cutoff
                            // Default to bottom-left of button, but if too close to bottom edge, go top-left
                            const spaceBelow = window.innerHeight - rect.bottom;
                            const showAbove = spaceBelow < 200; // If less than 200px below, show above

                            setAddMenuState({
                                isOpen: true,
                                x: rect.left,
                                y: showAbove ? rect.top : rect.bottom,
                                barIndex: barIndex // Store which bar triggered this
                            });
                        }}
                        className="p-1 text-gray-600 hover:text-blue-400 bg-gray-800/50 rounded hover:bg-gray-800"
                        title="Add Track to Bar"
                    >
                        <Plus size={16} />
                    </button>
                )}

                {/* Delete Bar Button */}
                <button
                    onClick={handleDeleteBar}
                    className="p-1 text-gray-600 hover:text-red-400 bg-gray-800/50 rounded hover:bg-gray-800"
                    title="Delete Bar"
                >
                    <Trash2 size={16} />
                </button>
            </div>

            {/* Add Track Menu Popover */}
            {addMenuState && addMenuState.barIndex === barIndex && (
                <>
                    <div
                        className="fixed inset-0 z-40"
                        onClick={() => setAddMenuState(null)}
                    />
                    <div
                        className="fixed z-50 bg-gray-800 border border-gray-700 rounded shadow-xl p-2 w-48"
                        style={{
                            top: addMenuState.y,
                            left: addMenuState.x - 150,
                            transform: addMenuState.y > window.innerHeight / 2 ? 'translateY(-100%)' : 'none' // Adjust if showing above
                        }}
                    >
                        <div className="text-xs text-gray-400 mb-2 px-2 font-bold">Add Track</div>

                        <div className="px-2 mb-2 flex items-center gap-2">
                            <input
                                type="checkbox"
                                id={`replace-${barIndex}`}
                                checked={replaceLoop}
                                onChange={(e) => setReplaceLoop(e.target.checked)}
                                className="rounded bg-gray-700 border-gray-600 text-blue-500 focus:ring-0"
                            />
                            <label htmlFor={`replace-${barIndex}`} className="text-xs text-gray-300 cursor-pointer">
                                Replace Loop
                            </label>
                        </div>

                        <div className="space-y-1">
                            {menuItems.map((item, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => handleAddTracksToBar(item.tracks, barIndex)}
                                    className="w-full text-left px-2 py-1.5 hover:bg-gray-700 rounded text-sm text-gray-200 flex items-center gap-2"
                                >
                                    <Plus size={12} /> {item.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export const SheetMusic: React.FC<SheetMusicProps> = ({
    phrases,
    activePhraseId,
    playbackMode,
    playbackState,
    loopTracks,
    onUpdatePhrase,
    onAddPhrase,
    onRemovePhrase,
    onSetPlaybackMode,
    onTriggerPhrase
}) => {

    const [addMenuState, setAddMenuState] = React.useState<{
        isOpen: boolean;
        x: number;
        y: number;
        barIndex: number;
    } | null>(null);

    const [menuState, setMenuState] = React.useState<{
        isOpen: boolean;
        position: { x: number, y: number };
        phraseId: string;
        trackIndex: number;
        barIndex: number;
        stepIndex: number;
    }>({
        isOpen: false,
        position: { x: 0, y: 0 },
        phraseId: '',
        trackIndex: -1,
        barIndex: -1,
        stepIndex: -1
    });

    const handleMenuSelect = (symbol: string, notes?: { symbol: string, velocity: number }[], timing?: '3:2' | '3:4' | null) => {
        if (!menuState.isOpen) return;

        const phrase = phrases.find(p => p.id === menuState.phraseId);
        if (!phrase) return;

        const track = phrase.tracks[menuState.trackIndex];
        const bar = track.bars[menuState.barIndex];
        const newSteps = [...bar.steps];

        // Logic similar to LoopEditor handleMenuSelect
        // If clearing
        if (!symbol && (!notes || notes.length === 0) && timing === null) {
            newSteps[menuState.stepIndex] = {
                ...newSteps[menuState.stepIndex],
                notes: [],
                isActive: false,
                timing: undefined
            };
        } else {
            // Updating
            const currentStep = newSteps[menuState.stepIndex];
            const newStep = {
                ...currentStep,
                isActive: true,
                notes: notes || [{ symbol, velocity: 1, volume: 1 }],
                timing: timing === null ? undefined : (timing || currentStep.timing)
            };
            newSteps[menuState.stepIndex] = newStep;

            // Handle triplet clearing of next steps
            if (timing === '3:2') {
                // Clear next 1 step
                if (menuState.stepIndex + 1 < newSteps.length) {
                    newSteps[menuState.stepIndex + 1] = { ...newSteps[menuState.stepIndex + 1], notes: [], isActive: false };
                }
            } else if (timing === '3:4') {
                // Clear next 3 steps
                for (let i = 1; i <= 3; i++) {
                    if (menuState.stepIndex + i < newSteps.length) {
                        newSteps[menuState.stepIndex + i] = { ...newSteps[menuState.stepIndex + i], notes: [], isActive: false };
                    }
                }
            }
        }

        // We need to construct the new phrase with potentially BOTH current bar and next bar updated.
        const newPhrase = {
            ...phrase,
            tracks: phrase.tracks.map((t, tIdx) => {
                if (tIdx !== menuState.trackIndex) return t;
                return {
                    ...t,
                    bars: t.bars.map((b, bIdx) => {
                        // Update Next Bar if needed
                        if (timing === '3:2' || timing === '3:4') {
                            const span = timing === '3:2' ? 2 : 4;
                            const stepsRemaining = bar.steps.length - menuState.stepIndex;
                            if (stepsRemaining < span) {
                                const overflow = span - stepsRemaining;
                                if (bIdx === menuState.barIndex + 1) {
                                    const nextBarSteps = [...b.steps];
                                    for (let i = 0; i < overflow; i++) {
                                        if (i < nextBarSteps.length) {
                                            nextBarSteps[i] = { ...nextBarSteps[i], notes: [], isActive: false };
                                        }
                                    }
                                    return { ...b, steps: nextBarSteps };
                                }
                            }
                        }

                        // Update Current Bar
                        if (bIdx === menuState.barIndex) {
                            return { ...b, steps: newSteps };
                        }

                        return b;
                    })
                };
            })
        };

        onUpdatePhrase(phrase.id, newPhrase);
        setMenuState(prev => ({ ...prev, isOpen: false }));
    };

    return (
        <div className="bg-gray-900 p-4 rounded-lg relative">
            {/* Step Menu */}
            {/* Step Menu */}
            {menuState.isOpen && (
                <StepMenu
                    position={menuState.position}
                    instrument="Djembe" // Currently only Djembe uses this menu
                    onClose={() => setMenuState(prev => ({ ...prev, isOpen: false }))}
                    onSelect={handleMenuSelect}
                />
            )}
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-blue-400">Arrangement (Solo)</h2>

                <div className="flex gap-2 bg-gray-800 p-1 rounded">
                    <button
                        onClick={() => onSetPlaybackMode('linear')}
                        className={`px - 3 py - 1 rounded text - sm ${playbackMode === 'linear' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'} `}
                    >
                        Linear Play
                    </button>
                    <button
                        onClick={() => onSetPlaybackMode('interactive')}
                        className={`px - 3 py - 1 rounded text - sm ${playbackMode === 'interactive' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-white'} `}
                    >
                        Interactive Loop
                    </button>
                </div>
            </div>

            {/* Phrases List */}
            <div className="space-y-12">
                {phrases.map((phrase, phraseIndex) => {
                    // Determine if this phrase is active
                    let isPhraseActive = false;
                    if (playbackState.isPlaying) {
                        if (playbackMode === 'linear') {
                            isPhraseActive = playbackState.phraseIndex === phraseIndex;
                        } else {
                            if (activePhraseId) {
                                isPhraseActive = phrase.id === activePhraseId;
                            } else {
                                isPhraseActive = playbackState.phraseIndex === phraseIndex;
                            }
                        }
                    }

                    // Determine number of bars (assume aligned, take first track)
                    const barCount = phrase.tracks[0]?.bars.length || 0;

                    return (
                        <div key={phrase.id} className={`pl - 2 ${activePhraseId === phrase.id ? 'border-l-2 border-blue-500' : ''} `}>
                            {/* Phrase Header */}
                            <div className="flex justify-between items-center mb-4">
                                <div className="flex items-center gap-4">
                                    <input
                                        value={phrase.name}
                                        onChange={(e) => onUpdatePhrase(phrase.id, { ...phrase, name: e.target.value })}
                                        className="bg-transparent font-bold text-lg text-white focus:outline-none focus:border-b border-blue-500 w-48"
                                    />
                                    <button
                                        onClick={() => onTriggerPhrase(phrase.id)}
                                        className={`p - 2 rounded - full ${activePhraseId === phrase.id ? 'bg-green-600 animate-pulse' : 'bg-green-800 hover:bg-green-700'} `}
                                        title="Play this phrase"
                                    >
                                        <Play size={16} />
                                    </button>
                                </div>
                                <div className="flex gap-2 items-center">
                                    <div className="h-4 w-px bg-gray-600 mx-2"></div>
                                    <button
                                        onClick={() => onUpdatePhrase(phrase.id, { ...phrase, isLooping: !phrase.isLooping })}
                                        className={`p - 1 rounded ${phrase.isLooping ? 'text-green-400' : 'text-gray-600'} `}
                                        title="Loop this phrase"
                                    >
                                        <Repeat size={16} />
                                    </button>
                                    <button onClick={() => onRemovePhrase(phrase.id)} className="text-red-400 hover:text-red-300">
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </div>

                            {/* Vertical Bar Stack */}
                            <div className="space-y-4">
                                {Array.from({ length: barCount }).map((_, barIndex) => (
                                    <BarRow
                                        key={barIndex}
                                        barIndex={barIndex}
                                        phrase={phrase}
                                        playbackState={playbackState}
                                        isActivePhrase={isPhraseActive}
                                        loopTracks={loopTracks}
                                        onUpdatePhrase={(newPhrase) => onUpdatePhrase(phrase.id, newPhrase)}
                                        onOpenMenu={(trackIndex, barIndex, stepIndex, coords) => {
                                            setMenuState({
                                                isOpen: true,
                                                position: coords,
                                                phraseId: phrase.id,
                                                trackIndex,
                                                barIndex,
                                                stepIndex
                                            });
                                        }}
                                        menuState={menuState}
                                    />
                                ))}
                            </div>

                            {/* Add Bar Button (Bottom of stack) */}
                            <button
                                onClick={() => {
                                    const newPhrase = { ...phrase };
                                    newPhrase.tracks.forEach(t => {
                                        t.bars.push({
                                            id: `${t.id}-b${t.bars.length + 1}`,
                                            timeSignature: [4, 4],
                                            steps: Array(16).fill(null).map((_, i) => ({
                                                id: `${t.id}-b${t.bars.length + 1}-${i}`,
                                                notes: [],
                                                isActive: false
                                            })),
                                            isReplacement: false
                                        });
                                    });
                                    onUpdatePhrase(phrase.id, newPhrase);
                                }}
                                className="flex items-center gap-1 px-3 py-1 mt-2 text-xs text-blue-400 hover:text-blue-300 bg-gray-800 rounded border border-gray-700 hover:border-blue-500 transition-colors w-fit"
                            >
                                <Plus size={14} /> Add Bar
                            </button>
                        </div>
                    );
                })}
            </div>

            <button
                onClick={onAddPhrase}
                className="w-full py-3 mt-8 border-2 border-dashed border-gray-700 rounded text-gray-500 hover:border-gray-500 hover:text-gray-300 flex items-center justify-center gap-2"
            >
                <Plus size={20} /> Add New Phrase
            </button>
        </div>
    );
};
