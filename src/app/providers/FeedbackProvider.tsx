import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useT } from "./LanguageProvider";
import { Modal } from "@/components/ui/Modal";

type ToastKind = "success" | "error" | "info";
interface Toast { id: number; kind: ToastKind; text: string }
interface ConfirmOpts { message: string; danger?: boolean; confirmLabel?: string }
interface Ctx {
  toast: (kind: ToastKind, text: string) => void;
  confirm: (opts: ConfirmOpts) => Promise<boolean>;
}
const FeedbackContext = createContext<Ctx | null>(null);

const ICONS = { success: CheckCircle2, error: AlertTriangle, info: Info };
const COLORS = { success: "text-success", error: "text-danger", info: "text-accent" };

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { t } = useT();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const seq = useRef(0);

  const toast = useCallback((kind: ToastKind, text: string) => {
    const id = ++seq.current;
    setToasts((l) => [...l, { id, kind, text }]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3500);
  }, []);

  const confirm = useCallback((opts: ConfirmOpts) => new Promise<boolean>((resolve) => setDialog({ ...opts, resolve })), []);
  const close = (v: boolean) => { dialog?.resolve(v); setDialog(null); };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-toast flex w-[min(92vw,360px)] flex-col gap-2" aria-live="polite">
        {toasts.map((x) => {
          const Icon = ICONS[x.kind];
          return (
            <div key={x.id} role="status" className="pointer-events-auto flex items-start gap-2 rounded-md border border-line bg-card p-3 shadow-pop">
              <Icon size={18} className={`mt-0.5 shrink-0 ${COLORS[x.kind]}`} />
              <div className="flex-1 text-fg">{x.text}</div>
              <button className="icon-btn !h-6 !w-6" onClick={() => setToasts((l) => l.filter((y) => y.id !== x.id))} aria-label={t("common.close")}><X size={14} /></button>
            </div>
          );
        })}
      </div>
      {dialog && (
        <Modal title={t("common.confirm")} onClose={() => close(false)} size="sm"
          footer={<>
            <button className="btn btn-secondary" onClick={() => close(false)}>{t("common.cancel")}</button>
            <button className={`btn ${dialog.danger ? "btn-danger" : "btn-primary"}`} onClick={() => close(true)} autoFocus>
              {dialog.confirmLabel ?? t("common.confirm")}
            </button>
          </>}>
          <p className="text-fg">{dialog.message}</p>
        </Modal>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const c = useContext(FeedbackContext);
  if (!c) throw new Error("useFeedback phải nằm trong FeedbackProvider");
  return c;
}
