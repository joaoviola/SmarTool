import { Download, FileImage, FileText } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/lib/i18n/language-context";
import type { MindMapContent } from "@/lib/mind-maps";

interface ExportMenuProps {
  /** Read when the person picks a format, so the file always holds the latest changes. */
  getContent: () => MindMapContent;
  getTitle: () => string;
}

export function ExportMenu({ getContent, getTitle }: ExportMenuProps) {
  const { t, language } = useI18n();
  const [busy, setBusy] = useState(false);

  const run = async (format: "png" | "pdf") => {
    if (busy) return;
    setBusy(true);
    try {
      const exporter = await import("@/lib/mind-map-export");
      const title = getTitle();
      if (format === "png") {
        await exporter.exportMapAsPng(getContent(), title);
      } else {
        const date = new Intl.DateTimeFormat(language === "pt" ? "pt-PT" : "en-GB", {
          dateStyle: "long",
        }).format(new Date());
        await exporter.exportMapAsPdf(getContent(), title, `${t("export.pdfDate")} ${date}`);
      }
      toast.success(t("export.done"));
    } catch (error) {
      console.error(error);
      toast.error(t("export.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          aria-label={t("export.button")}
        >
          <Download aria-hidden="true" />
          <span className="hidden md:inline">
            {busy ? t("export.working") : t("export.button")}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => void run("png")}>
          <FileImage aria-hidden="true" />
          {t("export.png")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void run("pdf")}>
          <FileText aria-hidden="true" />
          {t("export.pdf")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
