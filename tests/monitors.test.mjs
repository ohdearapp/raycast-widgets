import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));

// Run the real TypeScript modules with Raycast's native UI and network boundary stubbed.
function loadSource(name, mocks) {
  const filename = resolve(root, name);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2021,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
    fileName: filename,
  });
  const module = { exports: {} };
  const nativeRequire = createRequire(filename);
  const require = (request) => {
    if (Object.hasOwn(mocks, request)) return mocks[request];
    if (request.startsWith(".")) {
      const target = resolve(dirname(filename), request);
      const source = [target, `${target}.ts`, `${target}.tsx`].find((path) => existsSync(path));
      return loadSource(source, mocks);
    }
    return nativeRequire(request);
  };
  new Function("require", "module", "exports", outputText)(require, module, module.exports);
  return module.exports;
}

const nativeApi = {
  getPreferenceValues: () => ({ apiKey: "test-key" }),
  Color: {},
  Icon: {},
};

const jsx = (type, props) => ({ type, props });
const jsxRuntime = { jsx, jsxs: jsx };
function nodes(node) {
  if (!node || typeof node !== "object") return [];
  return [
    node,
    ...Object.values(node.props ?? {})
      .flat(Infinity)
      .flatMap(nodes),
  ];
}

const defaultSettings = { team: "", sites: [], tags: [], warnings: true, snoozed: false, checks: [], hours: "1" };
const uptime = { id: 1, type: "uptime", enabled: true, label: "Uptime", latest_run_result: "failed", summary: "Down" };
const site = { id: 5, team_id: 2, type: "http", label: "example.com", checks: [uptime], tags: ["production"] };
const widgetData = loadSource("src/utils/widget-data.ts", { "@raycast/api": nativeApi, "@raycast/utils": {} });
const client = loadSource("src/api.ts", { "@raycast/api": nativeApi });

test("a rejected key prompts the user to update access instead of showing an empty monitor list", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 401 }));
  await assert.rejects(client.monitors(AbortSignal.timeout(1000)), client.AccessError);
});

test("search ranks outages first, includes tag keywords and opens the failing report", () => {
  const data = {
    teams: [{ id: 2, name: "Studio" }],
    sites: [
      { ...site, id: 6, label: "a.example", checks: [{ ...uptime, latest_run_result: "succeeded" }] },
      { ...site, id: 7, label: "b.example", checks: [{ ...uptime, type: "cron", label: "Scheduled tasks" }] },
      site,
    ],
  };
  let filter = "all";
  const search = loadSource("src/index.tsx", {
    "@raycast/api": {
      ...nativeApi,
      Keyboard: { Shortcut: { Common: {} } },
      Action: { OpenInBrowser: "Open" },
      ActionPanel: {},
      List: { Item: "Monitor", Dropdown: {} },
    },
    "react/jsx-runtime": jsxRuntime,
    react: {
      useState: () => [
        filter,
        (value) => {
          filter = value;
        },
      ],
    },
    "@raycast/utils": { usePromise: () => ({ data }) },
  }).default;
  const rows = () => nodes(search()).filter((node) => node.type === "Monitor");
  assert.deepEqual(
    rows().map((node) => node.props.id),
    ["5", "7", "6"],
  );
  assert.ok(rows()[0].props.keywords.includes("production"));
  assert.match(nodes(rows()[1]).find((node) => node.type === "Open").props.url, /scheduled-tasks\/list$/);
  search().props.searchBarAccessory.props.onChange("issues");
  assert.deepEqual(
    rows().map((node) => node.props.id),
    ["5", "7"],
  );
});

test("site pins keep their order and tags include new sites once within the chosen team", () => {
  const settings = { ...defaultSettings, team: "2", sites: ["8", "5"], tags: ["production"] };
  const all = [site, { ...site, id: 6 }, { ...site, id: 7, team_id: 4 }, { ...site, id: 8, tags: [] }];
  assert.deepEqual(
    widgetData.selectSites(all, settings).map((s) => s.id),
    [8, 5, 6],
  );
  assert.deepEqual(widgetData.selectSites(all, { ...defaultSettings, sites: ["42"] }), []);
});

test("open issues prioritizes outages, links to check reports and respects exclusions", () => {
  const checks = [
    { ...uptime, id: 2, type: "dns", latest_run_result: "warning" },
    { ...uptime, id: 3, type: "cron" },
    { ...uptime, id: 4, enabled: false },
    { ...uptime, id: 5, active_snooze: { id: 7 } },
    uptime,
  ];
  const { issues } = widgetData.issueList([{ ...site, checks }], defaultSettings);
  assert.deepEqual(
    issues.map((i) => i.id),
    ["1", "3", "2"],
  );
  assert.match(issues[1].url, /\/monitors\/5\/check\/scheduled-tasks\/list$/);
  const filtered = widgetData.issueList([{ ...site, checks }], {
    ...defaultSettings,
    checks: ["uptime"],
    snoozed: true,
  });
  assert.deepEqual(
    filtered.issues.map((i) => i.id),
    ["5", "1"],
  );
});

test("only completed, successful checks give an all-clear", () => {
  const title = (check) =>
    widgetData.issueList([{ ...site, checks: [{ ...uptime, ...check }] }], { ...defaultSettings, warnings: false })
      .title;
  assert.equal(title({ latest_run_result: "succeeded" }), "All checks passed");
  for (const check of [
    { enabled: false },
    { latest_run_result: null },
    { latest_run_result: "warning" },
    { active_snooze: {} },
  ]) {
    assert.notEqual(title(check), "All checks passed");
  }
});

test("monitor loading includes later pages and rejects incomplete results", async (t) => {
  const pages = [];
  let fail = false;
  t.mock.method(globalThis, "fetch", async (url) => {
    const params = new URL(url).searchParams;
    assert.equal(params.get("filter[team_id]"), "2");
    const page = Number(params.get("page[number]"));
    pages.push(page);
    if (fail && page === 2) return new Response("Unavailable", { status: 503 });
    return Response.json({ data: [{ ...site, id: page }], links: { next: page === 1 ? "next" : null } });
  });
  const monitors = await client.monitors(AbortSignal.timeout(1000), "2");
  assert.deepEqual(
    monitors.map((s) => s.id),
    [1, 2],
  );
  assert.deepEqual(pages, [1, 2]);
  fail = true;
  await assert.rejects(client.monitors(AbortSignal.timeout(1000), "2"), /503/);
});

test("charts use UTC ranges, keep gaps and convert only HTTP seconds to milliseconds", async (t) => {
  t.mock.method(Date, "now", () => Date.parse("2026-12-12T12:00:00Z"));
  const paths = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    paths.push(url);
    const metric = url.includes("http-uptime")
      ? { total_time_in_seconds: 0.1289 }
      : url.includes("tcp-uptime")
        ? { time_to_connect_in_ms: 32 }
        : { average_time_in_ms: 6 };
    return Response.json({
      data: [
        { date: "2026-12-12 11:58:00", ...metric },
        { date: "2026-12-12 11:57:00", total_time_in_seconds: null },
      ],
    });
  });
  const sites = [
    site,
    { ...site, type: "tcp", id: 6 },
    { ...site, type: "ping", id: 7 },
    { ...site, type: "ai", id: 8 },
  ];
  const { charts } = await widgetData.responseCharts(sites, "6", AbortSignal.timeout(1000));
  assert.deepEqual(
    charts.map((c) => c.points.map((p) => p.value)),
    [
      [null, 129],
      [null, 32],
      [null, 6],
    ],
  );
  assert.match(paths[0], /filter\[start\]=20261212060000&filter\[end\]=20261212120000&filter\[group_by\]=minute/);
  await widgetData.responseCharts([site], "24", AbortSignal.timeout(1000));
  assert.match(paths.at(-1), /20261211120000.*group_by\]=hour/);
});

test("Choose Sites saves independent filters and the widgets read them on launch", async (t) => {
  const storage = new Map();
  const api = {
    ...nativeApi,
    LocalStorage: { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    Cache: class extends Map {
      constructor() {
        super();
      }
    },
    Form: { Dropdown: { Item: "Option" }, TagPicker: { Item: "Token" }, Checkbox: "Checkbox" },
    Action: { SubmitForm: "Submit", OpenInBrowser: "Open" },
    Widget: { List: { Layout: { Rows: "rows" }, Item: "Issue" }, Charts: { Item: "Chart" }, EmptyState: "Empty" },
    popToRoot() {},
    showToast() {},
    Toast: { Style: {} },
  };
  let draft, pending, data;
  const mocks = {
    "@raycast/api": api,
    "react/jsx-runtime": jsxRuntime,
    react: {
      useState: (initial) => [
        draft ?? initial,
        (value) => {
          draft = value;
        },
      ],
      useEffect() {},
    },
    "@raycast/utils": {
      usePromise(fn, args) {
        if (!data) pending = fn(...args);
        return { data, isLoading: !data };
      },
    },
  };
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(url);
    if (url.endsWith("/me")) return Response.json({ teams: [{ id: 2, name: "Example" }] });
    if (url.includes("uptime-metrics")) return Response.json({ data: [] });
    return Response.json({ data: [site, { ...site, id: 9, label: "other.example", tags: [] }], links: { next: null } });
  });
  const choose = loadSource("src/choose-sites.tsx", mocks).default;
  for (const widget of ["open-issues", "response-times"]) {
    data = draft = undefined;
    const picker = choose({ launchContext: { widget } });
    picker.type(picker.props);
    data = await pending;
    const form = picker.type(picker.props);
    const fields = () => nodes(form.type(form.props));
    const change = (id, value) =>
      fields()
        .find((node) => node.props?.id === id)
        .props.onChange(value);
    if (widget === "open-issues") change("tags", ["production"]);
    else {
      change("sites", ["9"]);
      change("hours", "24");
    }
    await fields()
      .find((node) => node.type === "Submit")
      .props.onSubmit();
  }
  assert.equal(storage.size, 2);
  async function render(name) {
    data = undefined;
    const component = loadSource(`src/widgets/${name}.tsx`, mocks).default;
    assert.equal(component().props.isLoading, true);
    data = await pending;
    return nodes(component());
  }
  const issues = await render("open-issues");
  assert.deepEqual(
    issues.filter((node) => node.type === "Issue").map((node) => node.props.title),
    ["example.com"],
  );
  const charts = await render("response-times");
  assert.deepEqual(
    charts.filter((node) => node.type === "Chart").map((node) => node.props.title),
    ["other.example"],
  );
  assert.match(calls.at(-1), /\/9\/http-uptime-metrics.*group_by\]=hour/);
});
