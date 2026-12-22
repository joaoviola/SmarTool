import { queryOptions, useQuery } from "@tanstack/react-query";

import { EMPTY_SETTINGS, type WorkspaceSettings } from "./workspace";
import { getWorkspaceSettings } from "./workspace.functions";

export const WORKSPACE_SETTINGS_KEY = ["workspace-settings"] as const;

export const workspaceSettingsOptions = () =>
  queryOptions({
    queryKey: WORKSPACE_SETTINGS_KEY,
    queryFn: () => getWorkspaceSettings(),
    // The brand is read on every page; once a minute is plenty.
    staleTime: 60_000,
  });

/** The brand to paint with. Falls back to SmartMind's own while loading or on failure. */
export function useWorkspaceSettings(): WorkspaceSettings {
  const { data } = useQuery(workspaceSettingsOptions());
  return data ?? EMPTY_SETTINGS;
}
