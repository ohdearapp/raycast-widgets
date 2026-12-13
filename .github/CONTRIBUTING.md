# Working on Oh Dear for Raycast

Develop and review changes in [ohdearapp/raycast-widgets](https://github.com/ohdearapp/raycast-widgets). Pushing to `main` runs CI. It doesn't publish to the Store.

Run `npm ci` and `npm run dev` to try the extension in Raycast.

## Publish a Store update

If [the original widget submission](https://github.com/raycast/extensions/pull/35024) is still open, finish that review first. Raycast's CLI uses `ext/ohdear` and can't update the manually created `oh-dear-widgets` branch.

1. Start from a clean, up-to-date checkout of `main`. Check that the README matches the release and add a `CHANGELOG.md` entry using `{PR_MERGE_DATE}`. Commit any changes.
2. Run `npm ci`, `npm test`, `npm run lint`, and `npm run build`. Try the distribution build in Raycast: check Response Times in both layouts, Open Issues with and without healthy monitors, and Search Monitors.
3. Run `npm run publish` from this repository and follow the GitHub sign-in prompt. The [Raycast CLI](https://developers.raycast.com/basics/publish-an-extension) manages the fork and submits the extension to `raycast/extensions`. Don't copy files into the fork by hand.
4. Open the PR the CLI links to. Check the diff, describe the changes and how to test them, and mark it ready for review. Raycast publishes the update when it merges the PR.

For review changes, commit here, rerun the checks, and run `npm run publish` again from the same checkout. The CLI updates its existing PR.

If the CLI reports upstream contributions, run `npx ray pull-contributions` from a clean checkout. Review the merge, resolve any conflicts, and push the merged changes here. Rerun the checks before publishing again.
