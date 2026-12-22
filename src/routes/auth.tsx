import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, useLocalizedDocumentTitle } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "SmartMind | Iniciar sessão" },
      {
        name: "description",
        content: "Entre na SmartMind para criar e guardar os seus mapas mentais.",
      },
      { property: "og:title", content: "SmartMind | Iniciar sessão" },
      {
        property: "og:description",
        content: "Entre na SmartMind para criar e guardar os seus mapas mentais.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";
type Notice = "confirm" | "resetSent" | null;

const MIN_PASSWORD_LENGTH = 8;

function errorKey(error: {
  code?: string | undefined;
  status?: number | undefined;
}): TranslationKey {
  if (error.code === "invalid_credentials") return "auth.errorInvalid";
  if (error.code === "email_not_confirmed") return "auth.errorNotConfirmed";
  if (error.code === "weak_password") return "auth.errorWeakPassword";
  if (error.status === 429) return "auth.errorRateLimit";
  return "auth.errorGeneric";
}

function AuthPage() {
  const { t, language } = useI18n();
  useLocalizedDocumentTitle("meta.authTitle");
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TranslationKey | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  // Someone already signed in has nothing to do here.
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) void navigate({ to: "/painel", replace: true });
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setPassword("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (mode === "signup" && password.length < MIN_PASSWORD_LENGTH) {
      setError("auth.errorPasswordShort");
      return;
    }
    setBusy(true);
    try {
      const address = email.trim();
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: address,
          password,
        });
        if (signInError) {
          setError(errorKey(signInError));
          return;
        }
        await navigate({ to: "/painel", replace: true });
      } else if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: window.location.origin, data: { language } },
        });
        if (signUpError) {
          setError(errorKey(signUpError));
          return;
        }
        if (data.session) {
          await navigate({ to: "/painel", replace: true });
        } else {
          setNotice("confirm");
        }
      } else {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetError) {
          setError(errorKey(resetError));
          return;
        }
        setNotice("resetSent");
      }
    } catch (caught) {
      console.error(caught);
      setError("auth.errorGeneric");
    } finally {
      setBusy(false);
    }
  };

  if (notice) {
    return (
      <AuthShell>
        <div className="text-center">
          <span className="mx-auto mb-5 inline-flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
            <MailCheck className="size-7" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-card-foreground">
            {t(notice === "confirm" ? "auth.confirmTitle" : "auth.resetSentTitle")}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {t(notice === "confirm" ? "auth.confirmText" : "auth.resetSentText")}
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-7 w-full"
            onClick={() => switchMode("signin")}
          >
            {t("auth.backToSignin")}
          </Button>
        </div>
      </AuthShell>
    );
  }

  const titleKey: TranslationKey =
    mode === "signin"
      ? "auth.signinTitle"
      : mode === "signup"
        ? "auth.signupTitle"
        : "auth.forgotTitle";
  const subtitleKey: TranslationKey =
    mode === "signin"
      ? "auth.signinSubtitle"
      : mode === "signup"
        ? "auth.signupSubtitle"
        : "auth.forgotSubtitle";
  const submitKey: TranslationKey =
    mode === "signin"
      ? "auth.signinSubmit"
      : mode === "signup"
        ? "auth.signupSubmit"
        : "auth.forgotSubmit";

  return (
    <AuthShell>
      <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-card-foreground">
        {t(titleKey)}
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{t(subtitleKey)}</p>

      <form className="mt-7 space-y-5" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="space-y-2">
          <Label htmlFor="auth-email">{t("auth.email")}</Label>
          <Input
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        {mode !== "forgot" && (
          <div className="space-y-2">
            <Label htmlFor="auth-password">{t("auth.password")}</Label>
            <Input
              id="auth-password"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby={mode === "signup" ? "auth-password-hint" : undefined}
            />
            {mode === "signup" && (
              <p id="auth-password-hint" className="text-xs text-muted-foreground">
                {t("auth.passwordHint")}
              </p>
            )}
          </div>
        )}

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
          disabled={busy || !email.trim() || (mode !== "forgot" && !password)}
        >
          {busy ? t("auth.working") : t(submitKey)}
        </Button>
      </form>

      <div className="mt-6 flex flex-col items-center gap-2 text-sm">
        {mode === "signin" && (
          <>
            <Button type="button" variant="link" onClick={() => switchMode("forgot")}>
              {t("auth.forgotLink")}
            </Button>
            <Button type="button" variant="link" onClick={() => switchMode("signup")}>
              {t("auth.switchToSignup")}
            </Button>
          </>
        )}
        {mode === "signup" && (
          <Button type="button" variant="link" onClick={() => switchMode("signin")}>
            {t("auth.switchToSignin")}
          </Button>
        )}
        {mode === "forgot" && (
          <Button type="button" variant="link" onClick={() => switchMode("signin")}>
            {t("auth.backToSignin")}
          </Button>
        )}
      </div>
    </AuthShell>
  );
}
