import React from 'react';
import { Circle, X as XIcon } from 'lucide-react';

import type { Note } from '../types';

interface StepProps {
    isActive: boolean;
    isCurrent: boolean;
    color: string;
    notes: Note[];
    timing?: '3:2' | '3:4';
    width?: number | string;
    onClick: (coords: { x: number, y: number }) => void;
    onContextMenu: (coords: { x: number, y: number }) => void;
    isMenuOpen?: boolean;
    isSubtle?: boolean; // For Bell tracks to be less prominent
}

export const Step: React.FC<StepProps> = ({ isActive, isCurrent, color, notes, width, onClick, onContextMenu, isMenuOpen, isSubtle }) => {
    const longPressTimer = React.useRef<number | undefined>(undefined);
    const isLongPress = React.useRef(false);

    const getCoords = (e: React.MouseEvent | React.TouchEvent | MouseEvent | TouchEvent) => {
        if ('touches' in e) {
            return { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
        return { x: (e as React.MouseEvent).clientX, y: (e as React.MouseEvent).clientY };
    };

    const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
        isLongPress.current = false;
        const coords = getCoords(e);

        longPressTimer.current = window.setTimeout(() => {
            isLongPress.current = true;
            onContextMenu(coords);
        }, 500);
    };

    const handleEnd = (e: React.MouseEvent | React.TouchEvent) => {
        if (longPressTimer.current !== undefined) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = undefined;
        }

        if (!isLongPress.current) {
            const coords = getCoords(e);
            onClick(coords);
        }
    };

    const handleCancel = () => {
        if (longPressTimer.current !== undefined) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = undefined;
        }
    };

    // Dynamic class generation based on state
    // If subtle, use darker border/bg for empty state
    const baseClasses = `h-12 border ${isSubtle ? 'border-gray-800 bg-gray-900/30' : 'border-gray-700'} rounded-sm cursor-pointer transition-all duration-100 flex items-center justify-center select-none relative touch-none`;
    let activeClasses = "bg-gray-800 hover:bg-gray-700 text-gray-500";

    // Render Icon based on symbol
    const renderSymbol = (symbol: string, size: number = 16, isGrace: boolean = false) => {
        const iconProps = { size, strokeWidth: 3 };
        const graceClass = isGrace ? "opacity-70" : "";

        // For Djembe, user prefers letters T, S, B, M
        // We can check if the symbol is one of these. 
        // Note: Other instruments (Bell, etc.) might still use shapes if desired, 
        // but for now let's stick to text for Djembe specific ones if that's the request.
        // Actually, the user specifically mentioned Tone=T, Slap=S, Bass=B, Mute=M.

        // Let's use a specific check or just default to text for these specific characters
        if (['B', 'T', 'S', 'M', 'X', 'O'].includes(symbol)) {
            // Use text for Djembe sounds (and maybe others for consistency?)
            // Wait, X and O are used for Bell/Kenkeni. 
            // If user wants T/S/B/M for Djembe, we should render those as text.
            // What about X (Bell)? The user didn't mention it.
            // Let's try to render text for B, T, S, M.

            if (['B', 'T', 'S', 'M'].includes(symbol)) {
                return <span className={`font-bold font-mono ${graceClass}`} style={{ fontSize: size }}>{symbol}</span>;
            }
        }

        switch (symbol) {
            // case 'B': return <ArrowDown {...iconProps} className={graceClass} />; // Bass (Replaced by text)
            // case 'T': return <Circle {...iconProps} fill="currentColor" className={graceClass} />; // Tone (Replaced by text)
            // case 'S': return <XIcon {...iconProps} className={graceClass} />; // Slap (Replaced by text)

            case 'X': return <XIcon {...iconProps} className={graceClass} />; // Bell (Keep as X icon?) Or text 'X'? User said Slap=S. Bell is usually X.
            case 'O': return <Circle {...iconProps} className={graceClass} />; // Open (Keep as Circle for Dununs?)

            // Mute for Dununs? 'M' is also used there.
            // If I change M to text, it affects Dununs too.
            // User said "Mute = M".

            default: return <span className={`font-bold ${graceClass}`} style={{ fontSize: size }}>{symbol}</span>;
        }
    };

    const renderContent = () => {
        if (!isActive || notes.length === 0) return null;

        // 1. Triplet (3 notes)
        if (notes.length === 3) {
            return (
                <div className="flex flex-col items-center justify-center h-full w-full">
                    <div className="flex gap-0.5 items-center justify-center">
                        {notes.map((note, i) => (
                            <div key={i} className="transform scale-90">
                                {renderSymbol(note.symbol, 14)}
                            </div>
                        ))}
                    </div>
                </div>
            );
        }

        // 2. Roll (2 notes, equal size)
        // We need to distinguish Roll (2 equal notes) from Flam (Grace + Main).
        // For now, let's assume if velocity is different or a specific flag?
        // The plan said: Flam = Grace note.
        // But currently Note structure doesn't have 'isGrace'.
        // We can infer Flam if the first note is lowercase in the menu?
        // Or we can check if the user selected a Flam from the menu which sets a special property?
        // Let's assume for now: 
        // If 2 notes and they are standard symbols (B, T, S), it's a Roll.
        // If we implement Flam, we might need a way to tag it.
        // Wait, the user image showed Flams as "oO", "xX".
        // Maybe we use lowercase for Grace notes in the symbol string?
        // Yes, let's use lowercase for Grace notes.

        if (notes.length === 2) {
            const first = notes[0].symbol;
            const second = notes[1].symbol;

            // Check for Flam (Grace note is lowercase)
            const isFlam = first === first.toLowerCase() && first !== first.toUpperCase();
            // (Simple check: if lowercase and not a number/symbol that doesn't change)
            // Actually B, T, S are uppercase. b, t, s are lowercase.

            if (isFlam) {
                return (
                    <div className="relative w-full h-full flex items-center justify-center">
                        <div className="absolute top-1 left-0.5 transform scale-75">
                            {renderSymbol(first.toUpperCase(), 12, true)}
                        </div>
                        <div className="ml-2">
                            {renderSymbol(second, 16)}
                        </div>
                    </div>
                );
            } else {
                // Roll (Two equal notes)
                return (
                    <div className="flex gap-0.5 items-center justify-center w-full h-full">
                        {notes.map((note, i) => (
                            <div key={i} className="transform scale-90">
                                {renderSymbol(note.symbol, 14)}
                            </div>
                        ))}
                    </div>
                );
            }
        }

        // 3. Single Note
        return renderSymbol(notes[0].symbol);
    };

    if (isActive) {
        activeClasses = `bg-${color}-600 text-white shadow-[0_0_5px_rgba(255,255,255,0.3)]`;
    }

    const currentClasses = isCurrent ? "border-white border-2" : "";
    const menuOpenClasses = isMenuOpen ? "ring-2 ring-yellow-400 z-10" : "";

    return (
        <div
            className={`${baseClasses} ${activeClasses} ${currentClasses} ${menuOpenClasses}`}
            style={{ width: width || '2rem' }} // Default w-8 is 2rem
            onMouseDown={handleStart}
            onMouseUp={handleEnd}
            onMouseLeave={handleCancel}
            onTouchStart={handleStart}
            onTouchEnd={(e) => handleEnd(e)}
            onContextMenu={(e) => {
                e.preventDefault();
                const coords = getCoords(e);
                onContextMenu(coords);
            }}
        >
            {renderContent()}
        </div>
    );
};
