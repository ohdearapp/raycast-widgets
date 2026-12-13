# Oh Dear

[Oh Dear](https://ohdear.app) is website health monitoring for your entire site, not just the homepage.

Run **Search Monitors** to find sites by name, address, or tag. Outages appear first. Press Enter to open the most urgent issue or, if there are none, the monitor. Open **Check Reports** in the action panel for any other enabled check.

### Connect your account

Run **Search Monitors** or **Choose Sites for Widgets**. Sign in to Oh Dear in your browser, choose a team, and approve read-only access. Both commands and widgets use this connection. Raycast stores your OAuth tokens securely and the extension refreshes them automatically.

To switch teams, log out of Oh Dear in the extension’s Raycast settings and connect again. If you start with a widget, open its action panel and choose **Connect to Oh Dear**.

### Widgets

Run **Manage Widgets** in Raycast and add either widget. Select a widget and open its action panel to **Choose Sites** or **Refresh**. You can also run **Choose Sites for Widgets** directly.

- **Open Issues** checks all your sites every minute. It shows up to 12 problems, with outages first. Select sites, tags, or check types to narrow the list. Warnings are on by default and snoozed checks are hidden. Click an issue to open its report.
- **Response Times** refreshes every five minutes. Choose sites with uptime monitoring (HTTP, ping, or TCP) and a range of 1, 6, or 24 hours. Green means the site is up. Orange means it's up but slower than your performance threshold. If a site goes down, the widget shows “Down” in red and keeps the chart visible. Grey means the uptime result is pending or unknown.

Each widget saves its choices locally for that connection. Sites matching any selected tag join your pinned sites automatically. Response Times shows pinned sites first, then fills the remaining slots with tagged sites, up to 12 charts.
