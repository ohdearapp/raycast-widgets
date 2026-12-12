# Oh Dear

[Oh Dear](https://ohdear.app) is website health monitoring for your entire site, not just the homepage.

Run **Search Monitors** to find sites by name, address, team, or tag. Outages appear first. Press Enter to open the most urgent issue or, if there are none, the monitor. Open **Check Reports** in the action panel for any other enabled check.

### Connect your account

Create a token on the [API tokens page](https://ohdear.app/user/api-tokens) for the monitors you want to see. Paste it into the extension’s **API Key** setting. Both commands and widgets share this setting. The extension only reads data. Add and remove monitors in Oh Dear.

### Widgets

Run **Manage Widgets** in Raycast and add either widget. Select a widget and open its action panel to **Choose Sites** or **Refresh**. You can also run **Choose Sites for Widgets** directly.

- **Open Issues** checks all your sites every minute. It shows up to 12 problems, with outages first. Select a team, sites, tags, or check types to narrow the list. Warnings are on by default and snoozed checks are hidden. Click an issue to open its report.
- **Response Times** refreshes every five minutes. Choose sites with uptime monitoring (HTTP, ping, or TCP) and a range of 1, 6, or 24 hours. The chart shows milliseconds. Orange means the latest reading exceeds your performance threshold. Blue means there's no active threshold.

Each widget saves its own choices locally. Sites matching any selected tag join your pinned sites automatically. Response Times shows pinned sites first, then fills the remaining slots with tagged sites, up to 12 charts. Changing the team clears the site and tag selections.
