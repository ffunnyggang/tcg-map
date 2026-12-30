select cron.schedule('trade-beta-chat-retention','*/10 * * * *',$job$
delete from metamon_lounge_internal.trade_chat_messages where sent_at<now()-interval '10 minutes';
delete from metamon_lounge_internal.trade_chat_reports where created_at<now()-interval '30 days';
delete from metamon_lounge_internal.trade_chat_notice where expires_at<now()-interval '1 hour';
$job$);