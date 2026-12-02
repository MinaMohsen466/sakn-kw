-- Chat: reminders posted inside the app, replies, and any emoji as a reaction.
alter table public.chat_messages drop constraint if exists chat_messages_kind_check;
alter table public.chat_messages add constraint chat_messages_kind_check check (kind in ('text', 'image', 'file', 'poll', 'reminder'));
alter table public.chat_messages add column if not exists link text check (link is null or link ~ '^/[a-z0-9/_-]{0,40}$');
alter table public.chat_messages add column if not exists reply_to uuid references public.chat_messages(id) on delete set null;
alter table public.chat_reactions drop constraint if exists chat_reactions_emoji_check;
alter table public.chat_reactions add constraint chat_reactions_emoji_check check (char_length(emoji) between 1 and 16 and emoji !~ '[[:alnum:][:space:]<>"''&]');
