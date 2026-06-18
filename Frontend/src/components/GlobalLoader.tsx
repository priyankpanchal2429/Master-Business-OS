import React from 'react';

export const GlobalLoader: React.FC = () => {
    return (
        <div className="fixed inset-0 bg-white dark:bg-dark-card/80 z-50 flex items-center justify-center backdrop-blur-sm">
            <div className="flex flex-col items-center">
                <div className="w-12 h-12 border-4 border-gray-200 border-t-black rounded-full animate-spin"></div>
                <p className="mt-4 text-sm font-medium text-gray-500">Loading System...</p>
            </div>
        </div>
    );
};
