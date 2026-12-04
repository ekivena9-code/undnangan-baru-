import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

// Modal bisa bertumpuk (mis. media picker di atas form kategori).
const closeStack: (() => void)[] = [];
let bodyLocks = 0;

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  wide,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const close = () => onCloseRef.current();
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusFrame = window.requestAnimationFrame(() => {
      const firstField = panelRef.current?.querySelector<HTMLElement>(
        '.adm-modal__body input:not([type="hidden"]):not(:disabled), .adm-modal__body select:not(:disabled), .adm-modal__body textarea:not(:disabled)',
      );
      const firstControl = panelRef.current?.querySelector<HTMLElement>(
        'button:not(:disabled), a[href], input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );
      (firstField || firstControl || panelRef.current)?.focus({ preventScroll: true });
    });

    closeStack.push(close);
    bodyLocks += 1;
    document.body.style.overflow = 'hidden';

    const onKey = (event: KeyboardEvent) => {
      if (closeStack[closeStack.length - 1] !== close) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ) || [],
      ).filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (!first || !last) {
        event.preventDefault();
        panelRef.current?.focus();
      } else if (event.shiftKey && (document.activeElement === first || !panelRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !panelRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      const index = closeStack.lastIndexOf(close);
      if (index >= 0) closeStack.splice(index, 1);
      bodyLocks = Math.max(0, bodyLocks - 1);
      if (bodyLocks === 0) document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="adm-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="adm-modal__backdrop" onClick={onClose} />
      <div ref={panelRef} tabIndex={-1} className={`adm-modal__panel ${wide ? 'adm-modal__panel--wide' : ''}`}>
        <header className="adm-modal__head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button type="button" className="adm-icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </header>
        <div className="adm-modal__body">{children}</div>
        {footer && <footer className="adm-modal__foot">{footer}</footer>}
      </div>
    </div>
  );
}
