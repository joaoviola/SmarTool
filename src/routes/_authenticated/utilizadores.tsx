import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, Loader2, Plus, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  EMPTY_MEMBER,
  MIN_PASSWORD,
  suggestPassword,
  type Member,
  type MemberInput,
} from "@/features/members/members";
import {
  createMember,
  removeMember,
  saveMember,
  setMemberPassword,
} from "@/features/members/members.functions";
import { MEMBERS_KEY, membersOptions } from "@/features/members/members.queries";
import { useI18n } from "@/lib/i18n/language-context";
import { cn } from "@/lib/utils";

/**
 * Utilizadores: who may use this installation, and how much of it.
 *
 * There is no public sign-up and no invitation e-mail. An admin creates the account, sets the
 * first password and hands it over — the only flow that works when the people being added are
 * colleagues rather than strangers, and the only one with nothing to get lost in an inbox.
 */
export const Route = createFileRoute("/_authenticated/utilizadores")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(membersOptions());
  },
  component: MembersPage,
  errorComponent: NotAllowed,
});

function NotAllowed() {
  const { t } = useI18n();
  return (
    <AppShell>
      <main className="mx-auto max-w-2xl px-6 py-16 text-center">
        <ShieldCheck className="mx-auto size-10 opacity-40" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-extrabold">{t("members.denied")}</h1>
        <p className="mt-2 text-muted-foreground">{t("members.deniedHint")}</p>
      </main>
    </AppShell>
  );
}

function MembersPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(membersOptions());
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [draft, setDraft] = useState<MemberInput>(EMPTY_MEMBER);

  const refresh = () => queryClient.invalidateQueries({ queryKey: MEMBERS_KEY });

  const add = useMutation({
    mutationFn: () => createMember({ data: { email, password, member: draft } }),
    onSuccess: () => {
      void refresh();
      toast.success(t("members.created"));
      setAdding(false);
      setEmail("");
      setPassword("");
      setDraft(EMPTY_MEMBER);
    },
    onError: (problem: Error) =>
      toast.error(
        problem.message.includes("email-taken")
          ? t("members.emailTaken")
          : problem.message.includes("not-admin")
            ? t("members.denied")
            : t("members.failed"),
      ),
  });

  const edit = useMutation({
    mutationFn: (input: { userId: string; member: MemberInput }) => saveMember({ data: input }),
    onSuccess: () => {
      void refresh();
      toast.success(t("members.saved"));
    },
    onError: (problem: Error) =>
      toast.error(
        problem.message.includes("last-admin") ? t("members.lastAdmin") : t("members.failed"),
      ),
  });

  const rePassword = useMutation({
    mutationFn: (input: { userId: string; password: string }) => setMemberPassword({ data: input }),
    onSuccess: () => toast.success(t("members.passwordSet")),
    onError: () => toast.error(t("members.failed")),
  });

  const drop = useMutation({
    mutationFn: (userId: string) => removeMember({ data: { userId } }),
    onSuccess: () => {
      void refresh();
      toast.success(t("members.removed"));
    },
    onError: (problem: Error) =>
      toast.error(
        problem.message.includes("last-admin") ? t("members.lastAdmin") : t("members.failed"),
      ),
  });

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-extrabold tracking-[-0.045em] sm:text-5xl">
              {t("members.title")}
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              {t("members.description")}
            </p>
          </div>
          <Button
            type="button"
            onClick={() => {
              setAdding(true);
              setPassword(suggestPassword());
            }}
          >
            <Plus aria-hidden="true" />
            {t("members.new")}
          </Button>
        </div>

        {adding && (
          <form
            className="mt-6 grid gap-4 rounded-2xl border border-border p-5 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              add.mutate();
            }}
          >
            <div className="grid gap-1.5">
              <Label htmlFor="new-email">{t("members.email")}</Label>
              <Input
                id="new-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="new-name">{t("members.name")}</Label>
              <Input
                id="new-name"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="new-password">{t("members.password")}</Label>
              <div className="flex gap-2">
                <Input
                  id="new-password"
                  required
                  minLength={MIN_PASSWORD}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard
                      .writeText(password)
                      .then(() => toast.success(t("members.passwordCopied")));
                  }}
                >
                  <Copy aria-hidden="true" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{t("members.passwordHint")}</p>
            </div>
            <Limits value={draft} onChange={setDraft} />
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={add.isPending}>
                {add.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
                {t("members.create")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                {t("funnel.cancel")}
              </Button>
            </div>
          </form>
        )}

        <ul className="mt-6 grid gap-3">
          {data.members.map((member) => (
            <MemberRow
              key={member.userId}
              member={member}
              onSave={(next) => edit.mutate({ userId: member.userId, member: next })}
              onPassword={(next) => rePassword.mutate({ userId: member.userId, password: next })}
              onRemove={() => drop.mutate(member.userId)}
            />
          ))}
        </ul>
      </main>
    </AppShell>
  );
}

function Limits({
  value,
  onChange,
}: {
  value: MemberInput;
  onChange: (next: MemberInput) => void;
}) {
  const { t } = useI18n();
  const fields = [
    { key: "maxFunnels" as const, label: t("members.limitFunnels") },
    { key: "maxPages" as const, label: t("members.limitPages") },
    { key: "maxVsls" as const, label: t("members.limitVsls") },
  ];
  return (
    <>
      <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
        {fields.map((field) => (
          <div key={field.key} className="grid gap-1.5">
            <Label>{field.label}</Label>
            <Input
              type="number"
              min={0}
              value={value[field.key]}
              onChange={(event) =>
                onChange({ ...value, [field.key]: Number(event.target.value) || 0 })
              }
            />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-5 sm:col-span-2">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <Switch
            checked={value.role === "admin"}
            onCheckedChange={(on) => onChange({ ...value, role: on ? "admin" : "member" })}
          />
          {t("members.isAdmin")}
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <Switch
            checked={value.active}
            onCheckedChange={(on) => onChange({ ...value, active: on })}
          />
          {t("members.isActive")}
        </label>
        <p className="text-xs text-muted-foreground">{t("members.limitHint")}</p>
      </div>
    </>
  );
}

function MemberRow({
  member,
  onSave,
  onPassword,
  onRemove,
}: {
  member: Member;
  onSave: (next: MemberInput) => void;
  onPassword: (password: string) => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<MemberInput>({
    name: member.name,
    role: member.role,
    maxFunnels: member.maxFunnels,
    maxPages: member.maxPages,
    maxVsls: member.maxVsls,
    active: member.active,
  });

  const used = `${member.counts.funnels}/${member.maxFunnels || "∞"} · ${member.counts.pages}/${
    member.maxPages || "∞"
  } · ${member.counts.vsls}/${member.maxVsls || "∞"}`;

  return (
    <li className="rounded-2xl border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="min-w-0 text-left" onClick={() => setOpen(!open)}>
          <span className="flex items-center gap-2 font-bold">
            {member.role === "admin" ? (
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            ) : (
              <UserRound className="size-4 opacity-50" aria-hidden="true" />
            )}
            <span className="truncate">{member.name || member.email}</span>
            <span
              className={cn(
                "size-1.5 rounded-full",
                member.active ? "bg-emerald-500" : "bg-muted-foreground/40",
              )}
              aria-hidden="true"
            />
          </span>
          <span className="mt-1 block truncate text-xs text-muted-foreground">
            {member.email} · {used}
          </span>
        </button>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(!open)}>
            {t("members.edit")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive"
            onClick={onRemove}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {open && (
        <div className="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label>{t("members.name")}</Label>
            <Input
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            />
          </div>
          <Limits value={draft} onChange={setDraft} />
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="button" onClick={() => onSave(draft)}>
              {t("members.save")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const next = suggestPassword();
                onPassword(next);
                void navigator.clipboard.writeText(next);
                toast.success(t("members.passwordCopied"));
              }}
            >
              {t("members.resetPassword")}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
