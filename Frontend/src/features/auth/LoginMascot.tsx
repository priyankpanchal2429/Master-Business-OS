import React, { useState, useEffect, useRef } from 'react';

interface LoginMascotProps {
    isPasswordFocused: boolean;
    hasError: boolean;
}

export const LoginMascot: React.FC<LoginMascotProps> = ({
    isPasswordFocused,
    hasError
}) => {
    const [eyePosition, setEyePosition] = useState({ x: 0, y: 0 });
    const [isShaking, setIsShaking] = useState(false);
    const mascotRef = useRef<SVGSVGElement>(null);

    // Shake animation on error
    useEffect(() => {
        if (hasError) {
            // Use setTimeout to avoid synchronous state update during render phase
            const startTimer = setTimeout(() => setIsShaking(true), 0);
            const endTimer = setTimeout(() => setIsShaking(false), 600);
            return () => {
                clearTimeout(startTimer);
                clearTimeout(endTimer);
            };
        }
    }, [hasError]);

    // Mouse tracking for eyes
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!mascotRef.current || isPasswordFocused) return;

            const rect = mascotRef.current.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;

            // Calculate direction from center to mouse
            const deltaX = e.clientX - centerX;
            const deltaY = e.clientY - centerY;

            // Normalize and limit movement (max 8px)
            const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
            const maxMove = 8;
            const normalizedX = distance > 0 ? (deltaX / distance) * Math.min(distance / 50, 1) * maxMove : 0;
            const normalizedY = distance > 0 ? (deltaY / distance) * Math.min(distance / 50, 1) * maxMove : 0;

            setEyePosition({ x: normalizedX, y: normalizedY });
        };

        window.addEventListener('mousemove', handleMouseMove);
        return () => window.removeEventListener('mousemove', handleMouseMove);
    }, [isPasswordFocused]);

    return (
        <div className={`relative ${isShaking ? 'animate-shake' : ''}`}>
            {/* Mascot SVG - A friendly robot/character */}
            <svg
                ref={mascotRef}
                viewBox="0 0 200 200"
                className="w-64 h-64 mx-auto drop-shadow-2xl"
                style={{ filter: 'drop-shadow(0 25px 50px rgba(0,0,0,0.3))' }}
            >
                {/* Background glow */}
                <defs>
                    <radialGradient id="bodyGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="bodyGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#f0f9ff" />
                        <stop offset="100%" stopColor="#e0f2fe" />
                    </linearGradient>
                    <linearGradient id="faceGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#fef3c7" />
                        <stop offset="100%" stopColor="#fde68a" />
                    </linearGradient>
                </defs>

                {/* Glow effect */}
                <circle cx="100" cy="100" r="90" fill="url(#bodyGlow)" />

                {/* Body */}
                <ellipse cx="100" cy="130" rx="50" ry="45" fill="url(#bodyGradient)" stroke="#bfdbfe" strokeWidth="2" />

                {/* Face/Head */}
                <circle cx="100" cy="80" r="55" fill="url(#faceGradient)" stroke="#fcd34d" strokeWidth="2" />

                {/* Ears */}
                <circle cx="45" cy="70" r="12" fill="#fde68a" stroke="#fcd34d" strokeWidth="2" />
                <circle cx="155" cy="70" r="12" fill="#fde68a" stroke="#fcd34d" strokeWidth="2" />

                {/* Eyes - White part */}
                <ellipse cx="75" cy="75" rx="18" ry="20" fill="white" stroke="#e5e7eb" strokeWidth="1" />
                <ellipse cx="125" cy="75" rx="18" ry="20" fill="white" stroke="#e5e7eb" strokeWidth="1" />

                {/* Eyes - Pupils (these move!) */}
                {!isPasswordFocused ? (
                    <>
                        <circle
                            cx={75 + eyePosition.x}
                            cy={75 + eyePosition.y}
                            r="8"
                            fill="#1e3a5f"
                        />
                        <circle
                            cx={75 + eyePosition.x + 2}
                            cy={75 + eyePosition.y - 2}
                            r="3"
                            fill="white"
                            opacity="0.8"
                        />
                        <circle
                            cx={125 + eyePosition.x}
                            cy={75 + eyePosition.y}
                            r="8"
                            fill="#1e3a5f"
                        />
                        <circle
                            cx={125 + eyePosition.x + 2}
                            cy={75 + eyePosition.y - 2}
                            r="3"
                            fill="white"
                            opacity="0.8"
                        />
                    </>
                ) : (
                    /* Covering eyes with hands when password focused */
                    <>
                        {/* Closed eyes (lines) */}
                        <path d="M60 75 Q75 85 90 75" stroke="#1e3a5f" strokeWidth="3" fill="none" strokeLinecap="round" />
                        <path d="M110 75 Q125 85 140 75" stroke="#1e3a5f" strokeWidth="3" fill="none" strokeLinecap="round" />
                        {/* Hands covering */}
                        <ellipse cx="75" cy="75" rx="22" ry="18" fill="#fde68a" stroke="#fcd34d" strokeWidth="2" opacity="0.9" />
                        <ellipse cx="125" cy="75" rx="22" ry="18" fill="#fde68a" stroke="#fcd34d" strokeWidth="2" opacity="0.9" />
                        {/* Finger lines */}
                        <path d="M60 70 L90 70" stroke="#fcd34d" strokeWidth="1" />
                        <path d="M60 75 L90 75" stroke="#fcd34d" strokeWidth="1" />
                        <path d="M60 80 L90 80" stroke="#fcd34d" strokeWidth="1" />
                        <path d="M110 70 L140 70" stroke="#fcd34d" strokeWidth="1" />
                        <path d="M110 75 L140 75" stroke="#fcd34d" strokeWidth="1" />
                        <path d="M110 80 L140 80" stroke="#fcd34d" strokeWidth="1" />
                    </>
                )}

                {/* Eyebrows */}
                {hasError ? (
                    /* Worried eyebrows when error */
                    <>
                        <path d="M55 55 L85 60" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" />
                        <path d="M145 55 L115 60" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" />
                    </>
                ) : (
                    /* Normal happy eyebrows */
                    <>
                        <path d="M55 58 L85 55" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" />
                        <path d="M145 58 L115 55" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" />
                    </>
                )}

                {/* Nose */}
                <ellipse cx="100" cy="95" rx="5" ry="3" fill="#fbbf24" />

                {/* Mouth */}
                {hasError ? (
                    /* Sad/surprised mouth when error */
                    <ellipse cx="100" cy="115" rx="12" ry="10" fill="#f87171" stroke="#ef4444" strokeWidth="1" />
                ) : isPasswordFocused ? (
                    /* Focused/zipped mouth */
                    <path d="M85 112 L115 112" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" />
                ) : (
                    /* Happy smile */
                    <path d="M80 108 Q100 130 120 108" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" />
                )}

                {/* Blush */}
                <ellipse cx="55" cy="95" rx="10" ry="6" fill="#fca5a5" opacity="0.5" />
                <ellipse cx="145" cy="95" rx="10" ry="6" fill="#fca5a5" opacity="0.5" />

                {/* Arms */}
                <ellipse cx="50" cy="140" rx="12" ry="8" fill="#fde68a" stroke="#fcd34d" strokeWidth="2" />
                <ellipse cx="150" cy="140" rx="12" ry="8" fill="#fde68a" stroke="#fcd34d" strokeWidth="2" />
            </svg>

            {/* Status text */}
            <div className="mt-8 text-center text-white">
                <h2 className="text-2xl font-bold mb-3">
                    {hasError ? '😵 Oops!' : isPasswordFocused ? '🙈 I won\'t peek!' : '👋 Welcome!'}
                </h2>
                <p className="text-blue-100 text-base opacity-90">
                    {hasError
                        ? 'That doesn\'t seem right. Try again?'
                        : isPasswordFocused
                            ? 'Your secret is safe with me'
                            : 'I\'m watching you... type your credentials!'}
                </p>
            </div>
        </div>
    );
};

export default LoginMascot;
