import React, { useRef, useState, useEffect } from 'react';

interface LoginMascotProps {
    isPasswordFocused: boolean;
    hasError: boolean;
    containerRef?: React.RefObject<HTMLDivElement | null>;
}

export const LoginMascot: React.FC<LoginMascotProps> = ({
    isPasswordFocused,
    hasError,
    containerRef
}) => {
    const mascotRef = useRef<SVGSVGElement>(null);
    const [eyePosition, setEyePosition] = useState({ x: 0, y: 0 });
    const [isBlinking, setIsBlinking] = useState(false);

    // Mouse tracking for eyes
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!mascotRef.current || isPasswordFocused) return;

            const mascotRect = mascotRef.current.getBoundingClientRect();
            const mascotCenterX = mascotRect.left + mascotRect.width / 2;
            const mascotCenterY = mascotRect.top + mascotRect.height / 2;

            // Calculate angle and distance
            const deltaX = e.clientX - mascotCenterX;
            const deltaY = e.clientY - mascotCenterY;

            // Limit eye movement
            const maxMove = 6;
            const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
            const normalizedX = distance > 0 ? (deltaX / distance) * Math.min(maxMove, distance / 30) : 0;
            const normalizedY = distance > 0 ? (deltaY / distance) * Math.min(maxMove, distance / 30) : 0;

            setEyePosition({ x: normalizedX, y: normalizedY });
        };

        const container = containerRef?.current || document;
        container.addEventListener('mousemove', handleMouseMove as EventListener);
        return () => container.removeEventListener('mousemove', handleMouseMove as EventListener);
    }, [isPasswordFocused, containerRef]);

    // Random blinking
    useEffect(() => {
        const blinkInterval = setInterval(() => {
            if (Math.random() > 0.7 && !isPasswordFocused && !hasError) {
                setIsBlinking(true);
                setTimeout(() => setIsBlinking(false), 150);
            }
        }, 2000);
        return () => clearInterval(blinkInterval);
    }, [isPasswordFocused, hasError]);

    // Get expression based on state
    const getExpression = () => {
        if (hasError) return 'error';
        if (isPasswordFocused) return 'hidden';
        return 'normal';
    };

    const expression = getExpression();

    return (
        <div className="flex justify-center mb-6">
            <svg
                ref={mascotRef}
                width="120"
                height="120"
                viewBox="0 0 120 120"
                className="transition-transform duration-300"
                style={{ transform: hasError ? 'rotate(-5deg)' : 'rotate(0deg)' }}
            >
                {/* Face background */}
                <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="#4F46E5"
                    className="transition-all duration-300"
                />

                {/* Blush circles */}
                <circle cx="25" cy="70" r="8" fill="#FF6B9D" opacity="0.4" />
                <circle cx="95" cy="70" r="8" fill="#FF6B9D" opacity="0.4" />

                {/* Eye whites */}
                <ellipse
                    cx="40"
                    cy="55"
                    rx="14"
                    ry={isBlinking ? 2 : 16}
                    fill="white"
                    className="transition-all duration-100"
                />
                <ellipse
                    cx="80"
                    cy="55"
                    rx="14"
                    ry={isBlinking ? 2 : 16}
                    fill="white"
                    className="transition-all duration-100"
                />

                {/* Pupils - hidden when covering eyes */}
                {expression !== 'hidden' && !isBlinking && (
                    <>
                        <circle
                            cx={40 + eyePosition.x}
                            cy={55 + eyePosition.y}
                            r="7"
                            fill="#1E1B4B"
                            className="transition-all duration-75"
                        />
                        <circle
                            cx={80 + eyePosition.x}
                            cy={55 + eyePosition.y}
                            r="7"
                            fill="#1E1B4B"
                            className="transition-all duration-75"
                        />
                        {/* Eye shine */}
                        <circle cx={37 + eyePosition.x} cy={52 + eyePosition.y} r="2" fill="white" />
                        <circle cx={77 + eyePosition.x} cy={52 + eyePosition.y} r="2" fill="white" />
                    </>
                )}

                {/* Hands covering eyes when password focused */}
                {expression === 'hidden' && (
                    <>
                        <ellipse
                            cx="40"
                            cy="55"
                            rx="18"
                            ry="12"
                            fill="#6366F1"
                            className="animate-pulse"
                        />
                        <ellipse
                            cx="80"
                            cy="55"
                            rx="18"
                            ry="12"
                            fill="#6366F1"
                            className="animate-pulse"
                        />
                        {/* Fingers */}
                        <circle cx="30" cy="52" r="4" fill="#6366F1" />
                        <circle cx="35" cy="48" r="4" fill="#6366F1" />
                        <circle cx="45" cy="48" r="4" fill="#6366F1" />
                        <circle cx="50" cy="52" r="4" fill="#6366F1" />
                        <circle cx="70" cy="52" r="4" fill="#6366F1" />
                        <circle cx="75" cy="48" r="4" fill="#6366F1" />
                        <circle cx="85" cy="48" r="4" fill="#6366F1" />
                        <circle cx="90" cy="52" r="4" fill="#6366F1" />
                    </>
                )}

                {/* Mouth */}
                {expression === 'error' ? (
                    // Sad wavy mouth
                    <path
                        d="M 40 90 Q 50 80 60 90 Q 70 80 80 90"
                        stroke="white"
                        strokeWidth="4"
                        fill="none"
                        strokeLinecap="round"
                        className="animate-pulse"
                    />
                ) : expression === 'hidden' ? (
                    // Small worried mouth
                    <ellipse cx="60" cy="88" rx="6" ry="3" fill="white" opacity="0.8" />
                ) : (
                    // Happy smile
                    <path
                        d="M 40 82 Q 60 98 80 82"
                        stroke="white"
                        strokeWidth="4"
                        fill="none"
                        strokeLinecap="round"
                    />
                )}

                {/* Error tears */}
                {expression === 'error' && (
                    <>
                        <ellipse cx="35" cy="72" rx="3" ry="5" fill="#60A5FA" opacity="0.8">
                            <animate
                                attributeName="cy"
                                values="72;82;72"
                                dur="1s"
                                repeatCount="indefinite"
                            />
                            <animate
                                attributeName="opacity"
                                values="0.8;0.3;0.8"
                                dur="1s"
                                repeatCount="indefinite"
                            />
                        </ellipse>
                        <ellipse cx="85" cy="72" rx="3" ry="5" fill="#60A5FA" opacity="0.8">
                            <animate
                                attributeName="cy"
                                values="72;82;72"
                                dur="1s"
                                repeatCount="indefinite"
                            />
                            <animate
                                attributeName="opacity"
                                values="0.8;0.3;0.8"
                                dur="1s"
                                repeatCount="indefinite"
                            />
                        </ellipse>
                    </>
                )}

                {/* Eyebrows */}
                {expression === 'error' ? (
                    // Sad eyebrows
                    <>
                        <line x1="28" y1="38" x2="48" y2="32" stroke="white" strokeWidth="3" strokeLinecap="round" />
                        <line x1="72" y1="32" x2="92" y2="38" stroke="white" strokeWidth="3" strokeLinecap="round" />
                    </>
                ) : (
                    // Normal eyebrows
                    <>
                        <line x1="28" y1="35" x2="52" y2="35" stroke="white" strokeWidth="3" strokeLinecap="round" />
                        <line x1="68" y1="35" x2="92" y2="35" stroke="white" strokeWidth="3" strokeLinecap="round" />
                    </>
                )}
            </svg>
        </div>
    );
};

export default LoginMascot;
