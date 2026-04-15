// src/components/ui/Modal.tsx
'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  //size = 'md'
}) => {
  const previousOverflowRef = useRef<string | null>(null);
  const openedAtRef = useRef<number>(0);

  // Handle ESC key
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      openedAtRef.current = Date.now();
      document.addEventListener('keydown', handleEsc);

      // Prevent body scroll (restore previous value on close)
      if (previousOverflowRef.current === null) {
        previousOverflowRef.current = document.body.style.overflow;
      }
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEsc);

      if (previousOverflowRef.current !== null) {
        document.body.style.overflow = previousOverflowRef.current;
        previousOverflowRef.current = null;
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  const handleBackdropMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only close when the actual backdrop is clicked (not the dialog content)
    if (e.target !== e.currentTarget) return;

    // Ignore the mouse event that triggered the open (prevents open->immediate-close)
    if (Date.now() - openedAtRef.current < 200) return;

    onClose();
  };

  /*const sizeClasses = {
    sm: 'max-w-md',
    md: 'max-w-lg', 
    lg: 'max-w-2xl',
    xl: 'max-w-4xl'
  };*/

  return createPortal(
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50"
      onMouseDown={handleBackdropMouseDown}
      aria-hidden={false}
    >
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="relative bg-white rounded-lg shadow-xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
            <button
              type="button"
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-md hover:bg-gray-100"
              aria-label="Close modal"
            >
              <X size={20} />
            </button>
          </div>
          <div className="p-6">{children}</div>
        </div>
      </div>
    </div>,
    document.body,
  );
};