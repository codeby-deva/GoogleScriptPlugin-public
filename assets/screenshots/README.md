# Listing images

`assets/logo.svg` is the committed icon. It is a square 128 by 128 mark with a square `viewBox`, which meets the OpenAI icon rule of a square `viewBox` of at least 48 by 48. Cursor accepts this relative SVG path.

Do not commit a screenshot of a real Gmail account. Capture these yourself before a listing that requires photos, then replace this note with the files:

| File | What to capture |
| --- | --- |
| `assets/screenshots/consent.png` | The one Google approval screen for a script that asks only for `gmail.modify`, with the account name cropped or covered |
| `assets/screenshots/result.png` | An agent reply that shows a `run_function` count from a mailbox you are willing to show |

Keep each file a PNG, JPEG, or WebP under 5 MiB. Claude's directory review holds other binary types, including PDF and ZIP, for a reviewer.
