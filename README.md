# Desert Pace

A public calendar of runs, rides, hikes and workouts across the Coachella Valley, at desertpace.com. Approved club leaders sign in with their email and post their own events, including repeating ones. The owner approves leaders and can remove anything.

Start with **SETUP.md**.

## What is in this folder

| File | Purpose |
|---|---|
| `index.html`, `styles.css`, `app.js` | The site. No build step: these files run as they are. |
| `config.js` | The only file you edit: your Supabase URL and public key. |
| `vendor/supabase.js` | The Supabase browser library (version 2.119.0), included so the site does not depend on a third-party CDN. |
| `supabase/01_schema.sql` | Creates the tables and the permission rules. Safe to run again. |
| `supabase/02_first_admin.sql` | Makes the first admin. Run once. |
| `.nojekyll` | Tells GitHub Pages to publish the files untouched. |

## How permissions work

- Anyone can read events. Nobody can read the leader list except admins (and each person's own row).
- A person can post only if their verified sign-in email is on the leader list and approved.
- Leaders can change and delete only their own events. Admins can change or delete any event.
- Posting is checked in the database, not just in the page, so it holds even if someone calls the database directly.
- Repeating events are stored once and expanded in the browser: weekly on chosen days, every other week, or monthly on the same weekday, with single dates that can be cancelled.

## Before it is connected

With `config.js` left empty, the site runs in demo mode with sample events, so you can look at it before the database exists.
