# Roadmap

Open ideas, roughly in order. The principles stay the same: Firefox only, no network requests, rules as data, and
JavaScript only where CSS can't do the job.

## Verify
- TikTok muting while logged in, and the Friends rule.
- X: the Explore tab row (matched by its `/explore/tabs/` links) and “Discover more” under posts.
- Instagram in general.

## Next
- **Redirect rules**: send a page somewhere else, e.g. X Home → Following, or Reddit's front page → a subreddit.
  This is the one kind of rule the current format can't express.
- **Highlight from the editor**: outline what a selector matches on the open tab, next to the live count.
- **Pick into an existing rule**: start the picker from a rule and add the result as another selector.
- **Publish** on addons.mozilla.org.

## Maybe
- Cancel media downloads on muted pages to save bandwidth (`webRequest` blocking still works in Firefox MV3).
  Needs each site's media URL patterns, checked on logged-in sessions.
