// Presentation Component - Modal
// Reusable modal component

import React, { useEffect, useId } from 'react';
import { X } from 'lucide-react';
import { createPortal } from 'react-dom';

let scrollLocks = 0;
let previousOverflow = '';

interface ModalProps {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  closeOnOverlayClick?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  title,
  children,
  onClose,
  size = 'md',
  closeOnOverlayClick = true
}) => {
  const titleId = useId();
  const sizeClasses = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl'
  };

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  // Prevent body scroll
  useEffect(() => {
    if (scrollLocks === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    scrollLocks += 1;
    return () => {
      scrollLocks -= 1;
      if (scrollLocks === 0) document.body.style.overflow = previousOverflow;
    };
  }, []);

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget && closeOnOverlayClick) {
      onClose();
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 dialog-shade"
      onClick={handleOverlayClick}
    >
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className={`screen-dialog ${sizeClasses[size]}`}>
        {/* Header */}
        <div className="screen-dialog-header">
          <h2 id={titleId} className="text-xl font-bold">
            {title}
          </h2>
          <button
            onClick={onClose}
            type="button" aria-label="Fechar"
            className="dialog-close"
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="screen-dialog-content">
          {children}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
