# Changelog

## 1.0.3

### Settings lock
- New in General: lock the settings with a PIN or password, so switching blocking off takes a deliberate step.
  While locked, everything that would unblock something is disabled, in the toolbar popup and the settings page,
  and hovering it says so. Switching things on and adding sites and rules still work.
- Enter the PIN in General to unlock for as many minutes as you choose, or to remove the lock. Quitting Firefox
  locks it again.
- Help explains how to pair the lock with Firefox policies, so the extension can't be removed or disabled and also
  runs in private windows.

### Blocking
- Blocked feeds no longer flash into view while you navigate away from them on single-page sites (Reddit, TikTok
  and others). The old page's blocked content now stays hidden until the site replaces it.

## 1.0.2

### YouTube
- Shorts stay visible on channel pages when Shorts are blocked, so you can still browse a channel's Shorts. Opening
  one still follows your "When you open a Short" setting (by default, the regular player).
- New "Hide on channel pages" option under Shorts, off by default, to hide them there too.
- More Shorts cards are hidden on m.youtube.com.

### Settings
- Options that depend on another rule are shown nested under it, and only while that rule is on.

## 1.0.1

### Settings page
- Fixed the layout shifting on phones (Firefox for Android): the menu no longer spreads out or rewraps when you switch
  pages, the page no longer gets wider than the screen, text sizes stay consistent, and tapping a field doesn't zoom in.
- The live match count under each selector has room reserved, so the form doesn't jump when it appears.
- Open "More options" sections stay open when you add or remove a selector.
- Help tables scroll sideways on narrow screens instead of widening the page.

## 1.0.0

A complete rewrite.

### Blocking
- Blocking is now one stylesheet in place before the page is drawn, replacing the old selector engine. Feeds don't
  flash on load or while single-page sites switch pages, and nothing polls.
- Muting works from inside the page, so hidden, off-screen and detached players and Web Audio stay silent.
- YouTube: separate switches for the Home feed, Subscriptions (optional), related videos, end screens and Shorts.
  Blocked feeds disappear from the menu too, and Shorts open in the regular player by default.
- Reddit: the front-page sidebar is blocked as well.
- Twitter/X: rules rebuilt for X's anonymized markup, with fallbacks that block the entire Home or Explore page.
- TikTok: new Friends and Short dramas switches, and blocked feeds disappear from the menu without leaving gaps. The
  Following accounts list goes with the Following feed.

### Control
- The toolbar popup opens on the site you're on, with a switch for each feature.
- A new settings page lists every site and rule, built-in or yours, with an editor that shows live match counts
  from your open tab. Built-in rules and site addresses can be edited and reset.
- Block things on any website: add your own sites, and make rules with the element picker or by hand.
- Exceptions per site, e.g. `*.reddit.com` except `old.reddit.com`.
- Import and export of sites, rules and edits.
- A Help page with a quick start, the rule format and recipes.

### Under the hood
- Manifest V3, written in TypeScript, with built-in and user rules sharing one plain-data format.
