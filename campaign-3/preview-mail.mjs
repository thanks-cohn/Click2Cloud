import {licenseMail} from './supabase/functions/redown-v2/license-mail.mjs';
const mail = licenseMail({mode:'sandbox',senderAddress:'example@example.invalid',code:'PREVIEW-ONLY'});
process.stdout.write(mail.html.replace('cid:cluddy','data:image/png;base64,'+(mail.attachments?.[0].content||'')));
