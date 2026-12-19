"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  ReactNode,
} from "react";
import Toast from "./toast";

type ToastAction = { label: string; onClick: () => void };

interface ToastContextType {
  showToast: (
    message: string,
    duration?: number,
    type?: "success" | "error",
    action?: ToastAction
  ) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

const MAX_TOASTS = 4;

interface ToastItem {
  id: number;
  message: string;
  duration: number;
  type: "success" | "error";
  action?: ToastAction;
}

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const showToast = useCallback(
    (
      message: string,
      duration = 3000,
      type: "success" | "error" = "success",
      action?: ToastAction
    ) => {
      nextId.current += 1;
      const toast = { id: nextId.current, message, duration, type, action };
      setToasts((current) => {
        // A repeat takes the earlier one's place and starts its timer again.
        // Ones with a button stay, since each Undo acts on something different.
        const others = current.filter(
          (other) =>
            action ||
            other.action ||
            other.message !== message ||
            other.type !== type
        );
        return [...others, toast].slice(-MAX_TOASTS);
      });
    },
    []
  );

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-24 right-4 left-4 sm:left-auto z-[70] flex flex-col items-end gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            message={toast.message}
            duration={toast.duration}
            type={toast.type}
            action={toast.action}
            onClose={() => dismiss(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (context === undefined) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
};
