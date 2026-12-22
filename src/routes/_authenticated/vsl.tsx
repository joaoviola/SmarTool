import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, Copy, Loader2, Monitor, Plus, Save, Smartphone, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-sidebar";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { EMPTY_TRACKING, type PageTracking } from "@/features/page-studio/pages";
import { VslStage } from "@/features/vsl/vsl-stage";
import { VslTracking } from "@/features/vsl/vsl-tracking";
import {
  DEFAULT_SETTINGS,
  MAX_VSL_LIST,
  readVideo,
  storeVideo,
  type VslPlayer,
  type VslSettings,
} from "@/features/vsl/vsl";
import { createVslPlayer, deleteVslPlayer, saveVslPlayer } from "@/features/vsl/vsl.functions";
import { VSL_KEY, vslListOptions } from "@/features/vsl/vsl.queries";
import { useI18n } from "@/lib/i18n/language-context";
import { cn } from "@/lib/utils";
import { cleanSlug } from "@/features/vsl/vsl";

const PHONES = {
  "iPhone SE": { width: 375, height: 667, radius: 20, notch: false },
  "iPhone 13 mini": { width: 375, height: 812, radius: 36, notch: true },
  "iPhone 15": { width: 393, height: 852, radius: 44, notch: true },
  "iPhone 15 Pro Max": { width: 430, height: 932, radius: 48, notch: true },
  "iPhone 15 Pro": { width: 393, height: 852, radius: 44, notch: true },
  "Galaxy S24": { width: 360, height: 780, radius: 28, notch: false },
  "Pixel 8": { width: 412, height: 915, radius: 28, notch: false },
} as const;
type PhoneName = keyof typeof PHONES;
const PHONE_NAMES = Object.keys(PHONES) as PhoneName[];

/**
 * Construtor de VSL: a YouTube video with YouTube taken off it, either as a bare player to drop
 * into another page or as a finished page of its own, and a live preview of exactly what a
 * visitor will see.
 */

export const Route = createFileRoute("/_authenticated/vsl")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(vslListOptions(MAX_VSL_LIST));
  },
  head: () => ({
    meta: [{ title: "SmartMind | Construtor de VSL" }, { name: "robots", content: "noindex" }],
  }),
  component: VslBuilder,
});

function VslBuilder() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(vslListOptions(MAX_VSL_LIST));

  const [openId, setOpenId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [video, setVideo] = useState("");
  const [settings, setSettings] = useState<VslSettings>(DEFAULT_SETTINGS);
  const [tracking, setTracking] = useState<PageTracking>(EMPTY_TRACKING);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [phone, setPhone] = useState<PhoneName>("iPhone 15 Pro");
  const [active, setActive] = useState(true);
  const [slug, setSlug] = useState("");
  const [seo, setSeo] = useState({ title: "", description: "", image: "" });

  const current = data.players.find((player) => player.id === openId) ?? null;

  // Loading a player replaces the form; editing it afterwards is local until saved.
  useEffect(() => {
    if (!current) return;
    setTitle(current.title);
    setVideo(current.videoId);
    setSettings(current.settings);
    setTracking(current.tracking);
    setActive(current.active);
    setSlug(current.slug);
    setSeo(current.seo);
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const create = useMutation({
    mutationFn: async (kind: "player" | "page") => {
      const row = await createVslPlayer({ data: { title: t("vsl.untitled") } });
      // Written before the list is reloaded, so the choice survives the refetch.
      await saveVslPlayer({
        data: {
          id: row.id,
          title: t("vsl.untitled"),
          video: "",
          settings: {
            ...DEFAULT_SETTINGS,
            mode: kind,
            // A new page arrives with a footer already written, so nobody publishes one
            // without. Every word of it is editable afterwards.
            footerText: t("vsl.footerSeed"),
            privacyText: t("vsl.privacySeed"),
          },
          tracking: EMPTY_TRACKING,
          active: true,
          slug: "",
          seo: { title: "", description: "", image: "" },
        },
      });
      return row;
    },
    onSuccess: async ({ id }) => {
      await queryClient.invalidateQueries({ queryKey: VSL_KEY });
      setOpenId(id);
    },
  });

  const save = useMutation({
    // The switch passes its new value in: it writes straight away, so it cannot wait for
    // `active` to have re-rendered, and a switch that needs a second button is not a switch.
    mutationFn: (override?: { active: boolean }) =>
      saveVslPlayer({
        data: {
          id: openId ?? "",
          title,
          video,
          settings,
          tracking,
          active: override?.active ?? active,
          slug,
          seo,
        },
      }),
    onSuccess: (_result, override) => {
      void queryClient.invalidateQueries({ queryKey: VSL_KEY });
      toast.success(
        override === undefined
          ? t("vsl.saved")
          : override.active
            ? t("vsl.nowLive")
            : t("vsl.nowPaused"),
      );
    },
    onError: (problem: Error) =>
      toast.error(
        problem.message.includes("slug-taken") ? t("vsl.slugTaken") : t("vsl.saveFailed"),
      ),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteVslPlayer({ data: { id } }),
    onSuccess: (_result, id) => {
      if (id === openId) setOpenId(null);
      void queryClient.invalidateQueries({ queryKey: VSL_KEY });
    },
  });

  const set = (patch: Partial<VslSettings>) => setSettings((current) => ({ ...current, ...patch }));

  const id = storeVideo(video);
  const publicUrl =
    openId && typeof window !== "undefined"
      ? `${window.location.origin}/v/${cleanSlug(slug) || openId}`
      : "";

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-[1680px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-extrabold tracking-[-0.045em] sm:text-5xl">
              {t("vsl.title")}
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              {t("vsl.description")}
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" disabled={create.isPending}>
                <Plus aria-hidden="true" />
                {t("vsl.new")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => create.mutate("player")}>
                {t("vsl.newPlayer")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => create.mutate("page")}>
                {t("vsl.newPage")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {!openId && data.players.length > 0 && (
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.players.map((player) => (
              <li
                key={player.id}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-border p-4 transition-colors hover:border-primary/50"
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => setOpenId(player.id)}
                >
                  <span className="block truncate font-bold">{player.title}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        player.active ? "bg-emerald-500" : "bg-muted-foreground/40",
                      )}
                      aria-hidden="true"
                    />
                    {player.active ? t("vsl.live") : t("vsl.paused")}
                    {" · "}
                    {player.settings.mode === "page" ? t("vsl.modePage") : t("vsl.modePlayer")}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={t("vsl.delete")}
                  className="rounded-full p-2 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                  onClick={() => setPendingDelete(player.id)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {!openId ? (
          <p className="mt-8 text-sm text-muted-foreground">{t("vsl.empty")}</p>
        ) : (
          <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,34rem)_minmax(0,1fr)]">
            {/* The live player, not a picture of it: YouTube will not play inside a sandbox. */}
            <div className="order-first grid min-w-0 gap-3 rounded-2xl border border-border bg-secondary/30 p-5 xl:sticky xl:top-6 xl:order-last">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 rounded-full bg-background p-1">
                  <button
                    type="button"
                    onClick={() => setDevice("desktop")}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
                      device === "desktop"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Monitor className="size-3.5" aria-hidden="true" />
                    {t("vsl.deviceDesktop")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDevice("mobile")}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
                      device === "mobile"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Smartphone className="size-3.5" aria-hidden="true" />
                    {t("vsl.deviceMobile")}
                  </button>
                </div>
                {device === "mobile" && (
                  <select
                    className="h-8 rounded-md border border-input bg-transparent px-2 text-xs"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value as PhoneName)}
                  >
                    {PHONE_NAMES.map((name) => (
                      <option key={name} value={name}>
                        {name} — {PHONES[name].width}×{PHONES[name].height}
                      </option>
                    ))}
                  </select>
                )}
                <p className="text-xs text-muted-foreground">{t("vsl.previewHint")}</p>
              </div>
              {/*
                A phone preview has to look like a phone, or it reads as a narrow desktop and
                tells the owner nothing about how it will actually land. Frame, bezel, notch.
              */}
              <div
                className={cn(
                  "mx-auto transition-all duration-300",
                  device === "mobile"
                    ? "relative shrink-0 border-[12px] border-neutral-900 bg-neutral-900 shadow-2xl ring-1 ring-neutral-700"
                    : "w-full max-w-none overflow-hidden rounded-xl border border-border",
                )}
                style={
                  device === "mobile"
                    ? { width: PHONES[phone].width + 24, borderRadius: PHONES[phone].radius + 12 }
                    : undefined
                }
              >
                {device === "mobile" && PHONES[phone].notch && (
                  <span className="absolute top-0 left-1/2 z-20 h-6 w-28 -translate-x-1/2 rounded-b-2xl bg-neutral-900" />
                )}
                <div
                  className="overflow-hidden"
                  style={
                    device === "mobile"
                      ? {
                          width: PHONES[phone].width,
                          height: PHONES[phone].height,
                          overflowY: "auto",
                          borderRadius: PHONES[phone].radius,
                        }
                      : undefined
                  }
                >
                  <VslStage
                    key={`${id}-${settings.mode}-${device}`}
                    videoId={id}
                    settings={settings}
                    storageId={openId}
                  />
                </div>
              </div>
            </div>

            <div className="grid min-w-0 gap-4">
              <Form
                title={title}
                video={video}
                settings={settings}
                onTitle={setTitle}
                onVideo={setVideo}
                onSet={set}
              />

              <div className="order-first grid gap-3">
                <button
                  type="button"
                  onClick={() => setOpenId(null)}
                  className="flex w-fit items-center gap-1.5 text-sm font-bold text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  {t("vsl.mine")}
                </button>
                <div className="grid gap-2 rounded-2xl border border-border p-4">
                  <Label htmlFor="vsl-slug">{t("vsl.slug")}</Label>
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-xs text-muted-foreground">/v/</span>
                    <Input
                      id="vsl-slug"
                      value={slug}
                      placeholder={t("vsl.slugHint")}
                      onChange={(event) => setSlug(event.target.value)}
                      onBlur={() => setSlug(cleanSlug(slug))}
                    />
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{publicUrl}</p>

                  <Label htmlFor="vsl-seo-title" className="mt-2">
                    {t("vsl.seoTitle")}
                  </Label>
                  <Input
                    id="vsl-seo-title"
                    value={seo.title}
                    placeholder={title}
                    onChange={(event) => setSeo({ ...seo, title: event.target.value })}
                  />
                  <Textarea
                    rows={2}
                    value={seo.description}
                    placeholder={t("vsl.seoDescription")}
                    onChange={(event) => setSeo({ ...seo, description: event.target.value })}
                  />
                  <Input
                    value={seo.image}
                    placeholder={t("vsl.seoImage")}
                    onChange={(event) => setSeo({ ...seo, image: event.target.value })}
                  />
                  <p className="text-xs text-muted-foreground">{t("vsl.seoHint")}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-secondary/30 p-3">
                  <Button
                    type="button"
                    disabled={save.isPending}
                    onClick={() => save.mutate(undefined)}
                  >
                    {save.isPending ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Save aria-hidden="true" />
                    )}
                    {t("vsl.save")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(publicUrl)
                        .then(() => toast.success(t("vsl.linkCopied")));
                    }}
                  >
                    <Copy aria-hidden="true" />
                    {t("vsl.copyLink")}
                  </Button>
                  <VslTracking tracking={tracking} onChange={setTracking} />
                  <label
                    className="flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs font-bold"
                    title={t("vsl.liveHint")}
                  >
                    <Switch
                      checked={active}
                      disabled={save.isPending}
                      onCheckedChange={(on) => {
                        setActive(on);
                        save.mutate({ active: on });
                      }}
                    />
                    {active ? t("vsl.live") : t("vsl.paused")}
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => setPendingDelete(openId)}
                  >
                    <Trash2 aria-hidden="true" />
                    {t("vsl.delete")}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <AlertDialog open={pendingDelete !== null} onOpenChange={() => setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("vsl.delete")}</AlertDialogTitle>
            <AlertDialogDescription>{t("vsl.deleteConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("funnel.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDelete) remove.mutate(pendingDelete);
                setPendingDelete(null);
              }}
            >
              {t("vsl.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

function Form({
  title,
  video,
  settings,
  onTitle,
  onVideo,
  onSet,
}: {
  title: string;
  video: string;
  settings: VslSettings;
  onTitle: (value: string) => void;
  onVideo: (value: string) => void;
  onSet: (patch: Partial<VslSettings>) => void;
}) {
  const { t } = useI18n();
  const page = settings.mode === "page";

  return (
    <div className="grid gap-5 rounded-2xl border border-border p-6">
      <div className="grid gap-1.5">
        <Label htmlFor="vsl-title">{t("vsl.name")}</Label>
        <Input id="vsl-title" value={title} onChange={(e) => onTitle(e.target.value)} />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="vsl-video">{t("vsl.video")}</Label>
        <Input
          id="vsl-video"
          value={video}
          placeholder="https://youtu.be/..."
          onChange={(e) => onVideo(e.target.value)}
        />
        {video && !readVideo(video).id && (
          <p className="text-xs font-semibold text-destructive">{t("vsl.videoInvalid")}</p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label>{t("vsl.mode")}</Label>
        <div className="flex gap-2">
          {(["player", "page"] as const).map((mode) => (
            <Button
              key={mode}
              type="button"
              variant={settings.mode === mode ? "default" : "outline"}
              size="sm"
              onClick={() => onSet({ mode })}
            >
              {t(mode === "player" ? "vsl.modePlayer" : "vsl.modePage")}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {t(settings.mode === "player" ? "vsl.modePlayerHint" : "vsl.modePageHint")}
        </p>
      </div>

      <div className="grid gap-1.5">
        <Label>{t("vsl.shape")}</Label>
        <div className="flex flex-wrap gap-2">
          {(["16:9", "9:16", "4:5", "1:1"] as const).map((shape) => (
            <Button
              key={shape}
              type="button"
              variant={settings.shape === shape ? "default" : "outline"}
              size="sm"
              onClick={() => onSet({ shape })}
            >
              {shape}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{t("vsl.shapeHint")}</p>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="vsl-zoom">
          {t("vsl.zoom")} — {settings.zoom * 10}px
        </Label>
        <input
          id="vsl-zoom"
          type="range"
          min={20}
          max={200}
          value={settings.zoom}
          onChange={(e) => onSet({ zoom: globalThis.Number(e.target.value) })}
          className="w-full accent-primary"
        />
        <p className="text-xs text-muted-foreground">{t("vsl.zoomHint")}</p>
      </div>

      <Row label={t("vsl.blurBefore")}>
        <Switch checked={settings.blurBefore} onCheckedChange={(on) => onSet({ blurBefore: on })} />
      </Row>
      <Number
        label={t("vsl.loopSeconds")}
        value={settings.loopSeconds}
        onChange={(value) => onSet({ loopSeconds: value })}
      />
      <Row label={t("vsl.fitScreen")}>
        <Switch checked={settings.fitScreen} onCheckedChange={(on) => onSet({ fitScreen: on })} />
      </Row>
      <p className="-mt-2 text-xs text-muted-foreground">{t("vsl.fitScreenHint")}</p>

      <Row label={t("vsl.playButton")}>
        <Switch checked={settings.playButton} onCheckedChange={(on) => onSet({ playButton: on })} />
      </Row>
      {settings.playButton && (
        <div className="grid gap-1.5">
          <Label htmlFor="vsl-play-colour">{t("vsl.playColour")}</Label>
          <Input
            id="vsl-play-colour"
            type="color"
            className="h-9 p-1"
            value={settings.playColour}
            onChange={(e) => onSet({ playColour: e.target.value })}
          />
        </div>
      )}

      <Row label={t("vsl.border")}>
        <Switch checked={settings.border} onCheckedChange={(on) => onSet({ border: on })} />
      </Row>
      {settings.border && (
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="vsl-border-colour">{t("vsl.borderColour")}</Label>
            <Input
              id="vsl-border-colour"
              type="color"
              className="h-9 p-1"
              value={settings.borderColour}
              onChange={(e) => onSet({ borderColour: e.target.value })}
            />
          </div>
          <Number
            label={t("vsl.borderWidth")}
            value={settings.borderWidth}
            onChange={(value) => onSet({ borderWidth: value })}
          />
        </div>
      )}

      <Row label={t("vsl.fakeLoading")}>
        <Switch
          checked={settings.fakeLoading}
          onCheckedChange={(on) => onSet({ fakeLoading: on })}
        />
      </Row>
      {settings.fakeLoading && (
        <Number
          label={t("vsl.loadingSeconds")}
          value={settings.loadingSeconds}
          onChange={(value) => onSet({ loadingSeconds: value })}
        />
      )}

      <Row label={t("vsl.volumeNotice")}>
        <Switch
          checked={settings.volumeNotice}
          onCheckedChange={(on) => onSet({ volumeNotice: on })}
        />
      </Row>
      {settings.volumeNotice && (
        <Input
          value={settings.noticeText}
          placeholder={t("vsl.noticeText")}
          onChange={(e) => onSet({ noticeText: e.target.value })}
        />
      )}

      <Row label={t("vsl.progress")}>
        <Switch checked={settings.progress} onCheckedChange={(on) => onSet({ progress: on })} />
      </Row>
      {settings.progress && (
        <>
          <Row label={t("vsl.smartProgress")}>
            <Switch
              checked={settings.smartProgress}
              onCheckedChange={(on) => onSet({ smartProgress: on })}
            />
          </Row>
          <p className="-mt-2 text-xs text-muted-foreground">{t("vsl.smartProgressHint")}</p>
        </>
      )}

      <Row label={t("vsl.noSkip")}>
        <Switch checked={settings.noSkip} onCheckedChange={(on) => onSet({ noSkip: on })} />
      </Row>
      <Row label={t("vsl.resume")}>
        <Switch checked={settings.resume} onCheckedChange={(on) => onSet({ resume: on })} />
      </Row>

      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 grid gap-1.5">
          <Label>{t("vsl.videoLength")}</Label>
          <div className="grid grid-cols-3 gap-3">
            <Number
              label={t("vsl.ctaHours")}
              value={Math.floor(settings.videoSeconds / 3600)}
              onChange={(value) =>
                onSet({ videoSeconds: value * 3600 + (settings.videoSeconds % 3600) })
              }
            />
            <Number
              label={t("vsl.ctaMinutes")}
              value={Math.floor((settings.videoSeconds % 3600) / 60)}
              onChange={(value) =>
                onSet({
                  videoSeconds:
                    Math.floor(settings.videoSeconds / 3600) * 3600 +
                    value * 60 +
                    (settings.videoSeconds % 60),
                })
              }
            />
            <Number
              label={t("vsl.ctaRestSeconds")}
              value={settings.videoSeconds % 60}
              onChange={(value) =>
                onSet({ videoSeconds: Math.floor(settings.videoSeconds / 60) * 60 + value })
              }
            />
          </div>
          <p className="text-xs text-muted-foreground">{t("vsl.videoLengthHint")}</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="vsl-colour">{t("vsl.colour")}</Label>
          <Input
            id="vsl-colour"
            type="color"
            className="h-9 p-1"
            value={settings.progressColour}
            onChange={(e) => onSet({ progressColour: e.target.value })}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="vsl-urgent">{t("vsl.urgentColour")}</Label>
          <Input
            id="vsl-urgent"
            type="color"
            className="h-9 p-1"
            value={settings.urgentColour}
            onChange={(e) => onSet({ urgentColour: e.target.value })}
          />
        </div>
        <div className="grid gap-1.5">
          <Number
            label={t("vsl.urgentFrom")}
            value={settings.urgentFrom}
            onChange={(value) => onSet({ urgentFrom: value })}
          />
        </div>
        <div className="col-span-2 grid gap-1.5">
          <Label htmlFor="vsl-effect">{t("vsl.urgentEffect")}</Label>
          <select
            id="vsl-effect"
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            value={settings.urgentEffect}
            onChange={(e) => onSet({ urgentEffect: e.target.value as VslSettings["urgentEffect"] })}
          >
            <option value="heartbeat">{t("vsl.effectHeartbeat")}</option>
            <option value="breathe">{t("vsl.effectBreathe")}</option>
            <option value="blink">{t("vsl.effectBlink")}</option>
            <option value="shake">{t("vsl.effectShake")}</option>
            <option value="none">{t("vsl.effectNone")}</option>
          </select>
          <p className="text-xs text-muted-foreground">{t("vsl.urgentHint")}</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="vsl-mark">{t("vsl.markColour")}</Label>
          <Input
            id="vsl-mark"
            type="color"
            className="h-9 p-1"
            value={settings.markColour}
            onChange={(e) => onSet({ markColour: e.target.value })}
          />
        </div>
        <div className="col-span-2 grid gap-2 rounded-xl border border-border p-3">
          <Label>{t("vsl.offlineTitle")}</Label>
          <p className="text-xs text-muted-foreground">{t("vsl.offlineHint")}</p>
          <Textarea
            rows={3}
            value={settings.offlineText}
            placeholder={t("vsl.offlineTextHint")}
            onChange={(e) => onSet({ offlineText: e.target.value })}
          />
          <select
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            value={settings.offlineButton}
            onChange={(e) =>
              onSet({ offlineButton: e.target.value as VslSettings["offlineButton"] })
            }
          >
            <option value="none">{t("vsl.offlineNone")}</option>
            <option value="whatsapp">{t("vsl.offlineWhats")}</option>
            <option value="link">{t("vsl.offlineLink")}</option>
          </select>
          {settings.offlineButton !== "none" && (
            <>
              <Input
                value={settings.offlineLabel}
                placeholder={t("vsl.offlineLabel")}
                onChange={(e) => onSet({ offlineLabel: e.target.value })}
              />
              {settings.offlineButton === "whatsapp" ? (
                <Input
                  value={settings.offlineWhatsapp}
                  placeholder="244923000000"
                  onChange={(e) => onSet({ offlineWhatsapp: e.target.value })}
                />
              ) : (
                <Input
                  value={settings.offlineUrl}
                  placeholder="https://..."
                  onChange={(e) => onSet({ offlineUrl: e.target.value })}
                />
              )}
            </>
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="vsl-footcolour">{t("vsl.footerColour")}</Label>
          <Input
            id="vsl-footcolour"
            type="color"
            className="h-9 p-1"
            value={settings.footerColour}
            onChange={(e) => onSet({ footerColour: e.target.value })}
          />
        </div>
        <div className="col-span-2 grid gap-1.5">
          <Label htmlFor="vsl-footer">{t("vsl.footerText")}</Label>
          <Input
            id="vsl-footer"
            value={settings.footerText}
            placeholder={t("vsl.footerHint")}
            onChange={(e) => onSet({ footerText: e.target.value })}
          />
        </div>
        <div className="col-span-2 grid gap-1.5">
          <Label htmlFor="vsl-privacy">{t("vsl.privacyText")}</Label>
          <Textarea
            id="vsl-privacy"
            rows={4}
            value={settings.privacyText}
            placeholder={t("vsl.privacyHint")}
            onChange={(e) => onSet({ privacyText: e.target.value })}
          />
        </div>
        <div className="col-span-2 grid gap-1.5">
          <Label htmlFor="vsl-endtext">{t("vsl.endText")}</Label>
          <Input
            id="vsl-endtext"
            value={settings.endText}
            placeholder={t("vsl.endTextHint")}
            onChange={(e) => onSet({ endText: e.target.value })}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="vsl-bar">{t("vsl.barColour")}</Label>
          <Input
            id="vsl-bar"
            type="color"
            className="h-9 p-1"
            value={settings.barColour}
            onChange={(e) => onSet({ barColour: e.target.value })}
          />
        </div>
        <div className="grid gap-1.5">
          <Number
            label={t("vsl.barOpacity")}
            value={settings.barOpacity}
            onChange={(value) => onSet({ barOpacity: value })}
          />
        </div>
        <div className="col-span-2">
          <Row label={t("vsl.barBlur")}>
            <Switch checked={settings.barBlur} onCheckedChange={(on) => onSet({ barBlur: on })} />
          </Row>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="vsl-bg">{t("vsl.background")}</Label>
          <Input
            id="vsl-bg"
            type="color"
            className="h-9 p-1"
            value={settings.background}
            onChange={(e) => onSet({ background: e.target.value })}
          />
        </div>
      </div>

      <div className="grid gap-1.5 border-t border-border pt-4">
        <Label>{t("vsl.cta")}</Label>
        <Input
          value={settings.ctaText}
          placeholder={t("vsl.ctaText")}
          onChange={(e) => onSet({ ctaText: e.target.value })}
        />
        <Input
          value={settings.ctaUrl}
          placeholder="https://..."
          onChange={(e) => onSet({ ctaUrl: e.target.value })}
        />
        <div className="grid grid-cols-3 gap-3">
          <Number
            label={t("vsl.ctaHours")}
            value={Math.floor(settings.ctaSeconds / 3600)}
            onChange={(value) => onSet({ ctaSeconds: value * 3600 + (settings.ctaSeconds % 3600) })}
          />
          <Number
            label={t("vsl.ctaMinutes")}
            value={Math.floor((settings.ctaSeconds % 3600) / 60)}
            onChange={(value) =>
              onSet({
                ctaSeconds:
                  Math.floor(settings.ctaSeconds / 3600) * 3600 +
                  value * 60 +
                  (settings.ctaSeconds % 60),
              })
            }
          />
          <Number
            label={t("vsl.ctaRestSeconds")}
            value={settings.ctaSeconds % 60}
            onChange={(value) =>
              onSet({ ctaSeconds: Math.floor(settings.ctaSeconds / 60) * 60 + value })
            }
          />
        </div>
        <p className="text-xs text-muted-foreground">{t("vsl.ctaHint")}</p>
        {settings.mode === "page" &&
          settings.deadline > 0 &&
          settings.ctaSeconds <= settings.deadlineAt && (
            <p className="rounded-lg bg-secondary/60 p-2 text-xs font-semibold">
              {t("vsl.orderWarning")}
            </p>
          )}
      </div>

      {page && (
        <div className="grid gap-3 border-t border-border pt-4">
          <Label>{t("vsl.pageBlock")}</Label>
          <Input
            value={settings.logoUrl}
            placeholder={t("vsl.logo")}
            onChange={(e) => onSet({ logoUrl: e.target.value })}
          />
          <Input
            value={settings.logoText}
            placeholder={t("vsl.logoText")}
            onChange={(e) => onSet({ logoText: e.target.value })}
          />
          <p className="-mt-1 text-xs text-muted-foreground">{t("vsl.logoTextHint")}</p>
          <Input
            value={settings.headline}
            placeholder={t("vsl.headline")}
            onChange={(e) => onSet({ headline: e.target.value })}
          />
          <Textarea
            rows={3}
            value={settings.subhead}
            placeholder={t("vsl.subhead")}
            onChange={(e) => onSet({ subhead: e.target.value })}
          />
          <p className="text-xs text-muted-foreground">{t("vsl.markHint")}</p>
          <Textarea
            rows={4}
            value={settings.offer}
            placeholder={t("vsl.offer")}
            onChange={(e) => onSet({ offer: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="vsl-h-colour">{t("vsl.headlineColour")}</Label>
              <Input
                id="vsl-h-colour"
                type="color"
                className="h-9 p-1"
                value={settings.headlineColour}
                onChange={(e) => onSet({ headlineColour: e.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="vsl-s-colour">{t("vsl.subheadColour")}</Label>
              <Input
                id="vsl-s-colour"
                type="color"
                className="h-9 p-1"
                value={settings.subheadColour}
                onChange={(e) => onSet({ subheadColour: e.target.value })}
              />
            </div>
          </div>

          <Row label={t("vsl.watchers")}>
            <Switch checked={settings.watchers} onCheckedChange={(on) => onSet({ watchers: on })} />
          </Row>
          {settings.watchers && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Number
                  label={t("vsl.watchersFrom")}
                  value={settings.watchersFrom}
                  onChange={(value) => onSet({ watchersFrom: value })}
                />
                <Number
                  label={t("vsl.watchersTo")}
                  value={settings.watchersTo}
                  onChange={(value) => onSet({ watchersTo: value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="vsl-city">{t("vsl.cityColour")}</Label>
                <Input
                  id="vsl-city"
                  type="color"
                  className="h-9 p-1"
                  value={settings.cityColour}
                  onChange={(e) => onSet({ cityColour: e.target.value })}
                />
              </div>
              <p className="text-xs text-muted-foreground">{t("vsl.watchersHint")}</p>
            </>
          )}

          <div className="grid gap-1.5">
            <Label>{t("vsl.deadline")}</Label>
            <div className="grid grid-cols-3 gap-3">
              <Number
                label={t("vsl.ctaHours")}
                value={Math.floor(settings.deadline / 3600)}
                onChange={(value) => onSet({ deadline: value * 3600 + (settings.deadline % 3600) })}
              />
              <Number
                label={t("vsl.ctaMinutes")}
                value={Math.floor((settings.deadline % 3600) / 60)}
                onChange={(value) =>
                  onSet({
                    deadline:
                      Math.floor(settings.deadline / 3600) * 3600 +
                      value * 60 +
                      (settings.deadline % 60),
                  })
                }
              />
              <Number
                label={t("vsl.ctaRestSeconds")}
                value={settings.deadline % 60}
                onChange={(value) =>
                  onSet({ deadline: Math.floor(settings.deadline / 60) * 60 + value })
                }
              />
            </div>
            <Label className="mt-2">{t("vsl.deadlineAt")}</Label>
            <div className="grid grid-cols-3 gap-3">
              <Number
                label={t("vsl.ctaHours")}
                value={Math.floor(settings.deadlineAt / 3600)}
                onChange={(value) =>
                  onSet({ deadlineAt: value * 3600 + (settings.deadlineAt % 3600) })
                }
              />
              <Number
                label={t("vsl.ctaMinutes")}
                value={Math.floor((settings.deadlineAt % 3600) / 60)}
                onChange={(value) =>
                  onSet({
                    deadlineAt:
                      Math.floor(settings.deadlineAt / 3600) * 3600 +
                      value * 60 +
                      (settings.deadlineAt % 60),
                  })
                }
              />
              <Number
                label={t("vsl.ctaRestSeconds")}
                value={settings.deadlineAt % 60}
                onChange={(value) =>
                  onSet({ deadlineAt: Math.floor(settings.deadlineAt / 60) * 60 + value })
                }
              />
            </div>
            <p className="text-xs text-muted-foreground">{t("vsl.deadlineHint")}</p>
            <Input
              value={settings.deadlineText}
              placeholder={t("vsl.deadlineText")}
              onChange={(e) => onSet({ deadlineText: e.target.value })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm font-semibold">
      {label}
      {children}
    </label>
  );
}

function Number({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <Input
        type="number"
        min={0}
        // Holds what was actually typed. A controlled number snaps the box back to 0 the
        // instant it is emptied, so clearing it to type a new figure was a fight nobody won.
        value={typed ?? String(value)}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => {
          setTyped(event.target.value);
          const next = globalThis.Number(event.target.value);
          if (event.target.value !== "" && !globalThis.isNaN(next)) onChange(Math.max(0, next));
        }}
        onBlur={() => setTyped(null)}
      />
    </div>
  );
}
