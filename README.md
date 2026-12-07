# dsp-shared

Code that the **DSP Intranet**, **ESS** and **IMS** share, kept in ONE place, so a change here reaches both apps and nobody has to hunt for a second copy.

Today it holds these files (the first five are rules and logic, the rest are the pieces of the top bar that ESS and IMS share):

| File | What it does | Used by |
|---|---|---|
| `src/nameHelper.ts` | the name rules: skip prefixes (MOHD, MD, DR, SHRI ...), the call-name and the initials ("MOHD ANWAR ULLAH" is called Anwar, badge "AU") | the intranet (TopBar, HomepageNew) and ESS (`src/lib/mask.ts`) |
| `src/gateCodes.ts` | the one-time codes of the intranet's application buttons: make a code, keep only its SHA-256 for 60 seconds, redeem it ONCE (the store is each app's own) | ESS (`/api/gate`, `/enter`) and IMS (`app/api/gate`, `app/enter`) |
| `src/outsideAccounts.ts` | the logins that are not a DSP employee's: the two vendors' shared logins (`network.amc`, `biometric.amc`) and their roles, which may open IMS only and never the intranet, ESS or the intranet's buttons; and the retired department logins `telecom` and `etl`, which nobody may use (a DSP employee who works in Telecom or ETL is not one of them) | IMS (the password check and the gate), ESS (sign-in and gate) |
| `src/gateConfig.ts` | which web origin (the intranet's, `INTRANET_ORIGIN`) may ask an app for a code | the same two doors |
| `src/DateField.tsx` | a date field whose calendar button OPENS AND CLOSES the calendar (the browser's own icon only opens it): one React component, no Tailwind class and no icon library in it, so it looks right under any app; `className` dresses the input, `compact` is for small fields | the intranet (date tool, employee, circular and access-log panels) and ESS (medical bill). IMS's own pickers (MUI and the Radix one) already toggle |
| `src/ThemeToggle.tsx`, `src/theme.ts` | the light/dark button and the theme rules (cookie name, `resolveTheme`, the head script) | ESS and IMS, sign-in page and header |
| `src/AccountMenu.tsx`, `src/HeaderActions.tsx`, `src/UserAvatar.tsx` | the top-bar right end: [light/dark button][picture + name + menu]; the human-shaped icon is the default avatar, pressing it picks the person's own picture | IMS and ESS |
| `src/AvatarPicker.tsx`, `src/avatarPicture.ts`, `src/AvatarCropper.tsx`, `src/avatarCrop.ts` | choosing the person's picture with no look of its own (file chooser, then the "drag your photo into the round window" screen: drag, wheel, slider, arrow keys; saved to the server), its tested arithmetic | AccountMenu, the intranet's top bar, ESS's profile page |
| `src/queryRows.ts` | `rowsOf(result)`: the rows of a TypeORM `query()` answer in one shape (an UPDATE/DELETE answers `[rows, count]`; reading it as plain rows broke IMS's one-time code) | the gate code stores of ESS and IMS, ESS delegate revoke, intranet admin store, profilePictureRoute |
| `src/pictureGuard.ts`, `src/ImageGuard.tsx` | THE PICTURE PROTECTION of all three apps: no picture can be dragged, selected or saved, and nothing is printed or made into a PDF (print hides images, canvas, video, svg, object, embed and every background-image); `pictureGuard.ts` decides from `Sec-Fetch-Dest` whether a request may get a picture (a page showing it, yes; the address typed or opened in a new tab, 403), `ImageGuard` is the component mounted once in each root layout. A screenshot cannot be prevented by any website and is accepted | the layout and proxy/middleware of the three apps, every picture route (`profilePictureRoute`, news thumbnails, circular pages, announcement pages, employee photos) |
| `src/profilePicture.ts`, `src/profilePictureRoute.ts`, `src/sameOrigin.ts` | THE ONE PICTURE PER PERSON for all three apps: the checks (real JPEG/PNG/WebP, at most 200 KB) and the GET/POST/DELETE handlers over ONE row of `ess.profile_photo`; each app's `api` route only says who is signed in and how to reach the database. Needs ESS's `sql/22_ess_profile_photo_shared.sql` run once (IMS's database login) | the intranet (`/api/avatar`), ESS (`/api/profile/photo`), IMS (`/api/avatar`) |
| `src/PictureModal.tsx`, `src/pictureBox.ts` | THE WAY A PICTURE IS ENLARGED in any app: a click opens it in a modal above the screen (Radix, so it also opens from inside another dialog), as large as the screen allows and always in its own aspect ratio (`pictureBox.ts`: pure CSS from the picture's size, no measuring, follows every resize; a small picture at most `maxScale` = 2 times its size); a click on it again, a click outside, the cross or Escape closes it; the picture is a guarded picture (`data-photo`). Whatever is the picture (an `<img>`, with marks over it) goes in `children` and fills the box | IMS guides (`components/raise/guide/StepGallery.tsx`) |
| `src/loginSettle.tsx` | THE SLIGHT SETTLE OF A SIGN-IN PAGE WHEN IT ARRIVES: the text block and the card land with a small shake that dies away in about half a second (`loginSettleStyle()` on each part, `<LoginSettleStyle />` once; transform only, rem figures that can be tuned in one place, off under reduced motion). IMS had it by accident (fonts arriving after the first paint); now both pages have it as a property | IMS `app/login/page.tsx`, ESS `src/app/login/page.tsx` |
| `src/webpackFresh.cjs` | MAKES WEBPACK RE-READ dsp-shared ON EVERY BUILD: Next caches node_modules by package version, and this package keeps one version across commits, so a cached build (Vercel's, a dev server's `.next`) kept serving old shared code after the lock moved. `keepSharedFresh(config)` goes inside each app's `webpack:` hook in `next.config` | IMS `next.config.mjs`, ESS `next.config.js` |
| `src/DropdownMenu.tsx`, `src/Dialog.tsx`, `src/Button.tsx`, `src/cn.ts` | the one dropdown menu, dialog and button (Radix underneath) and the one class joiner | the pieces above, IMS |

## Changing something
1. Edit the file **here** (and nowhere else).
2. `npm test` (needs `npm install` once; it runs the name tests and the one-time-code tests).
3. Commit and push this repo.
4. In each app run `npm run shared:update` (it installs the newest commit of this repo). Then commit the app's changed `package-lock.json`.

The one thing still kept by hand: the intranet's SQL function `public.name_prefixes()` has its own copy of the prefix list; when a prefix is added here, add it there too.

## How an app uses it
```ts
import { getFriendlyFirstName, getInitials } from "dsp-shared/nameHelper";
```
The package ships TypeScript source, so the app's `next.config.js` lists it in `transpilePackages: ["dsp-shared"]`. `gateCodes` needs `luxon` in the app (it takes and gives Luxon DateTimes). The top-bar pieces need `lucide-react` in the app and the app's stylesheet must scan this package for Tailwind classes (`@source "../node_modules/dsp-shared/src";`). `DateField` needs only `react` (`import DateField from "dsp-shared/DateField";`).

This repo is public on purpose: it holds only the name rules, and a public repo installs on Vercel with no access token.
