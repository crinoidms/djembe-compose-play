export type InstrumentType = 'Djembe' | 'Dunun' | 'Bell';

export interface Note {
    symbol: string; // 'B', 'T', 'S', 'M', 'X', etc.
    velocity: number; // 0-1
    volume: number; // 0-1
}

export interface Step {
    id: string;
    notes: Note[]; // Support multiple hits per step (e.g. flam) although usually single
    isActive: boolean; // Kept for compatibility, but symbol is primary
    timing?: '3:2' | '3:4'; // Special timing: 3 notes in 2 steps, or 3 notes in 4 steps
}

// --- Loop Section Types ---
export interface LoopTrack {
    id: string;
    name: string;
    instrument: string; // e.g., 'Kenkeni', 'Sangban'
    sampleBase: string; // e.g., 'Kenkeni_Open'
    length: number; // Number of steps (e.g., 16, 32)
    steps: Step[];
    isMuted: boolean;
    volume: number;
    groupId?: string; // For linking Drum + Bell tracks
}

// --- Sheet Music Section Types ---
export interface Bar {
    id: string;
    timeSignature: [number, number]; // [4, 4] or [3, 4]
    steps: Step[]; // Usually 16 steps for 4/4
    isReplacement?: boolean; // If true, this bar replaces the corresponding loop track
}

export interface PhraseTrack {
    id: string;
    name: string; // e.g. "Solo Djembe", "Bell Acc."
    instrument: string;
    sampleBase: string;
    bars: Bar[]; // Sequence of bars for this specific track
    replaceLoopTrackId?: string; // Optional: ID of a LoopTrack to mute when this plays
    isMuted: boolean;
    volume: number;
}

export interface Phrase {
    id: string;
    name: string; // e.g., "Intro", "Solo A"
    tracks: PhraseTrack[]; // Multiple tracks running in parallel
    isLooping: boolean; // If true, this phrase loops in Interactive Mode
}

// --- Main Project State ---
export interface Project {
    id: string;
    name: string;
    bpm: number;
    loops: LoopTrack[];
    arrangement: Phrase[];
    playbackMode: 'linear' | 'interactive';
    activePhraseId: string | null; // For interactive mode
}
