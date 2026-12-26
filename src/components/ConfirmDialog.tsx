import { useEffect, useRef } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  itemLabel?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  itemLabel,
  confirmLabel = 'Confirmar exclusão',
  cancelLabel = 'Cancelar',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap({
    isOpen,
    containerRef: dialogRef,
    onClose: loading ? undefined : onCancel,
  });

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-titulo"
      aria-describedby="confirm-dialog-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2742]/70 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] text-[var(--es-danger-text)]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <h2
              id="confirm-dialog-titulo"
              className="text-base sm:text-lg font-extrabold text-[var(--es-blue-dark)]"
            >
              {title}
            </h2>
            <p
              id="confirm-dialog-desc"
              className="text-xs sm:text-sm text-[var(--es-muted)] leading-relaxed"
            >
              {description}
            </p>
          </div>
        </div>

        {itemLabel && (
          <p className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3 py-2 text-xs font-bold text-[var(--es-text)] break-words">
            {itemLabel}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--es-border)]">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-4 py-2 text-xs font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B83A3A] px-4 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loading ? 'Excluindo...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
