import { Action, ActionPanel, Color, Widget } from "@raycast/api";
import { useWidget } from "../components/widget";
import { monitors } from "../api";
import { responseCharts, selectSites } from "../utils/widget-data";

export default function ResponseTimes() {
  const { result, isLoading, failure, actions } = useWidget("response-times", async (settings, signal) => {
    if (!settings.sites.length && !settings.tags.length) return null;
    const sites = await monitors(signal, settings.team);
    return responseCharts(selectSites(sites, settings), settings.hours, signal);
  });
  return (
    <Widget.Charts isLoading={isLoading} actions={actions}>
      <Widget.EmptyState
        title={failure?.title ?? (result ? "No matching sites" : "Choose sites")}
        subtitle={failure?.subtitle ?? "Select sites with uptime monitoring"}
      />
      {result?.charts.map((chart) => {
        const value = chart.points[chart.points.length - 1]?.value;
        const color =
          chart.threshold && value != null ? (value > chart.threshold ? Color.Orange : Color.Green) : Color.Blue;
        return (
          <Widget.Charts.Item
            key={chart.id}
            id={chart.id}
            title={chart.title}
            points={chart.points}
            start={result.start}
            end={result.end}
            min={0}
            color={color}
            accessories={[
              { text: `${result.hours}h` },
              { text: { value: value == null ? "No data" : `${value} ms`, color } },
            ]}
            actions={
              <ActionPanel>
                <Action.OpenInBrowser title="Open Uptime Report" url={chart.url} />
              </ActionPanel>
            }
          />
        );
      })}
    </Widget.Charts>
  );
}
