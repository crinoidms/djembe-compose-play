import * as Tone from 'tone';

export class SoundPlayer {
    private sampler: Tone.Sampler | null = null;
    private isLoaded: boolean = false;
    private noteMap: Map<string, string> = new Map();

    constructor() {
        // Initialize note mapping
        this.noteMap.set('Djembe_Bass', 'C2');
        this.noteMap.set('Djembe_Tone', 'D2');
        this.noteMap.set('Djembe_Slap', 'E2');
        this.noteMap.set('Djembe_Mute', 'F#2');
        this.noteMap.set('Kenkeni_Open', 'F2');
        this.noteMap.set('Kenkeni_Bell', 'G2');
        this.noteMap.set('Kenkeni_Muffled', 'A2');
        this.noteMap.set('Sangban_Open', 'B2');
        this.noteMap.set('Sangban_Bell', 'C3');
        this.noteMap.set('Sangban_Muffled', 'D3');
        this.noteMap.set('Dunun_Open', 'E3');
        this.noteMap.set('Dunun_Bell', 'F3');
        this.noteMap.set('Dunun_Muffled', 'G3');
        this.noteMap.set('Shekere', 'A3');
    }

    async initialize() {
        if (this.isLoaded) return;

        await Tone.start();
        console.log("Tone.js started");

        // Create sampler
        this.sampler = new Tone.Sampler({
            urls: {
                'C2': '/snd/DjembeOne_Bass.mp3',
                'D2': '/snd/DjembeOne_Open.mp3',
                'E2': '/snd/DjembeOne_Slap.mp3',
                'F#2': '/snd/DjembeOne_Mute.mp3',
                'F2': '/snd/Kenkeni_Open.mp3',
                'G2': '/snd/Kenkeni_Bell_Open.mp3',
                'A2': '/snd/Kenkeni_Muffled.mp3',
                'B2': '/snd/Sangban_Open.mp3',
                'C3': '/snd/Sangban_Bell_Open.mp3',
                'D3': '/snd/Sangban_Muffled.mp3',
                'E3': '/snd/Doundoun_Open.mp3',
                'F3': '/snd/Doundoun_Bell_Open.mp3',
                'G3': '/snd/Doundoun_Muffled.mp3',
                'A3': '/snd/Shekere.mp3',
            },
            onload: () => {
                console.log("All default samples loaded (Sampler)");
                this.isLoaded = true;
            },
            baseUrl: ""
        }).toDestination();
    }

    // Kept for compatibility but now unused or redirects to sampler load?
    // Actually loadAllDefaults is called by useAudio. 
    // We can make it a no-op or ensure initialize is called.
    async loadAllDefaults() {
        if (!this.sampler) {
            await this.initialize();
        }
        // Wait for sampler to load? 
        // Tone.Sampler loads async. We can check this.sampler.loaded
        if (this.sampler && !this.sampler.loaded) {
            await Tone.loaded();
        }
    }

    // Legacy method support (unused now but good to keep signature)
    async loadSample(name: string, url: string) {
        // Dynamic loading not easily supported with single Sampler map unless we add to it
        console.warn("Dynamic loading not fully supported in Sampler mode yet");
    }

    play(name: string, time?: number) {
        if (!this.sampler || !this.isLoaded) return;

        const note = this.noteMap.get(name);
        if (note) {
            // console.log(`SoundPlayer: Triggering ${name} (${note}) at ${time}`);
            this.sampler.triggerAttack(note, time);
        } else {
            console.warn(`Sound ${name} not found in map`);
        }
    }
}

export const soundPlayer = new SoundPlayer();
