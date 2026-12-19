"use client";

import { useEffect, useRef, useState } from "react";
import { FaTimes, FaCheckCircle, FaExclamationCircle } from "react-icons/fa";

interface ToastProps {
  message: string;
  duration?: number;
  type?: "success" | "error";
  onClose: () => void;
  /** A button inside the toast, such as Undo. */
  action?: { label: string; onClick: () => void };
}

export const Toast = ({ message, duration = 3000, type = "success", onClose, action }: ToastProps) => {
  // A toast with a button waits while you're on it.
  const [held, setHeld] = useState(false);
  // Keep the timer running when other toasts arrive and re-render this one.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => onCloseRef.current(), duration);
    return () => clearTimeout(timer);
  }, [duration, held]);

  const isError = type === "error";
  const borderColor = isError ? "border-red-500/60" : "border-link/60";
  // The toast is always dark, so the icon keeps the light olive.
  const iconColor = isError ? "text-red-500" : "text-[#b0c95a]";
  const Icon = isError ? FaExclamationCircle : FaCheckCircle;

  return (
    <div
      role={isError ? "alert" : "status"}
      onPointerEnter={() => action && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => action && setHeld(true)}
      onBlur={() => setHeld(false)}
      className={`animate-toast pointer-events-auto flex items-center bg-[#2e3137] text-white px-4 py-3 rounded-lg shadow-lg border ${borderColor} max-w-md`}
    >
      <Icon className={`${iconColor} mr-3 flex-shrink-0`} />
      <p className="flex-1">{message}</p>
      {action && (
        <button
          type="button"
          onClick={() => {
            onCloseRef.current();
            action.onClick();
          }}
          className="ml-3 rounded-md border border-white/30 px-3 py-1 text-sm font-semibold hover:bg-white/10"
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        onClick={() => onCloseRef.current()}
        className="ml-3 text-gray-400 hover:text-white"
        aria-label="Dismiss"
      >
        <FaTimes />
      </button>
    </div>
  );
};

export default Toast;
