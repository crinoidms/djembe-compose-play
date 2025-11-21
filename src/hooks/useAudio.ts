import { useState, useEffect, useCallback } from 'react';
import { soundPlayer } from '../utils/SoundPlayer';
import * as Tone from 'tone';

export function useAudio() {
    const [isReady, setIsReady] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);

    useEffect(() => {
        // Initial setup if needed
    }, []);

    const initializeAudio = useCallback(async () => {
        try {
            await soundPlayer.initialize();
            await soundPlayer.loadAllDefaults();
            setIsReady(true);
        } catch (error) {
            console.error("Failed to initialize audio:", error);
        }
    }, []);

    const togglePlay = useCallback(async () => {
        if (!isReady) await initializeAudio();

        if (Tone.Transport.state === 'started') {
            Tone.Transport.stop();
            setIsPlaying(false);
        } else {
            Tone.Transport.start();
            setIsPlaying(true);
        }
    }, [isReady, initializeAudio]);

    const playSound = useCallback((name: string, time?: number) => {
        if (!isReady) return;
        soundPlayer.play(name, time);
    }, [isReady]);

    return {
        isReady,
        isPlaying,
        initializeAudio,
        togglePlay,
        playSound
    };
}
