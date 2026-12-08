# Email order delivery setup

Order emails are sent by the Cloudflare Worker through Resend. The API key is
stored as a Worker secret and is never included in the website JavaScript.

1. In Resend, add and verify `bkparfume.site` as a sending domain. Add the
   provided DNS records at the domain's current DNS provider.
2. Create a Resend API key with permission to send emails.
3. In the GitHub repository, open **Settings → Secrets and variables →
   Actions** and add a repository secret named `RESEND_API_KEY`.
4. Run **Actions → Deploy Cloudflare Order Worker → Run workflow** to install
   the secret and deploy the Worker.
5. Submit a test order and confirm it arrives at `bkparfume@ukr.net`.

The sender address is `orders@bkparfume.site`. Do not put the API key in source
files or send it in chat.
