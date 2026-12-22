import { KeyRound, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";

/**
 * Changing the password from inside the account.
 *
 * The current password is asked for and checked by signing in with it before anything changes.
 * Supabase would let a live session set a new password without it, but then anyone who found an
 * unlocked computer could lock the owner out of their own account.
 */

const MIN_LENGTH = 8;

export function PasswordCard({ email }: { email: string }) {
  const { t } = useI18n();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<TranslationKey | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setProblem(null);

    if (next.length < MIN_LENGTH) return setProblem("settings.passwordTooShort");
    if (next !== confirm) return setProblem("settings.passwordMismatch");
    if (next === current) return setProblem("settings.passwordSame");

    setBusy(true);
    try {
      const { error: wrong } = await supabase.auth.signInWithPassword({
        email,
        password: current,
      });
      if (wrong) {
        setProblem("settings.passwordWrong");
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) {
        setProblem("settings.passwordFailed");
        return;
      }
      setCurrent("");
      setNext("");
      setConfirm("");
      toast.success(t("settings.passwordChanged"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="mt-5 rounded-3xl border border-border bg-card p-6 sm:p-8"
      aria-labelledby="password-settings-title"
    >
      <span className="mb-5 inline-flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
        <KeyRound className="size-6" aria-hidden="true" />
      </span>
      <h2
        id="password-settings-title"
        className="text-xl font-extrabold tracking-tight text-card-foreground"
      >
        {t("settings.passwordTitle")}
      </h2>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
        {t("settings.passwordDescription")}
      </p>

      <form className="mt-6 grid max-w-md gap-4" onSubmit={(event) => void submit(event)}>
        <div className="grid gap-1.5">
          <Label htmlFor="current-password">{t("settings.passwordCurrent")}</Label>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            required
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="new-password">{t("settings.passwordNew")}</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_LENGTH}
            value={next}
            onChange={(event) => setNext(event.target.value)}
            required
          />
          <p className="text-xs text-muted-foreground">{t("settings.passwordHint")}</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="confirm-password">{t("settings.passwordConfirm")}</Label>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            required
          />
        </div>

        {problem && (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {t(problem)}
          </p>
        )}

        <Button type="submit" className="justify-self-start" disabled={busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          {t("settings.passwordSave")}
        </Button>
      </form>
    </section>
  );
}
