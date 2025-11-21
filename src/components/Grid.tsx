import React, { useState, useEffect } from 'react';
import { LoopEditor } from './LoopEditor';
import { SheetMusic } from './SheetMusic';
import { useAudio } from '../hooks/useAudio';
import type { Project, LoopTrack, Phrase, Step, Bar } from '../types';
import { Play, Square, Download, Upload, Trash2 } from 'lucide-react';
import * as Tone from 'tone';

const createEmptyStep = (id: string): Step => ({
    id,
    isActive: false,
    notes: []
});

const createEmptyBar = (id: string): Bar => ({
    id,
    timeSignature: [4, 4],
    steps: Array(16).fill(null).map((_, i) => createEmptyStep(`${id}-${i}`))
});

const createEmptyLoopTrack = (id: string, instrument: string, sampleBase: string, length: number = 16, groupId?: string, name?: string): LoopTrack => {
    return {
        id,
        name: name || instrument,
        instrument,
        sampleBase,
        length,
        steps: Array(length).fill(null).map((_, i) => createEmptyStep(`${id}-${i}`)),
        isMuted: false,
        volume: 0.8,
        groupId
    };
};

const createEmptyPhrase = (id: string, name: string): Phrase => ({
    id,
    name,
    tracks: [{
        id: `${id}-t1`,
        name: 'Solo Djembe',
        instrument: 'Djembe',
        sampleBase: 'Djembe_Bass',
        bars: [createEmptyBar(`${id}-t1-b1`)],
        isMuted: false,
        volume: 1
    }],
    isLooping: false
});

export const Grid: React.FC = () => {
    const { isReady, isPlaying, togglePlay, playSound, initializeAudio } = useAudio();

    // Main Project State
    const [project, setProject] = useState<Project>({
        id: 'default',
        name: 'New Composition',
        bpm: 120,
        playbackMode: 'linear',
        activePhraseId: null,
        loops: [
            // Sangban Set (First)
            createEmptyLoopTrack('l1', 'Sangban', 'Sangban_Open', 16, 'group-default-sangban'),
            createEmptyLoopTrack('l2', 'S-Bell', 'Sangban_Bell', 16, 'group-default-sangban'),
            // Dundun Set (Second)
            createEmptyLoopTrack('l3', 'Dundun', 'Dunun_Open', 16, 'group-default-dundun'),
            createEmptyLoopTrack('l4', 'D-Bell', 'Dunun_Bell', 16, 'group-default-dundun'),
            // Kenkeni Set (Third)
            createEmptyLoopTrack('l5', 'Kenkeni', 'Kenkeni_Open', 16, 'group-default-kenkeni'),
            createEmptyLoopTrack('l6', 'K-Bell', 'Kenkeni_Bell', 16, 'group-default-kenkeni'),
            // Djembe Track (Last)
            createEmptyLoopTrack('l0', 'Djembe', 'Djembe_Bass', 16),
        ],
        arrangement: [
            createEmptyPhrase('p1', 'Intro')
        ]
    });

    // Playback State for UI
    const [playbackState, setPlaybackState] = useState({
        phraseIndex: 0,
        barIndex: 0,
        stepIndex: 0,
        totalSixteenths: 0
    });

    // Refs for playback state to avoid closure staleness in Tone.Transport callback
    const playbackRef = React.useRef({
        phraseIndex: 0,
        barIndex: 0,
        stepIndex: 0,
        isPlaying: false
    });

    // Sync ref with isPlaying
    useEffect(() => {
        playbackRef.current.isPlaying = isPlaying;
        if (!isPlaying) {
            // Reset on stop
            playbackRef.current = { phraseIndex: 0, barIndex: 0, stepIndex: 0, isPlaying: false };
        }
    }, [isPlaying]);

    // Ref for project state to avoid stale closures in Transport callback
    const projectRef = React.useRef(project);
    useEffect(() => {
        console.log('Grid: projectRef updated', project.arrangement[0].tracks[0].bars[0].steps.filter(s => s.notes.length > 0).length, 'steps with notes');
        projectRef.current = project;
    }, [project]);

    // Sync BPM
    useEffect(() => {
        Tone.Transport.bpm.value = project.bpm;
    }, [project.bpm]);

    // Watchdog: Monitor Transport (Log only for now)
    useEffect(() => {
        if (!isPlaying) return;

        const interval = setInterval(() => {
            if (Tone.Transport.state !== 'started') {
                console.warn('Watchdog: Transport stuck (not started)');
                // Tone.Transport.start(); // Disabled auto-restart to debug
            }
            if (Tone.context.state !== 'running') {
                console.warn('Watchdog: Context suspended');
                // Tone.context.resume();
            }
        }, 2000);

        return () => clearInterval(interval);
    }, [isPlaying]);

    // --- Audio Scheduling Logic ---
    useEffect(() => {
        if (!isReady) return;

        // Only cancel if we are re-initializing the scheduler (which shouldn't happen often now)
        // Tone.Transport.cancel(); 

        const repeatId = Tone.Transport.scheduleRepeat((time) => {
            const currentProject = projectRef.current;
            // 1. Play Loops (Background)
            // Use ticks for precise step calculation (16th note = 192/4 = 48 ticks usually, but safer to calculate)
            // Tone.Transport.PPQ is pulses per quarter note (default 192)
            // 16th note duration in ticks = PPQ / 4
            const ppq = Tone.Transport.PPQ;
            const ticksPerSixteenth = ppq / 4;

            // Current position in sixteenths (rounded to avoid jitter)
            // We use the transport's current ticks, but we must be careful about the 'time' argument
            // The 'time' argument is the *scheduled* time. 
            // We can calculate the tick position for this scheduled time.
            const currentTicks = Tone.Transport.getTicksAtTime(time);
            const sixteenths = Math.round(currentTicks / ticksPerSixteenth);

            // console.log('Playback Tick:', {
            //     time,
            //     currentTicks,
            //     sixteenths,
            //     transportState: Tone.Transport.state,
            //     contextState: Tone.context.state,
            //     bpm: Tone.Transport.bpm.value
            // });

            // Safety delay to ensure notes aren't scheduled in the past
            // This fixes the "First note missing" issue
            const safetyDelay = 0.05;
            const playTime = time + safetyDelay;

            // --- 1. Determine Arrangement Position FIRST ---
            // We need this to know which loops to mute (replace logic)
            let currentPhraseIndex = 0;
            let currentBarIndex = 0;
            let currentStepIndex = 0;

            if (currentProject.playbackMode === 'interactive' && currentProject.activePhraseId) {
                // Interactive Mode: Loop the active phrase
                const foundIndex = currentProject.arrangement.findIndex(p => p.id === currentProject.activePhraseId);
                if (foundIndex !== -1) {
                    currentPhraseIndex = foundIndex;
                    const phrase = currentProject.arrangement[foundIndex];
                    // Calculate total steps in this phrase (use first track as reference)
                    const phraseLength = (phrase.tracks[0]?.bars?.length || 0) * 16;
                    if (phraseLength > 0) {
                        const localStep = sixteenths % phraseLength;
                        currentBarIndex = Math.floor(localStep / 16);
                        currentStepIndex = localStep % 16;
                    }
                }
            } else {
                // Linear Mode: Walk the timeline
                let remainingSteps = sixteenths;

                // Calculate total arrangement length to loop the whole song
                const totalArrangementSteps = currentProject.arrangement.reduce((acc, p) => acc + ((p.tracks[0]?.bars?.length || 0) * 16), 0);
                if (totalArrangementSteps > 0) {
                    remainingSteps = remainingSteps % totalArrangementSteps;
                }

                for (let i = 0; i < currentProject.arrangement.length; i++) {
                    const phrase = currentProject.arrangement[i];
                    const phraseLength = (phrase.tracks[0]?.bars?.length || 0) * 16;

                    if (remainingSteps < phraseLength) {
                        currentPhraseIndex = i;
                        currentBarIndex = Math.floor(remainingSteps / 16);
                        currentStepIndex = remainingSteps % 16;
                        break;
                    }
                    remainingSteps -= phraseLength;
                }
            }

            // Calculate Muted Loops based on Active Phrase AND Current Bar
            const activePhrase = currentProject.arrangement[currentPhraseIndex];
            const mutedLoopTrackIds = new Set<string>();
            if (activePhrase) {
                activePhrase.tracks.forEach(t => {
                    // Only mute if the track has a replacement ID AND the current bar is marked as replacement
                    if (t.replaceLoopTrackId && t.bars[currentBarIndex]?.isReplacement) {
                        mutedLoopTrackIds.add(t.replaceLoopTrackId);
                    }
                });
            }
            console.log('Replace Debug:', {
                phraseIndex: currentPhraseIndex,
                activePhraseId: activePhrase?.id,
                mutedIds: Array.from(mutedLoopTrackIds)
            });



            currentProject.loops.forEach(track => {
                if (track.isMuted || mutedLoopTrackIds.has(track.id)) return;
                const stepIndex = sixteenths % track.length;
                const step = track.steps[stepIndex];
                if (step && step.isActive && step.notes.length > 0) {
                    const sixteenthDuration = Tone.Time("16n").toSeconds();

                    // Helper to play a note
                    const playNote = (note: { symbol: string, velocity?: number }, timeOffset: number) => {
                        const symbol = note.symbol.toUpperCase(); // Normalize symbol
                        let soundName = '';

                        if (track.instrument === 'Djembe') {
                            if (symbol === 'B') soundName = 'Djembe_Bass';
                            else if (symbol === 'T') soundName = 'Djembe_Tone';
                            else if (symbol === 'S') soundName = 'Djembe_Slap';
                            else if (symbol === 'M') soundName = 'Djembe_Mute';
                        } else if (['Kenkeni', 'Sangban', 'Dundun'].includes(track.instrument)) {
                            const prefix = track.instrument === 'Dundun' ? 'Dunun' : track.instrument;
                            if (symbol === 'X') soundName = `${prefix}_Bell`;
                            else if (symbol === 'O') soundName = `${prefix}_Open`;
                            else if (symbol === 'M') soundName = `${prefix}_Muffled`;
                        } else if (track.instrument === 'Bell') {
                            if (symbol === 'X') soundName = 'Kenkeni_Bell';
                        } else if (track.instrument === 'Shekere') {
                            if (symbol === 'O') soundName = 'Shekere';
                        }

                        if (soundName) {
                            // We should pass velocity to playSound if supported, but for now just play
                            // If we want velocity support, we need to update useAudio/SoundPlayer
                            // For now, let's assume standard velocity
                            playSound(soundName, playTime + timeOffset);
                        }
                    };

                    // Determine Playback Pattern based on notes count and type
                    // Determine Playback Pattern based on notes count and type
                    if (track.instrument === 'Djembe') {
                        // Check for explicit timing (Slow/Fast Triplets)
                        if (step.timing && step.notes.length === 3) {
                            let duration = sixteenthDuration; // Default 1 step
                            if (step.timing === '3:2') duration = sixteenthDuration * 2;
                            if (step.timing === '3:4') duration = sixteenthDuration * 4;

                            const interval = duration / 3;
                            console.log('Playing Triplet:', { timing: step.timing, duration, interval, notes: step.notes.length });
                            step.notes.forEach((note, i) => {
                                const timeOffset = i * interval;
                                // console.log(`  Note ${i}: ${note.symbol} at +${timeOffset.toFixed(3)}s`);
                                playNote(note, timeOffset);
                            });
                        }
                        else if (step.notes.length > 1) {
                            if (step.notes.length === 3) {
                                // Standard Triplet (Fast, within 1 step) - fallback if no timing set
                                const tripletOffset = sixteenthDuration / 3;
                                step.notes.forEach((note, i) => playNote(note, i * tripletOffset));
                            } else if (step.notes.length === 2) {
                                const first = step.notes[0];
                                const isFlam = first.symbol !== first.symbol.toUpperCase();

                                if (isFlam) {
                                    // Flam
                                    playNote(first, 0);
                                    playNote(step.notes[1], 0.03);
                                } else {
                                    // Roll
                                    const rollOffset = sixteenthDuration / 2;
                                    step.notes.forEach((note, i) => playNote(note, i * rollOffset));
                                }
                            }
                        } else if (step.notes.length === 1) {
                            // Single Note
                            playNote(step.notes[0], 0);
                        }
                    } else {
                        // Non-Djembe instruments
                        playNote(step.notes[0], 0);
                    }
                }
            });

            // --- 3. Play Arrangement (Foreground) ---
            // Position already calculated above

            // Play the note for the calculated position

            if (activePhrase) {
                console.log('Playing Solo:', currentPhraseIndex, currentBarIndex, currentStepIndex, 'Tracks:', activePhrase.tracks.length);
                activePhrase.tracks.forEach(track => {
                    console.log('Checking Track:', track.name, 'Muted:', track.isMuted);
                    if (track.isMuted) return;

                    const bar = track.bars[currentBarIndex];
                    console.log('  Bar:', !!bar);
                    if (bar) {
                        const step = bar.steps[currentStepIndex];
                        // console.log('  Step:', !!step, 'Notes:', step?.notes?.length);
                        if (step && step.notes.length > 0) {
                            const sixteenthDuration = Tone.Time("16n").toSeconds();

                            const playSoloNote = (note: { symbol: string, velocity?: number }, timeOffset: number) => {
                                // Use track.sampleBase to determine sound
                                let sound = `${track.sampleBase}_${note.symbol}`;

                                // Handle special symbols if needed (similar to LoopTrack logic)
                                if (note.symbol === 'B') sound = `${track.sampleBase}_Bass`;
                                if (note.symbol === 'T') sound = `${track.sampleBase}_Tone`;
                                if (note.symbol === 'S') sound = `${track.sampleBase}_Slap`;
                                if (note.symbol === 'M') sound = `${track.sampleBase}_Muffled`;

                                // Fallback for simple mapping
                                if (track.instrument === 'Djembe') {
                                    if (note.symbol === 'B') sound = 'Djembe_Bass';
                                    if (note.symbol === 'T') sound = 'Djembe_Tone';
                                    if (note.symbol === 'S') sound = 'Djembe_Slap';
                                    if (note.symbol === 'M') sound = 'Djembe_Mute';
                                } else if (['Kenkeni', 'Sangban', 'Dundun'].includes(track.instrument)) {
                                    const prefix = track.instrument === 'Dundun' ? 'Dunun' : track.instrument;
                                    if (note.symbol === 'X') sound = `${prefix}_Bell`;
                                    else if (note.symbol === 'O') sound = `${prefix}_Open`;
                                    else if (note.symbol === 'M') sound = `${prefix}_Muffled`;
                                } else if (track.instrument === 'Bell') {
                                    if (note.symbol === 'X') sound = 'Kenkeni_Bell';
                                } else if (track.instrument === 'Shekere') {
                                    if (note.symbol === 'O') sound = 'Shekere';
                                }

                                // console.log('Solo Note:', { track: track.name, symbol: note.symbol, sound, velocity: note.velocity });
                                playSound(sound, playTime + timeOffset);
                            };

                            if (track.instrument === 'Djembe') {
                                // Check for explicit timing (Slow/Fast Triplets)
                                if (step.timing && step.notes.length === 3) {
                                    let duration = sixteenthDuration; // Default 1 step
                                    if (step.timing === '3:2') duration = sixteenthDuration * 2;
                                    if (step.timing === '3:4') duration = sixteenthDuration * 4;

                                    const interval = duration / 3;
                                    // console.log('Playing Solo Triplet:', { timing: step.timing, duration, interval });
                                    step.notes.forEach((note, i) => {
                                        playSoloNote(note, i * interval);
                                    });
                                }
                                else if (step.notes.length > 1) {
                                    if (step.notes.length === 3) {
                                        // Standard Triplet (Fast)
                                        const tripletOffset = sixteenthDuration / 3;
                                        step.notes.forEach((note, i) => playSoloNote(note, i * tripletOffset));
                                    } else if (step.notes.length === 2) {
                                        const first = step.notes[0];
                                        const isFlam = first.symbol !== first.symbol.toUpperCase();

                                        if (isFlam) {
                                            playSoloNote(first, 0);
                                            playSoloNote(step.notes[1], 0.03);
                                        } else {
                                            const rollOffset = sixteenthDuration / 2;
                                            step.notes.forEach((note, i) => playSoloNote(note, i * rollOffset));
                                        }
                                    }
                                } else if (step.notes.length === 1) {
                                    playSoloNote(step.notes[0], 0);
                                }
                            } else {
                                // Non-Djembe instruments
                                playSoloNote(step.notes[0], 0);
                            }
                        }
                    }
                });
            }



            // Update Ref (for other consumers if any) and State
            playbackRef.current.phraseIndex = currentPhraseIndex;
            playbackRef.current.barIndex = currentBarIndex;
            playbackRef.current.stepIndex = currentStepIndex;

            setPlaybackState({
                phraseIndex: currentPhraseIndex,
                barIndex: currentBarIndex,
                stepIndex: currentStepIndex,
                totalSixteenths: sixteenths
            });

        }, "16n");

        return () => {
            Tone.Transport.clear(repeatId);
        };
    }, [isReady, project.loops, project.arrangement, project.playbackMode, project.activePhraseId, playSound]);


    // --- Event Handlers ---

    const updateLoopTrack = (id: string, newTrack: LoopTrack) => {
        setProject(prev => {
            // Check if length changed, if so, update all in group
            const oldTrack = prev.loops.find(t => t.id === id);
            if (oldTrack && oldTrack.groupId && oldTrack.length !== newTrack.length) {
                return {
                    ...prev,
                    loops: prev.loops.map(t => {
                        if (t.groupId === oldTrack.groupId) {
                            // Sync length
                            const newSteps = newTrack.length > t.length
                                ? [...t.steps, ...Array(newTrack.length - t.length).fill(null).map((_, i) => createEmptyStep(`${t.id}-${t.length + i}`))]
                                : t.steps.slice(0, newTrack.length);
                            return { ...t, length: newTrack.length, steps: newSteps };
                        }
                        return t.id === id ? newTrack : t;
                    })
                };
            }

            return {
                ...prev,
                loops: prev.loops.map(t => t.id === id ? newTrack : t)
            };
        });
    };

    const addLoopTrack = (instrument: string, sampleBase: string, groupId?: string, explicitName?: string) => {
        setProject(prev => {
            // Auto-numbering logic if name not provided
            let name = explicitName;
            if (!name) {
                const existingCount = prev.loops.filter(t => t.instrument === instrument).length;
                name = existingCount > 0 ? `${instrument} ${existingCount + 1}` : instrument;
            }

            const id = `l${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            return {
                ...prev,
                loops: [...prev.loops, createEmptyLoopTrack(id, instrument, sampleBase, 16, groupId, name)]
            };
        });
    };

    const removeLoopTrack = (id: string) => {
        setProject(prev => {
            const trackToRemove = prev.loops.find(t => t.id === id);
            if (trackToRemove && trackToRemove.groupId) {
                // Remove all tracks in the same group
                return {
                    ...prev,
                    loops: prev.loops.filter(t => t.groupId !== trackToRemove.groupId)
                };
            }
            return {
                ...prev,
                loops: prev.loops.filter(t => t.id !== id)
            };
        });
    };

    const updatePhrase = (id: string, newPhrase: Phrase) => {
        console.log('Grid.updatePhrase:', id, newPhrase.tracks[0].bars[0].steps.filter(s => s.notes.length > 0).length, 'steps with notes');
        setProject(prev => ({
            ...prev,
            arrangement: prev.arrangement.map(p => p.id === id ? newPhrase : p)
        }));
    };

    const addPhrase = () => {
        const id = `p${Date.now()}`;
        setProject(prev => ({
            ...prev,
            arrangement: [...prev.arrangement, createEmptyPhrase(id, `Phrase ${prev.arrangement.length + 1}`)]
        }));
    };

    const removePhrase = (id: string) => {
        setProject(prev => ({
            ...prev,
            arrangement: prev.arrangement.filter(p => p.id !== id)
        }));
    };

    // Persistence
    const handleExport = () => {
        const data = JSON.stringify(project, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${project.name.replace(/\s+/g, '_')}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const imported = JSON.parse(e.target?.result as string);
                setProject(imported);
            } catch (err) {
                alert("Invalid file");
            }
        };
        reader.readAsText(file);
    };

    const handleClear = () => {
        if (confirm("Clear all?")) {
            setProject(prev => ({
                ...prev,
                loops: prev.loops.map(t => ({ ...t, steps: t.steps.map(s => ({ ...s, isActive: false, notes: [] })) })),
                arrangement: [createEmptyPhrase('p1', 'Intro')]
            }));
        }
    };

    return (
        <div className="p-6 bg-gray-950 min-h-screen text-white font-sans">
            <div className="max-w-6xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between mb-6 bg-gray-900 p-4 rounded-lg shadow-lg sticky top-0 z-50">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={togglePlay}
                            className={`p-3 rounded-full transition-colors ${isPlaying ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'}`}
                        >
                            {isPlaying ? <Square fill="white" /> : <Play fill="white" />}
                        </button>

                        <div className="flex flex-col">
                            <span className="text-xs text-gray-400 uppercase tracking-wider">Tempo</span>
                            <div className="flex items-center gap-2">
                                <button onClick={() => setProject(p => ({ ...p, bpm: Math.max(40, p.bpm - 5) }))} className="text-gray-500 hover:text-white">-</button>
                                <span className="text-xl font-bold w-16 text-center">{project.bpm} BPM</span>
                                <button onClick={() => setProject(p => ({ ...p, bpm: Math.min(240, p.bpm + 5) }))} className="text-gray-500 hover:text-white">+</button>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        {!isReady && (
                            <button onClick={initializeAudio} className="px-4 py-2 bg-blue-600 rounded hover:bg-blue-500 animate-pulse">
                                Enable Audio
                            </button>
                        )}
                        <div className="flex items-center gap-2 ml-4 border-l border-gray-700 pl-4">
                            <button onClick={handleClear} className="p-2 hover:text-red-500"><Trash2 size={20} /></button>
                            <button onClick={handleExport} className="p-2 hover:text-blue-500"><Download size={20} /></button>
                            <label className="p-2 hover:text-green-500 cursor-pointer">
                                <Upload size={20} />
                                <input type="file" accept=".json" onChange={handleImport} className="hidden" />
                            </label>
                        </div>
                    </div>
                </div>

                {/* Loop Editor */}
                <LoopEditor
                    tracks={project.loops}
                    currentSixteenths={isPlaying ? playbackState.totalSixteenths : -1}
                    onUpdateTrack={updateLoopTrack}
                    onAddTrack={addLoopTrack}
                    onRemoveTrack={removeLoopTrack}
                />

                {/* Sheet Music */}
                <SheetMusic
                    phrases={project.arrangement}
                    activePhraseId={project.activePhraseId}
                    playbackMode={project.playbackMode}
                    playbackState={{ ...playbackState, isPlaying }}
                    loopTracks={project.loops}
                    onUpdatePhrase={updatePhrase}
                    onAddPhrase={addPhrase}
                    onRemovePhrase={removePhrase}
                    onSetPlaybackMode={(mode) => setProject(p => ({ ...p, playbackMode: mode }))}
                    onTriggerPhrase={(id) => {
                        setProject(p => ({ ...p, activePhraseId: id }));
                        if (!isPlaying) togglePlay();
                    }}
                />
            </div>
        </div>
    );
};
