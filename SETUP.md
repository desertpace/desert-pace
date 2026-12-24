# Setup guide: Desert Pace (desertpace.com)

You do this once. Plan on about two hours in four short sittings. Nothing here needs coding. If a screen looks different from what is described, the buttons have usually just been renamed. Send me a screenshot and I will point to the right one.

**What you are setting up**

| Piece | What it does | Cost |
|---|---|---|
| GitHub | Holds the site files and puts the site on the web | Free |
| Supabase | The database, the leader list, and sign-in | Free |
| desertpace.com | Your web address, already bought at GoDaddy | Yearly renewal at GoDaddy |
| Resend | Sends the sign-in emails to your leaders | Free |

The site first goes live at a free GitHub address (like `yourname.github.io/desert-pace`). Sitting 2 moves it to desertpace.com.

**One email for everything.** Use the same email address when you sign up for GitHub, Supabase and Resend, and as your admin email below. A Gmail address is fine. A personal or dedicated Gmail is better than your work email, so the calendar never depends on a job account.

---

## Sitting 1: get it live and test it yourself (about 30 minutes)

### A. Create the database (Supabase)

1. Go to **supabase.com** and sign up. Signing in with your GitHub account is easiest, so make that GitHub account first at **github.com**.
2. Click **New project**. Name it `desert-pace`. Make up a database password and save it somewhere safe. Pick the region closest to California (West US). Click create and wait a minute or two.
3. In the left menu open **SQL Editor** and click **New query**.
4. Open the file `supabase/01_schema.sql` from this folder, copy everything in it, paste it into the query box, and click **Run**. You should see "Success".
5. Click **New query** again. Open `supabase/02_first_admin.sql`, copy it, paste it, and **change `PUT-YOUR-EMAIL-HERE@example.com` to the email you signed up to Supabase with** (inside the box in Supabase, not in the file). Click **Run**. This makes you the admin.
6. Open **Project Settings**, then **API**. Copy two things: the **Project URL**, and the **anon public** key (newer screens may call it the **publishable** key). Keep this page open.

### B. Connect the site to the database

1. Open `config.js` in this folder with any text editor (Notepad or TextEdit is fine).
2. Paste the Project URL between the quotes after `supabaseUrl:` and the key between the quotes after `supabaseAnonKey:`. Save the file.

That key is meant to be public. The database rules, not the key, keep your data safe.

### C. Put the site on the web (GitHub)

1. On github.com click **New repository**. Name it `desert-pace` and set it to **Public** (free web hosting needs a public repository). Create it.
2. Click **uploading an existing file**. Drag in everything from this folder: `index.html`, `app.js`, `styles.css`, `config.js`, `.nojekyll`, and the `vendor` and `supabase` folders. Click **Commit changes**.
3. Open the repository's **Settings**, then **Pages**. Under **Build and deployment**, set the source to **Deploy from a branch**, choose **main** and **/ (root)**, and save.
4. Wait about a minute and refresh. GitHub shows your site address, something like `https://yourname.github.io/desert-pace/`. Open it. You should see the calendar.

### D. Tell Supabase the site's address

1. Back in Supabase open **Authentication**, then **URL Configuration**.
2. Set **Site URL** to your site address from step C4, including the final `/`.
3. Under **Redirect URLs** add the same address. Save.

### E. Sign in as the admin

1. On your site click **Leader sign in**, enter your admin email from step A5, and click the button.
2. Open the email and click the link. You land back on the site signed in, with **Post an event**, **My events** and **Leaders** showing.

Supabase's built-in email only delivers to the email you signed up to Supabase with, so this is enough to test everything yourself. Post a few real events and try the week and month views on your phone.

---

## Sitting 2: move the site to desertpace.com (about 20 minutes, plus waiting)

Do the GitHub step first and GoDaddy second. GitHub warns that pointing a domain at GitHub before adding it there can let someone else claim it.

### A. Add the domain in GitHub

1. Open your repository's **Settings**, then **Pages**.
2. Under **Custom domain** type `desertpace.com` and click **Save**. GitHub will say it cannot find the DNS records yet. That is expected.

### B. Point GoDaddy at GitHub

1. In GoDaddy open **My Products**, find **desertpace.com**, and open its **DNS** page (sometimes called **Manage DNS**).
2. Find the existing **A** record with the name `@`. It usually says "Parked". Delete it.
3. Add four new **A** records. For each one, set the name to `@` and use one of these values:
   - `185.199.108.153`
   - `185.199.109.153`
   - `185.199.110.153`
   - `185.199.111.153`
4. Find the existing **CNAME** record named `www`. Change its value to `yourname.github.io` (your GitHub username, then `.github.io`). If there is no `www` record, add one.
5. Leave every other record alone. If GoDaddy shows **Forwarding** or a website builder switched on for the domain, turn it off.

### C. Wait, then switch on HTTPS

1. Go back to GitHub **Settings**, then **Pages**. GitHub re-checks the DNS on its own. This often takes a few minutes and can take a few hours.
2. When the check passes, tick **Enforce HTTPS**. The padlock certificate can take a while to appear. If the box is greyed out, try again later.
3. Open `https://desertpace.com`. You should see the calendar.

### D. Update Supabase

1. In Supabase open **Authentication**, then **URL Configuration**.
2. Change **Site URL** to `https://desertpace.com/`.
3. Under **Redirect URLs** add `https://desertpace.com/` and `https://www.desertpace.com/`. Keep the old GitHub address in the list too. Save.
4. On desertpace.com click **Leader sign in** and sign in as admin again to confirm the link brings you back to desertpace.com.

### E. Protect the domain (recommended, 5 minutes)

GitHub offers domain verification, which stops anyone else from using your domain with their own Pages site. In GitHub open your profile **Settings**, then **Pages**, click **Add a domain**, enter `desertpace.com`, and add the TXT record it shows to GoDaddy's DNS page.

---

## Sitting 3: let your leaders sign in (about 30 minutes)

Supabase's built-in email sends only to the project team and only about 2 an hour. Supabase says to use your own email sender for anything beyond testing. Pick one option.

### Which email do I need?

- **Your admin email:** any inbox you can open. A Gmail is fine.
- **The "from" address on sign-in emails:** an address at your own domain, such as `login@desertpace.com`. It does not need an inbox. A Gmail address cannot work here, because the email service has to verify the domain by DNS and only the owner of a domain can do that.
- **A public contact address** such as `hello@desertpace.com` is optional. GoDaddy no longer includes free email forwarding with new domains, so skip it for now. A dedicated Gmail (for example `desertpacecalendar@gmail.com`) does the same job. Put it in the sign-in email text so leaders know where to write.

### Option A: Resend, a free email sender (recommended)

Free plan: 3,000 emails a month and 100 a day, which is plenty for sign-in links.

1. Sign up at **resend.com** with your one email.
2. Open **Domains**, add `desertpace.com`, and Resend shows a short list of DNS records.
3. In GoDaddy's DNS page add each record exactly as shown. GoDaddy adds `.desertpace.com` to the name for you, so type only the part before it. These records only affect email, not the website. Back in Resend click **Verify** and wait for the domain to show as verified.
4. In Resend create an **API key** and copy it.
5. In Supabase find **SMTP Settings** (under **Authentication**, or **Project Settings** on some screens) and turn on custom SMTP. Use host `smtp.resend.com`, port `465`, username `resend`, password = your API key, sender address `login@desertpace.com`, and sender name `Desert Pace`. Save.
6. Sign out and sign in as admin again to confirm the email arrives, and check that it is not in spam.

### Option B: Google sign-in (no email sender needed)

Leaders tap "Continue with Google." This needs a Google Cloud OAuth client, which has more steps than Option A. I can walk you through it live.

1. In Supabase open **Authentication**, then **Providers**, turn on **Google**, and follow the on-screen steps to create the Google client ID and secret.
2. In `config.js` change `enableGoogle: false` to `enableGoogle: true` and upload the file again to GitHub.

---

## Sitting 4: add your leaders

1. Sign in, open the **Leaders** tab, and fill in the **Add a leader** form with each leader's email, name and club. Tap **Add leader**.
2. Start with two or three leaders. Tell each to open desertpace.com, tap **Leader sign in**, and use that exact email. Ask them to post one real event and tell you what was confusing.
3. If someone signs in with an email that is not on your list, they see a message that it is not approved. They can still browse the calendar, and they cannot post.
4. When the first group is comfortable, add the rest.

**Day to day**

- **Pause** turns a leader's access off without deleting anything. **Approve** turns it back on.
- **Remove** takes the leader off the list. Their events stay on the calendar until you remove them.
- To remove an event, open it on the calendar and tap **Remove from calendar**.
- Leaders can edit, delete and cancel single dates on their own events only.

---

## Good to know

- **Renew desertpace.com.** If the domain lapses, the site goes dark. Turn on auto-renew at GoDaddy and check the renewal price, which can be higher than the first-year price.
- Supabase free projects pause after a week with no activity. A calendar people visit should stay awake. If it ever pauses, open the Supabase dashboard and click **Restore**.
- The site loads up to 1,000 event listings. A repeating event counts as one listing.
- Each leader can have up to 500 listings.
- Nothing sensitive is in the public files. The leader list and emails live only in Supabase, and the public cannot read them.
- Until the first real event is posted, the site shows clearly labeled sample events. Before `config.js` is filled in, it shows a "Demo mode" banner.
