import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { LanguageSwitcher } from "@/components/language-switcher";
import { I18nProvider, LANGUAGE_STORAGE_KEY, useI18n } from "@/lib/i18n/language-context";
import { en } from "@/lib/i18n/en";
import { pt } from "@/lib/i18n/pt";

function LanguageProbe() {
  const { t } = useI18n();

  return (
    <div>
      <LanguageSwitcher />
      <output data-testid="current-page">{t("nav.dashboard")}</output>
      <input aria-label="user-content" defaultValue="A minha ideia" />
    </div>
  );
}

describe("SmartMind internationalisation", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = "pt";
  });

  it("uses Portuguese by default", () => {
    render(
      <I18nProvider>
        <LanguageProbe />
      </I18nProvider>,
    );

    expect(screen.getByTestId("current-page")).toHaveTextContent("Painel");
  });

  it("switches without reloading, persists English and preserves user content", () => {
    render(
      <I18nProvider>
        <LanguageProbe />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Mudar para inglês" }));

    expect(screen.getByTestId("current-page")).toHaveTextContent("Dashboard");
    expect(screen.getByLabelText("user-content")).toHaveValue("A minha ideia");
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("restores a saved language", async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
    render(
      <I18nProvider>
        <LanguageProbe />
      </I18nProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("current-page")).toHaveTextContent("Dashboard"));
  });

  it("falls back to Portuguese for an invalid stored value", async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "fr");
    render(
      <I18nProvider>
        <LanguageProbe />
      </I18nProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("current-page")).toHaveTextContent("Painel"));
  });

  it("keeps both translation dictionaries aligned", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(pt).sort());
  });
});
