import {randomBytes} from 'node:crypto';
import {liveDb} from '../google-business/live-review-core';
import {encryptGoogleSecret} from '../google-business/token-vault';
import {createFacebookClient,facebookConfig,FacebookError,type FacebookClient} from './client';

type Sql=ReturnType<typeof liveDb>;
export const facebookFlowCookie='taprater_facebook_flow';
export class FacebookConnectError extends Error{constructor(message:string,public status=400){super(message);}}
const pageId=/^\d{5,25}$/;
/** Token encryption context: a token can only be decrypted for the location and Page it was saved for. */
export const tokenContext=(businessId:string,page:string)=>`facebook-page:${businessId}:${page}`;

function clientOrThrow(client?:FacebookClient){
 if(client)return client;
 const config=facebookConfig();
 if(!config)throw new FacebookConnectError('Facebook connection isn’t set up yet.',503);
 return createFacebookClient(config);
}

/** The location must belong to this signed-in customer, like the Google connection. */
export async function assertCustomerLocation(email:string,businessId:string,sql:Sql=liveDb()){
 const rows=await sql`SELECT b.id FROM businesses b JOIN customers c ON c.id=b.customer_id
  WHERE b.id=${businessId}::uuid AND lower(c.email)=${email.trim().toLowerCase()} AND c.account_status='active' AND b.status IS DISTINCT FROM 'marketing_removed'`;
 if(!rows.length)throw new FacebookConnectError('Choose a location from your account.',404);
}

/** What the Listings window shows: the connected Page, or the Pages to choose from after Facebook Login. */
export async function facebookStatus(email:string,businessId:string,sql:Sql=liveDb()){
 await assertCustomerLocation(email,businessId,sql);
 const [[page],choices]=await Promise.all([
  sql`SELECT page_id,page_name,page_link,sync_enabled,sync_status,last_read_at,last_pushed_at,last_error,detail FROM facebook_pages WHERE business_id=${businessId}::uuid`,
  sql`SELECT page_id AS id,page_name AS name,can_manage FROM facebook_page_choices WHERE business_id=${businessId}::uuid AND created_at>now()-interval '30 minutes' ORDER BY page_name`,
 ]);
 return {configured:Boolean(facebookConfig()),page:page||null,choices};
}

export function beginFacebook(client?:FacebookClient){
 const state=randomBytes(24).toString('base64url');
 return {state,authorizationUrl:clientOrThrow(client).authorizeUrl(state)};
}

/** After Facebook Login: keep the Pages this person can manage, for 30 minutes, until they pick one. */
export async function completeFacebook(email:string,businessId:string,code:string,deps:{client?:FacebookClient;sql?:Sql}={}){
 const sql=deps.sql||liveDb(),client=clientOrThrow(deps.client);
 await assertCustomerLocation(email,businessId,sql);
 if(!code||code.length>2048)throw new FacebookConnectError('Facebook didn’t return a sign-in code.');
 const pages=(await client.pages(await client.userToken(code))).filter(p=>pageId.test(String(p.id))&&p.access_token);
 await sql`DELETE FROM facebook_page_choices WHERE business_id=${businessId}::uuid OR created_at<now()-interval '30 minutes'`;
 for(const p of pages.slice(0,100)){
  await sql`INSERT INTO facebook_page_choices (business_id,page_id,page_name,page_token,can_manage)
   VALUES (${businessId}::uuid,${p.id},${String(p.name||'').slice(0,200)},${encryptGoogleSecret(p.access_token,tokenContext(businessId,p.id))},${(p.tasks||[]).includes('MANAGE')})
   ON CONFLICT (business_id,page_id) DO NOTHING`;
 }
 return {pages:pages.length};
}

/** Connect the chosen Page to the location. Sync starts on: the client connected it to keep it updated. */
export async function bindFacebookPage(email:string,businessId:string,page:string,sql:Sql=liveDb()){
 await assertCustomerLocation(email,businessId,sql);
 if(!pageId.test(page))throw new FacebookConnectError('Choose a Page from the list.');
 const [choice]=await sql`SELECT page_id,page_name,page_token,can_manage FROM facebook_page_choices
  WHERE business_id=${businessId}::uuid AND page_id=${page} AND created_at>now()-interval '30 minutes'`;
 if(!choice)throw new FacebookConnectError('That choice expired. Connect Facebook again.',410);
 if(!choice.can_manage)throw new FacebookConnectError('You need full control of this Page on Facebook to connect it.',403);
 try{
  await sql`INSERT INTO facebook_pages (business_id,page_id,page_name,page_token,connected_by,sync_enabled,sync_status)
   VALUES (${businessId}::uuid,${page},${choice.page_name},${choice.page_token},${email.trim().toLowerCase()},true,'connected')
   ON CONFLICT (business_id) DO UPDATE SET page_id=EXCLUDED.page_id,page_name=EXCLUDED.page_name,page_link='',page_token=EXCLUDED.page_token,connected_by=EXCLUDED.connected_by,
    sync_enabled=true,sync_status='connected',last_pushed_hash=NULL,last_error=NULL,last_error_at=NULL,detail=NULL,updated_at=now()`;
 }catch(e){
  if((e as {code?:string}).code==='23505')throw new FacebookConnectError('This Facebook Page is already connected to another location.',409);
  throw e;
 }
 await sql`DELETE FROM facebook_page_choices WHERE business_id=${businessId}::uuid`;
 return {connected:true};
}

/** Disconnect: the saved Page token is deleted. The Page itself is not changed. */
export async function disconnectFacebook(email:string,businessId:string,sql:Sql=liveDb()){
 await assertCustomerLocation(email,businessId,sql);
 await sql`DELETE FROM facebook_page_choices WHERE business_id=${businessId}::uuid`;
 await sql`DELETE FROM facebook_pages WHERE business_id=${businessId}::uuid`;
 return {disconnected:true};
}

export const facebookErrorMessage=(e:unknown)=>e instanceof FacebookConnectError?e.message:e instanceof FacebookError?'Facebook didn’t accept the request. Try connecting again.':'Could not complete the Facebook connection. Try again.';
