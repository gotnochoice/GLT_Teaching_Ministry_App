"use client";
import { useRef } from "react";
import { Button, type ButtonProps } from "./button";

/**
 * A submit button that asks first. Put it inside the <form> it should submit: the dialog lives in the form,
 * so "Confirm" submits it with all its fields. Use for anything hard to undo (graduate, reject, retake...).
 */
export function ConfirmButton({
  children, title, message, confirmLabel, danger = false, variant, size, className,
}: {
  children: React.ReactNode;
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button type="button" variant={variant} size={size} className={className} onClick={() => dialog.current?.showModal()}>
        {children}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="confirm-title"
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40"
        onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}
      >
        <div className="p-5">
          <h2 id="confirm-title" className="text-lg font-semibold">{title}</h2>
          <div className="mt-2 text-sm text-muted">{message}</div>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => dialog.current?.close()}>Cancel</Button>
            <Button type="submit" variant={danger ? "destructive" : "default"} onClick={() => dialog.current?.close()}>{confirmLabel}</Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
