import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { X } from "lucide-react"

const toastVariants = cva(
  "pointer-events-auto relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-lg border p-4 shadow-elevated transition-all duration-200",
  {
    variants: {
      variant: {
        default: "bg-canvas border-border text-ink",
        success: "bg-canvas border-success/30 text-ink",
        error: "bg-canvas border-error/30 text-ink",
        warning: "bg-canvas border-warning/30 text-ink",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

interface ToastProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof toastVariants> {
  onClose?: () => void
}

const Toast = React.forwardRef<HTMLDivElement, ToastProps>(
  ({ className, variant, onClose, children, ...props }, ref) => (
    <div ref={ref} className={cn(toastVariants({ variant }), className)} {...props}>
      <div className="flex-1">{children}</div>
      {onClose && (
        <button onClick={onClose} className="shrink-0 rounded-md p-1 hover:bg-surface-2 transition-colors">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
)
Toast.displayName = "Toast"

interface ToastContextType {
  toasts: Array<{ id: string; message: string; variant?: 'default' | 'success' | 'error' | 'warning' }>;
  addToast: (message: string, variant?: 'default' | 'success' | 'error' | 'warning') => void;
  removeToast: (id: string) => void;
}

const ToastContext = React.createContext<ToastContextType | null>(null);

export function useToast() {
  const context = React.useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastContextType['toasts']>([]);

  const addToast = React.useCallback((message: string, variant: 'default' | 'success' | 'error' | 'warning' = 'default') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const removeToast = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm">
        {toasts.map((toast) => (
          <Toast key={toast.id} variant={toast.variant} onClose={() => removeToast(toast.id)}>
            <p className="text-sm font-medium">{toast.message}</p>
          </Toast>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export { Toast, toastVariants }
