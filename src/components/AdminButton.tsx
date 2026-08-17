import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

const MIN_BUSY_MS = 360;

export type AdminButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Keep the lock + spinner on while a parent async action is running. */
  busy?: boolean;
};

/**
 * Studio control that ignores extra clicks and shows a brief spinner
 * so the first press is obviously registered.
 */
export const AdminButton = React.forwardRef<HTMLButtonElement, AdminButtonProps>(
  function AdminButton(
    {
      busy: busyProp = false,
      disabled,
      onClick,
      className = '',
      children,
      type = 'button',
      ...rest
    },
    ref
  ) {
    const lockRef = useRef(false);
    const aliveRef = useRef(true);
    const [busy, setBusy] = useState(false);
    const pending = busyProp || busy;
    const locked = Boolean(disabled || pending);

    useEffect(() => {
      aliveRef.current = true;
      return () => {
        aliveRef.current = false;
      };
    }, []);

    const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
      if (lockRef.current || disabled || busyProp) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      lockRef.current = true;
      // Defer the visual lock so a submit button can still fire the form.
      queueMicrotask(() => {
        if (aliveRef.current) setBusy(true);
      });
      const started = Date.now();
      try {
        await onClick?.(event);
      } finally {
        const wait = Math.max(0, MIN_BUSY_MS - (Date.now() - started));
        if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
        lockRef.current = false;
        if (aliveRef.current) setBusy(false);
      }
    };

    return (
      <button
        ref={ref}
        type={type}
        {...rest}
        disabled={locked}
        aria-busy={pending}
        onClick={handleClick}
        className={`relative isolate transition-transform duration-150 disabled:pointer-events-none ${
          pending ? 'scale-[0.97]' : ''
        } ${className}`}
      >
        {children}
        {pending && (
          <span className="absolute inset-0 z-10 grid place-items-center rounded-[inherit] bg-black/25 backdrop-blur-[1px] animate-in fade-in duration-150">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm animate-in zoom-in-50 duration-200">
              <Loader2 className="w-3 h-3 animate-spin text-red-600" />
            </span>
          </span>
        )}
      </button>
    );
  }
);
