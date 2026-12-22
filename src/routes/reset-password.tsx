import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, useLocalizedDocumentTitle } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "SmartMind | Nova palavra-passe" },
      { name: "description", content: "Defina uma nova palavra-passe para a sua conta SmartMind." },
      { property: "og:title", content: "SmartMind | Nova palavra-passe" },
      {
        property: "og:description",
        content: "Defina uma nova palavra-passe para a sua conta SmartMind.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

const MIN_PASSWORD_LENGTH = 8;

function ResetPasswordPage() {
  const { t } = useI18n();
  useLocalizedDocumentTitle("meta.resetTitle");
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TranslationKey | null>(null);

  // The email link carries type=recovery in the URL hash; the session it opens is what allows
  // setting a new password. An expired link arrives with an error in the hash instead.
  useEffect(() => {
    let active = true;
    const hash = window.location.hash;
    const linkFailed = hash.includes("error=");
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setState(!linkFailed && data.session ? "ready" : "invalid");
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError("auth.errorPasswordShort");
      return;
    }
    if (password !== confirmation) {
      setError("reset.mismatch");
      return;
    }
    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(
          updateError.code === "weak_password" ? "auth.errorWeakPassword" : "auth.errorGeneric",
        );
        return;
      }
      toast.success(t("reset.success"));
      await navigate({ to: "/painel", replace: true });
    } catch (caught) {
      console.error(caught);
      setError("auth.errorGeneric");
    } finally {
      setBusy(false);
    }
  };

  if (state === "checking") {
    return (
      <AuthShell>
        <p role="status" className="text-center text-sm font-semibold text-muted-foreground">
          {t("reset.checking")}
        </p>
      </AuthShell>
    );
  }

  if (state === "invalid") {
    return (
      <AuthShell>
        <div className="text-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-card-foreground">
            {t("reset.invalidTitle")}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{t("reset.invalidText")}</p>
          <Button asChild className="mt-7 w-full">
            <Link to="/auth">{t("reset.requestNew")}</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-card-foreground">
        {t("reset.title")}
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("reset.description")}</p>
      <form className="mt-7 space-y-5" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="space-y-2">
          <Label htmlFor="reset-password">{t("reset.newPassword")}</Label>
          <Input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby="reset-password-hint"
          />
          <p id="reset-password-hint" className="text-xs text-muted-foreground">
            {t("auth.passwordHint")}
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reset-confirmation">{t("reset.confirmPassword")}</Label>
          <Input
            id="reset-confirmation"
            type="password"
            autoComplete="new-password"
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-primary-soft px-4 py-3 text-sm font-semibold text-primary-soft-foreground"
          >
            {t(error)}
          </p>
        )}
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={busy || !password || !confirmation}
        >
          {busy ? t("auth.working") : t("reset.submit")}
        </Button>
      </form>
    </AuthShell>
  );
}
