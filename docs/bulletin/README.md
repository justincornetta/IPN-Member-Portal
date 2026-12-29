# Community bulletin

Members post studies, research, opportunities and community news at `/dashboard/bulletin`. IPN leadership reads every post before it appears.

## How it works

1. A member writes a post and checks a preview. Studies need an ethics approval number.
2. The post waits for review, and Slack gets a message if `SLACK_BULLETIN_WEBHOOK_URL` is set.
3. An admin or superadmin opens the Review tab, then approves it or sends it back with a note.
4. An approved post goes on the bulletin and on Home. If broadcast is on, one email per member joins the existing queue, which sends up to 100 every five minutes.
5. The author gets an email either way. On a study, "I'm interested" gives the author the member's name and email.

Editing a post sends it back to review and takes it off the bulletin until it is approved again. Members are never emailed twice about the same post. Reported posts stay up and appear at the top of the Review tab. Posts leave the bulletin after their closing date.

If the emails can't be queued, the post is still published and the reviewer is told. If the tables are missing, the bulletin page says it couldn't load, and Home and What's new leave the bulletin out.

## Going live

1. Apply `supabase/migrations/20261225193000_community_bulletin.sql`.
2. Set `SLACK_BULLETIN_WEBHOOK_URL` if leadership wants Slack messages.
3. Set `BULLETIN_BROADCAST_ENABLED=true` when posts should be emailed to members. It is off by default. `MEMBER_NOTIFICATION_MODE` must also be `live`.

## Draft review guidelines

For IPN leadership to edit and agree before members can post.

- **Approve** posts that are useful to students and researchers in the field and say clearly who is behind them.
- **Studies:** check that the ethics approval number names a real review board, and that the post says who can join and how long it takes.
- **Send back** posts that are unclear, are missing a link or date, or make health claims without a source.
- **Decline** anything that offers, asks for or helps find substances, gives medical advice, or is only advertising.
- **Reports:** look at reported posts first. Take a post down if it breaks these rules, and say why in the note.

## Checking it locally

`npm run qa:member-experience`, then in another terminal `node qa/member-experience/bulletin.mjs http://127.0.0.1:4370 out/bulletin` (add `mobile` for phone size). It uses made-up members and sends nothing.
