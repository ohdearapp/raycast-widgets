import { Action, ActionPanel, Cache, Icon, launchCommand, LaunchType, openExtensionPreferences } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { useEffect } from "react";
import { AccessError } from "../api";
import { Settings, settingsFor, settingsKey, WidgetName } from "../utils/widget-data";

const cache = new Cache({ namespace: "widget-results" });

export function useWidget<T>(name: WidgetName, load: (settings: Settings, signal: AbortSignal) => Promise<T>) {
  const interval = name === "open-issues" ? 60000 : 300000;
  const key = settingsKey(name);
  const { data, error, isLoading, revalidate } = usePromise(
    async () => {
      const settings = await settingsFor(name);
      const raw = cache.get(key);
      if (raw) {
        const saved = JSON.parse(raw) as { time: number; settings: string; result: T };
        if (saved.settings === JSON.stringify(settings) && Date.now() - saved.time < interval) return saved;
      }
      const result = await load(settings, AbortSignal.timeout(25000));
      const saved = { time: Date.now(), settings: JSON.stringify(settings), result };
      cache.set(key, JSON.stringify(saved));
      if (result) cache.set(`${key}:last`, String(saved.time));
      return saved;
    },
    [],
    { onError: () => {} },
  );

  useEffect(() => {
    const timer = setInterval(revalidate, interval);
    const unsubscribe = cache.subscribe((changed) => {
      if (changed === `${key}:changed`) void revalidate();
    });
    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, [key, interval, revalidate]);

  function reload() {
    cache.remove(key);
    return revalidate();
  }
  const choose = () =>
    launchCommand({ name: "choose-sites", type: LaunchType.UserInitiated, context: { widget: name } });
  const actions = (
    <ActionPanel>
      {error instanceof AccessError && (
        <Action title="Open Extension Settings" icon={Icon.Gear} onAction={openExtensionPreferences} />
      )}
      {error && <Action title="Retry" icon={Icon.ArrowClockwise} onAction={reload} />}
      {!error && name === "open-issues" && (
        <Action
          title="Search Monitors"
          icon={Icon.List}
          onAction={() => launchCommand({ name: "index", type: LaunchType.UserInitiated })}
        />
      )}
      <Action title="Choose Sites" icon={Icon.Gear} onAction={choose} />
      {!error && <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={reload} />}
    </ActionPanel>
  );
  const time = data?.time ?? Number(cache.get(`${key}:last`));
  const updated = time ? new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : undefined;
  const failure =
    error instanceof AccessError
      ? { title: "Access denied", subtitle: error.message }
      : error
        ? { title: "Couldn’t refresh", subtitle: updated ? `Last update at ${updated}` : "Retry from the action panel" }
        : undefined;
  return { result: error ? undefined : data?.result, isLoading, failure, actions, updated };
}
