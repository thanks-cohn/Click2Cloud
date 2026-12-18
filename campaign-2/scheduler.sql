-- Requires pg_cron, pg_net and Vault. Run once after secret setup.
select cron.schedule('redown-v2-expiry','* * * * *',
 $$delete from licensing.mail where expires<=clock_timestamp()$$);
select cron.schedule('redown-v2-mail','* * * * *',
 $$select net.http_post(
 url:=(select issuer from licensing.origin)||'/mail',
 headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='redown_v2_worker')),
 body:='{}'::jsonb,timeout_milliseconds:=60000)$$);
