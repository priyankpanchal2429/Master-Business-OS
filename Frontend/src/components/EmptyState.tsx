import React from 'react';

interface EmptyStateProps {
    title: string;
    description?: string;
    action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, action }) => {
    return (
        <div className="flex flex-col items-center justify-center p-12 bg-gray-50 border border-dashed rounded-md">
            <h3 className="text-lg font-medium text-gray-900 mb-1">{title}</h3>
            {description && <p className="text-sm text-gray-500 mb-4 text-center max-w-sm">{description}</p>}
            {action}
        </div>
    );
};
