import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useI18n } from "@/lib/i18n";

type ConfirmOptions = {
  message: ReactNode;
  title?: ReactNode;
};

type TextPromptOptions = {
  message: ReactNode;
  expectedText: string;
  placeholder?: string;
  title?: ReactNode;
};

type PendingRequest =
  | ({ kind: "confirm" } & ConfirmOptions)
  | ({ kind: "prompt" } & TextPromptOptions);
type ConfirmFunction = (options: ConfirmOptions) => Promise<boolean>;
type TextPromptFunction = (options: TextPromptOptions) => Promise<string | null>;
type DialogService = { confirm: ConfirmFunction; promptText: TextPromptFunction };

const ConfirmDialogContext = createContext<DialogService | null>(null);

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [pending, setPending] = useState<PendingRequest | null>(null);
  const [promptValue, setPromptValue] = useState("");
  const resolveRef = useRef<((value: boolean | string | null) => void) | null>(null);

  const confirm = useCallback<ConfirmFunction>((options) => new Promise((resolve) => {
    resolveRef.current?.(null);
    resolveRef.current = (value) => resolve(value === true);
    setPending({ kind: "confirm", ...options });
  }), []);

  const promptText = useCallback<TextPromptFunction>((options) => new Promise((resolve) => {
    resolveRef.current?.(null);
    resolveRef.current = (value) => resolve(typeof value === "string" ? value : null);
    setPromptValue("");
    setPending({ kind: "prompt", ...options });
  }), []);

  const finish = useCallback((value: boolean | string | null) => {
    const resolve = resolveRef.current;
    resolveRef.current = null;
    setPending(null);
    resolve?.(value);
  }, []);

  return (
    <ConfirmDialogContext.Provider value={{ confirm, promptText }}>
      {children}
      <AlertDialog
        open={pending?.kind === "confirm"}
        onOpenChange={(open) => {
          if (!open) finish(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending?.kind === "confirm" ? pending.title ?? t.confirm : t.confirm}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.kind === "confirm" ? pending.message : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => finish(true)}>{t.confirm}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog
        open={pending?.kind === "prompt"}
        onOpenChange={(open) => {
          if (!open) finish(null);
        }}
      >
        <DialogContent className="w-[calc(100vw-32px)] max-w-[420px] rounded-[21px] border-slate-100 bg-white text-slate-900 shadow-[0_22px_58px_rgba(0,0,0,0.28)]">
          <DialogHeader className="text-center sm:text-center">
            <DialogTitle className="text-slate-900">
              {pending?.kind === "prompt" ? pending.title ?? t.confirm : t.confirm}
            </DialogTitle>
            <DialogDescription className="text-slate-700">
              {pending?.kind === "prompt" ? pending.message : null}
            </DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={promptValue}
            onChange={(event) => setPromptValue(event.target.value)}
            placeholder={pending?.kind === "prompt" ? pending.placeholder ?? pending.expectedText : ""}
            aria-label={pending?.kind === "prompt" ? pending.placeholder ?? pending.expectedText : t.confirm}
            className="border-slate-300 bg-white text-slate-900 placeholder:text-slate-500 focus-visible:ring-[#a8ce3a]"
          />
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-center">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-full border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              onClick={() => finish(null)}
            >
              {t.cancel}
            </Button>
            <Button
              type="button"
              className="min-h-11 rounded-full bg-[#a8ce3a] text-[#1d2812] hover:bg-[#96bf31]"
              disabled={pending?.kind !== "prompt" || promptValue !== pending.expectedText}
              onClick={() => finish(promptValue)}
            >
              {t.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConfirmDialogContext.Provider>
  );
}

export function useConfirmDialog() {
  const service = useContext(ConfirmDialogContext);
  if (!service) throw new Error("useConfirmDialog must be used inside ConfirmDialogProvider");
  return service.confirm;
}

export function useTextPromptDialog() {
  const service = useContext(ConfirmDialogContext);
  if (!service) throw new Error("useTextPromptDialog must be used inside ConfirmDialogProvider");
  return service.promptText;
}
