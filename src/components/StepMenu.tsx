import React from 'react';
import { X, Trash2 } from 'lucide-react';

interface StepMenuProps {
    position: { x: number, y: number };
    instrument: string;
    onSelect: (symbol: string, notes?: { symbol: string, velocity: number }[], timing?: '3:2' | '3:4' | null) => void;
    onClose: () => void;
}

export const StepMenu: React.FC<StepMenuProps> = ({ position, instrument, onSelect, onClose }) => {
    const menuRef = React.useRef<HTMLDivElement>(null);
    const [tripletSpeed, setTripletSpeed] = React.useState<'3:2' | '3:4' | null>(null);

    React.useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [onClose]);

    // Only Djembe has the advanced menu
    if (instrument !== 'Djembe') return null;

    const rolls = [
        ['T', 'T'], ['S', 'S'],
        ['T', 'S'], ['S', 'T'],
        ['B', 'T'], ['B', 'S'],
        ['T', 'B'], ['S', 'B']
    ];

    const flams = [
        ['t', 'T'], ['s', 'S'],
        ['t', 'S'], ['s', 'T'],
        ['b', 'T'], ['b', 'S'],
        ['t', 'B'], ['s', 'B']
    ];

    const [tripletNotes, setTripletNotes] = React.useState<string[]>(['T', 'T', 'T']);
    const [activeSlot, setActiveSlot] = React.useState<number>(0);

    const handleBuilderInput = (symbol: string) => {
        const newNotes = [...tripletNotes];
        newNotes[activeSlot] = symbol;
        setTripletNotes(newNotes);
        setActiveSlot((prev) => (prev + 1) % 3); // Auto-advance
    };

    const handleApplyTriplet = () => {
        if (!tripletSpeed) return;
        const noteObjects = tripletNotes.map(sym => ({
            symbol: sym,
            velocity: 1
        }));
        onSelect(tripletNotes[0], noteObjects, tripletSpeed);
    };

    // Generate all 27 permutations of B, T, S
    const sounds = ['B', 'T', 'S'];
    const triplets: string[][] = [];
    sounds.forEach(s1 => {
        sounds.forEach(s2 => {
            sounds.forEach(s3 => {
                triplets.push([s1, s2, s3]);
            });
        });
    });

    const handleOptionClick = (notes: string[], isTriplet: boolean = false) => {
        const noteObjects = notes.map(sym => ({
            symbol: sym,
            velocity: sym === sym.toLowerCase() ? 0.6 : 1 // Lower velocity for grace notes
        }));

        // Pass timing only if it's a triplet
        onSelect(notes[0], noteObjects, isTriplet ? tripletSpeed : undefined);
    };

    // Calculate adjusted position to keep menu on screen
    // Offset Y by +20px to avoid covering the click point directly
    // Assuming menu height is roughly 450px max
    const adjustedY = Math.min(position.y + 20, window.innerHeight - 450);
    // Also ensure it doesn't go off the right edge (width approx 400px now with extra column)
    const adjustedX = Math.min(position.x, window.innerWidth - 420);

    return (
        <div
            ref={menuRef}
            className="fixed z-50 bg-gray-800 border border-gray-600 rounded-lg shadow-xl p-4 text-white flex gap-4"
            style={{ top: adjustedY, left: adjustedX }}
        >
            <button onClick={onClose} className="absolute top-2 right-2 text-gray-400 hover:text-white">
                <X size={16} />
            </button>

            {/* Basic Column */}
            <div className="flex flex-col gap-2">
                <h3 className="text-sm font-bold text-orange-400 mb-1 border-b border-gray-600 pb-1">Basic</h3>
                <div className="grid grid-cols-1 gap-2">
                    {['B', 'T', 'S', 'M'].map(sym => (
                        <button
                            key={sym}
                            onClick={() => handleOptionClick([sym])}
                            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded text-sm font-bold font-mono"
                        >
                            {sym}
                        </button>
                    ))}
                    <button
                        onClick={() => onSelect('', [], null)}
                        className="px-4 py-2 bg-red-900/50 hover:bg-red-800/50 rounded text-sm flex items-center justify-center gap-2 text-red-200"
                    >
                        <Trash2 size={14} /> Clear
                    </button>
                </div>
            </div>

            {/* Rolls Column */}
            <div className="flex flex-col gap-2">
                <h3 className="text-sm font-bold text-orange-400 mb-1 border-b border-gray-600 pb-1">Rolls</h3>
                <div className="grid grid-cols-1 gap-2">
                    {rolls.map((combo, i) => (
                        <button
                            key={`r-${i}`}
                            onClick={() => handleOptionClick(combo)}
                            className="px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded text-xs font-mono"
                        >
                            {combo.join('')}
                        </button>
                    ))}
                </div>
            </div>

            {/* Flams Column */}
            <div className="flex flex-col gap-2">
                <h3 className="text-sm font-bold text-orange-400 mb-1 border-b border-gray-600 pb-1">Flams</h3>
                <div className="grid grid-cols-2 gap-2">
                    {flams.map((combo, i) => (
                        <button
                            key={`f-${i}`}
                            onClick={() => handleOptionClick(combo)}
                            className="px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded text-xs font-mono"
                        >
                            {combo.join('')}
                        </button>
                    ))}
                </div>
            </div>

            {/* Triplets Builder Column */}
            <div className="flex flex-col gap-2 w-32">
                <h3 className="text-sm font-bold text-orange-400 mb-1 border-b border-gray-600 pb-1">Triplets</h3>

                {!tripletSpeed ? (
                    // Mode Selection
                    <div className="flex flex-col gap-2">
                        <button
                            onClick={() => setTripletSpeed('3:2')}
                            className="py-2 bg-gray-700 hover:bg-gray-600 rounded text-xs font-bold text-blue-200 border border-gray-600"
                        >
                            Fast (2格)
                        </button>
                        <button
                            onClick={() => setTripletSpeed('3:4')}
                            className="py-2 bg-gray-700 hover:bg-gray-600 rounded text-xs font-bold text-blue-200 border border-gray-600"
                        >
                            Slow (4格)
                        </button>
                    </div>
                ) : (
                    // Builder UI
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] text-gray-400">
                                {tripletSpeed === '3:2' ? 'Fast (2格)' : 'Slow (4格)'}
                            </span>
                        </div>

                        {/* Builder Display */}
                        <div className="flex justify-between mb-1 bg-gray-900 p-2 rounded border border-gray-700">
                            {tripletNotes.map((note, i) => (
                                <button
                                    key={i}
                                    onClick={() => setActiveSlot(i)}
                                    className={`w-8 h-8 flex items-center justify-center rounded font-mono font-bold text-sm border ${activeSlot === i ? 'border-blue-500 bg-blue-900/30 text-blue-200' : 'border-gray-600 text-gray-400'
                                        }`}
                                >
                                    {note}
                                </button>
                            ))}
                        </div>

                        {/* Input Buttons */}
                        <div className="grid grid-cols-3 gap-1 mb-1">
                            {['B', 'T', 'S'].map(sym => (
                                <button
                                    key={sym}
                                    onClick={() => handleBuilderInput(sym)}
                                    className="py-2 bg-gray-700 hover:bg-gray-600 rounded font-bold text-xs"
                                >
                                    {sym}
                                </button>
                            ))}
                        </div>

                        {/* Apply Button */}
                        <button
                            onClick={handleApplyTriplet}
                            className="w-full py-1 bg-green-700 hover:bg-green-600 rounded text-xs font-bold text-white"
                        >
                            Apply
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
