import { getPreferenceValues } from "@raycast/api";

export const ohdearUrl = "https://ohdear.app";

export interface Check {
  id: number;
  type: string;
  label: string;
  enabled: boolean;
  latest_run_result: "succeeded" | "warning" | "failed" | "pending" | "errored-or-timed-out" | null;
  summary: string;
  active_snooze: object | null;
}

export interface Monitor {
  id: number;
  team_id: number;
  label: string;
  sort_url: string;
  type: "http" | "ping" | "tcp" | "ai";
  tags: string[];
  performance_check_settings?: { threshold_in_ms: number } | null;
  checks: Check[];
}

export class AccessError extends Error {}

export async function fetchOhDear<T>(path: string, signal: AbortSignal): Promise<T> {
  const { apiKey } = getPreferenceValues<ExtensionPreferences>();
  const response = await fetch(`${ohdearUrl}/api${path}`, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    signal,
  });
  if (response.status === 401) throw new AccessError("Check your API key in extension settings.");
  if (response.status === 403) throw new AccessError("Check your monitor permissions.");
  if (response.status === 429) throw new Error("Too many requests. Try again in a minute.");
  if (!response.ok) throw new Error(`Oh Dear returned HTTP ${response.status}.`);
  return response.json() as Promise<T>;
}

export async function monitors(signal: AbortSignal, team = "") {
  const result: Monitor[] = [];
  for (let page = 1; ; page++) {
    const query = new URLSearchParams({ "page[number]": String(page), "page[size]": "200" });
    if (team) query.set("filter[team_id]", team);
    const { data, links } = await fetchOhDear<{ links: { next: string | null }; data: Monitor[] }>(
      `/monitors?${query}`,
      signal,
    );
    result.push(...data);
    if (links.next === null) return result;
  }
}

export async function directory() {
  const signal = AbortSignal.timeout(25000);
  const [sites, user] = await Promise.all([
    monitors(signal),
    fetchOhDear<{ teams: { id: number; name: string }[] }>("/me", signal),
  ]);
  return { sites, teams: user.teams };
}

export function report(site: Monitor, type = "uptime") {
  const paths: Record<string, string> = {
    performance: "uptime/report",
    cron: "scheduled-tasks/list",
    application_health: "application-health/run",
    dns: "dns/latest",
    lighthouse: "lighthouse/latest",
  };
  return `${ohdearUrl}/monitors/${site.id}/check/${paths[type] ?? `${type.replaceAll("_", "-")}/report`}`;
}

export function priority(check: Check) {
  switch (check.latest_run_result) {
    case "failed":
      return check.type === "uptime" ? 0 : 1;
    case "errored-or-timed-out":
      return 1;
    case "warning":
      return 2;
    case "succeeded":
      return 4;
    default:
      return 3;
  }
}
