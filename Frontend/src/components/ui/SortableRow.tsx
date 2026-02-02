import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface SortableRowProps {
    id: string;
    children: React.ReactNode;
    className?: string;
    disabled?: boolean;
}

export const SortableRow: React.FC<SortableRowProps> = ({ id, children, className, disabled }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({ id, disabled });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        position: 'relative' as const,
        zIndex: isDragging ? 50 : 'auto',
    };

    return (
        <tr ref={setNodeRef} style={style} className={className} {...attributes} {...listeners}>
            {children}
        </tr>
    );
};
