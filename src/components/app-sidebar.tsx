import { Link, useLocation, useRouteContext } from "@tanstack/react-router";
import {
  Filter,
  Home,
  LayoutTemplate,
  ListChecks,
  LogOut,
  Network,
  PlayCircle,
  Settings2,
  Users,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { WorkspaceAccent, WorkspaceLogo, WorkspaceMark } from "@/features/settings/workspace-brand";
import { LanguageSwitcher } from "@/components/language-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useSignOut } from "@/hooks/use-sign-out";
import { useI18n } from "@/lib/i18n/language-context";

function AppSidebar() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const { user } = useRouteContext({ from: "/_authenticated" });
  const signOut = useSignOut();

  const links = [
    { to: "/painel", label: t("nav.dashboard"), icon: Home },
    { to: "/mapas", label: t("nav.maps"), icon: Network },
    { to: "/funis", label: t("funnel.navLabel"), icon: Filter },
    { to: "/paginas", label: t("studio.navLabel"), icon: LayoutTemplate },
    { to: "/vsl", label: t("vsl.navLabel"), icon: PlayCircle },
    { to: "/quiz", label: t("quiz.navLabel"), icon: ListChecks },
    // Only an admin can open it, and the page says so; hiding it from everyone else would
    // mean asking the server on every render just to draw a menu.
    { to: "/utilizadores", label: t("members.title"), icon: Users },
    { to: "/definicoes", label: t("nav.settings"), icon: Settings2 },
  ] as const;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link
          to="/painel"
          aria-label="SmartMind"
          className="flex min-w-0 items-center rounded-lg p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {/* The wordmark would be clipped at icon width, so only the mark survives collapsing. */}
          <WorkspaceLogo className="group-data-[collapsible=icon]:hidden" />
          <WorkspaceMark className="hidden size-8 group-data-[collapsible=icon]:inline-flex" />
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("nav.workspace")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {links.map(({ to, label, icon: Icon }) => (
                <SidebarMenuItem key={to}>
                  <SidebarMenuButton asChild isActive={pathname === to} tooltip={label}>
                    <Link to={to} aria-current={pathname === to ? "page" : undefined}>
                      <Icon aria-hidden="true" />
                      <span>{label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarSeparator />
        <div className="px-2 py-1 group-data-[collapsible=icon]:hidden">
          <p className="text-xs font-bold text-muted-foreground">{t("nav.account")}</p>
          <p className="truncate text-sm font-semibold text-foreground" title={user.email}>
            {user.email}
          </p>
        </div>
        <div className="px-1 group-data-[collapsible=icon]:hidden">
          <LanguageSwitcher />
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip={t("nav.signOut")} onClick={() => void signOut()}>
              <LogOut aria-hidden="true" />
              <span>{t("nav.signOut")}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}

const SIDEBAR_COOKIE = "sidebar_state";

/**
 * SidebarProvider writes the cookie but always starts open, so the pinned state was lost on
 * every navigation. Reading it here is safe: this area is client-only (`ssr: false`), so there
 * is no server render to disagree with.
 */
function storedSidebarOpen(): boolean {
  if (typeof document === "undefined") return true;
  const entry = document.cookie.split("; ").find((part) => part.startsWith(`${SIDEBAR_COOKIE}=`));
  return entry ? entry.slice(SIDEBAR_COOKIE.length + 1) !== "false" : true;
}

/**
 * Frame for every signed-in page: the sidebar plus the page beside it.
 * Open or collapsed is kept in a cookie, so the choice survives navigation and reloads.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [defaultOpen] = useState(storedSidebarOpen);

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <WorkspaceAccent />
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/80 bg-background/90 px-4 backdrop-blur-xl">
          <SidebarTrigger aria-label={t("nav.toggleSidebar")} title={t("nav.toggleSidebar")} />
        </header>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
