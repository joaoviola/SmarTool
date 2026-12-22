import { queryOptions } from "@tanstack/react-query";

import { getMyMembership, listMembers } from "./members.functions";

export const MEMBERS_KEY = ["members"] as const;

export const membersOptions = () =>
  queryOptions({
    queryKey: [...MEMBERS_KEY, "list"] as const,
    queryFn: () => listMembers(),
  });

export const myMembershipOptions = () =>
  queryOptions({
    queryKey: [...MEMBERS_KEY, "me"] as const,
    queryFn: () => getMyMembership(),
  });
