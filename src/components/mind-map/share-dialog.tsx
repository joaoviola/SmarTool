import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/lib/i18n/language-context";
import { setMindMapSharing } from "@/lib/mind-maps.functions";
import { MIND_MAPS_KEY } from "@/lib/mind-maps.queries";

interface ShareDialogProps {
  mapId: string;
  shareToken: string | null;
  onShareTokenChange: (token: string | null) => void;
}

export function ShareDialog({ mapId, shareToken, onShareTokenChange }: ShareDialogProps) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const setSharing = useServerFn(setMindMapSharing);
  const [copied, setCopied] = useState(false);

  const mutation = useMutation({
    mutationFn: (enabled: boolean) => setSharing({ data: { id: mapId, enabled } }),
    onSuccess: ({ shareToken: token }) => {
      onShareTokenChange(token);
      setCopied(false);
      void queryClient.invalidateQueries({ queryKey: MIND_MAPS_KEY });
    },
    onError: (error) => {
      console.error(error);
      toast.error(t("share.error"));
    },
  });

  const link = shareToken ? `${window.location.origin}/m/${shareToken}` : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success(t("share.copied"));
    } catch (error) {
      console.error(error);
      toast.error(t("share.copyError"));
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" size="sm">
          <Share2 aria-hidden="true" />
          <span className="hidden sm:inline">{t("share.button")}</span>
          <span className="sr-only sm:hidden">{t("share.button")}</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("share.title")}</DialogTitle>
          <DialogDescription>{t("share.description")}</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl border border-border bg-secondary px-4 py-3">
          <div className="min-w-0">
            <Label htmlFor="share-public-link" className="text-sm font-bold">
              {t("share.toggle")}
            </Label>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t(shareToken ? "share.statusOn" : "share.statusOff")}
            </p>
          </div>
          <Switch
            id="share-public-link"
            checked={shareToken !== null}
            disabled={mutation.isPending}
            onCheckedChange={(checked) => mutation.mutate(checked)}
          />
        </div>

        {shareToken && (
          <div className="space-y-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <Input
                readOnly
                aria-label={t("share.linkLabel")}
                value={link}
                onFocus={(event) => event.target.select()}
                className="min-w-0 font-mono text-xs"
              />
              <Button type="button" onClick={() => void copy()}>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {t(copied ? "share.copiedShort" : "share.copy")}
              </Button>
            </div>
            <Button asChild variant="link" className="h-auto p-0">
              <a href={link} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden="true" />
                {t("share.open")}
              </a>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
