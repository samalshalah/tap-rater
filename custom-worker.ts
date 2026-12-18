import {neon} from '@neondatabase/serverless';
import {observeWorker} from './src/lib/worker-observation';
import { getCanonicalRedirectUrl } from "./src/lib/canonical-request";
import { getLegacyPublicAssetUrl } from "./src/lib/legacy-public-assets";
import { runMediaBackupBatch } from "./src/lib/media-recovery";
import { cachedPublicDocument } from "./src/lib/public-document-cache";

// @ts-expect-error The OpenNext Worker is generated after the application build.
import openNextWorker from "./.open-next/worker.js";

export default {
  async scheduled(
    _controller: ScheduledController,
    env: CloudflareEnv,
    context: unknown,
  ) {
    const sql=neon(env.DATABASE_URL);
    const invoke=async(name:string,path:string)=>{
      try {
        await observeWorker(name,async()=>{
          const response=await openNextWorker.fetch(new Request(`https://taprater.com/api/internal/${path}`,{
            method:'POST',headers:{'x-internal-secret':env.ADMIN_SESSION_SECRET},
          }),env,context);
          if(!response.ok)throw new Error(`Worker HTTP ${response.status}`);
          return response.json();
        },sql);
      }catch { console.warn(`${name} worker unavailable`); }
    };
    await invoke('reviews','google-reviews');
    await invoke('review-emails','review-notifications');
    // Phone app alerts: idle until the push tables exist (supabase/2026-12-18-mobile-push.sql).
    await invoke('mobile-push','mobile-push');
    // Alert delivery runs independently of scans and publishing.
    try {await observeWorker('client-alerts',async()=>{const response=await openNextWorker.fetch(new Request('https://taprater.com/api/internal/client-failures',{
      method:'POST',headers:{'x-internal-secret':env.ADMIN_SESSION_SECRET,'Content-Type':'application/json'},body:JSON.stringify({action:'drain'}),
    }),env,context);if(!response.ok)throw new Error('Client failure monitor unavailable');return response.json();},sql);}catch{console.warn('Client failure alerts unavailable');}
    if(new Date(_controller.scheduledTime).getUTCMinutes()%15!==0)return;
    // Expire only anonymous preview copies. Never revoke a shared Google grant.
    try{
      await sql`DELETE FROM google_business_connections g USING reviews_purchase_previews p WHERE g.owner='reviews-preview:'||p.id::text AND p.expires_at<now() AND NOT EXISTS(SELECT 1 FROM google_review_links l WHERE l.owner=g.owner)`;
      await sql`DELETE FROM reviews_purchase_previews WHERE expires_at<now() AND purchase_attempt IS NULL`;
    }catch{console.warn('Reviews preview expiry unavailable');}
    await invoke('analytics','analytics');
    await invoke('reminders','checkout-reminders');
    await invoke('sample-drafts','review-auto-drafts');
    await invoke('heatmap','heatmap-scans');
    // Apple Business: returns at once until the Apple keys are set (docs/apple-business.md).
    await invoke('apple-business','apple-business');
    // Facebook Pages: returns at once until the Facebook app settings are set (docs/facebook-pages.md).
    await invoke('facebook-pages','facebook-pages');
    // Post briefs: monthly rescan of each location's website for the AI post writer (docs/post-briefs.md).
    await invoke('post-briefs','post-briefs');
    // AI post agent: approves drafts whose 48 hours are up and writes the next two weeks of drafts (docs/post-briefs.md).
    await invoke('post-agent','post-agent');
    try {
      await observeWorker('backup',async()=>{
        const state=await runMediaBackupBatch(env.PRODUCT_MEDIA_BUCKET,env.RECOVERY_BACKUPS);
        return {completed:Boolean(state.completedAt),objects:state.objects,bytes:state.bytes};
      },sql);
    }catch {console.warn('Media backup unavailable');}
  },

  async fetch(request: Request, env: CloudflareEnv, context: unknown) {
    const redirectUrl = getCanonicalRedirectUrl(request);
    if (redirectUrl) {
      return new Response(null, {
        status: 308,
        headers: { Location: redirectUrl.toString() },
      });
    }

    // OpenNext does not re-enter Cloudflare's static asset lookup after a Next rewrite.
    const assetUrl = getLegacyPublicAssetUrl(request);
    if (assetUrl && env.ASSETS) {
      return env.ASSETS.fetch(assetUrl.toString(), {
        method: request.method,
        headers: Object.fromEntries(request.headers),
      });
    }

    const url=new URL(request.url);
    const observed=(/^(?:\/account|\/api\/(?:account|activate|checkout|forms|landing-pages|media|setup|site))(?:\/|$)/.test(url.pathname))&&url.pathname!=='/api/account/client-failures';
    const report=(status:number)=>{
      if(!observed||status<400)return;
      let businessId:string|null=null;
      try {const ref=new URL(request.headers.get('referer')||request.url);if(ref.origin===url.origin)businessId=ref.searchParams.get('location');}catch{}
      const work=openNextWorker.fetch(new Request('https://taprater.com/api/internal/client-failures',{
        method:'POST',headers:{'x-internal-secret':env.ADMIN_SESSION_SECRET,'Content-Type':'application/json',cookie:request.headers.get('cookie')||''},
        body:JSON.stringify({path:url.pathname,status,businessId}),
      }),env,context).then((response:Response)=>{if(!response.ok)console.warn('Client failure recording unavailable');}).catch(()=>console.warn('Client failure recording unavailable'));
      (context as {waitUntil(promise:Promise<unknown>):void}).waitUntil(work);
    };
    const bucket = env.NEXT_INC_CACHE_R2_BUCKET;
    const sharedDocuments = bucket ? {
      get: async (key: string) => {
        const object = await bucket.get(key);
        return object ? { body: await object.arrayBuffer(), customMetadata: object.customMetadata } : null;
      },
      put: (key: string, body: ArrayBuffer, options: { customMetadata: Record<string, string> }) => bucket.put(key, body, options),
    } : undefined;
    try{const response=await cachedPublicDocument(request, env.CF_VERSION_METADATA.id, (caches as CacheStorage & { default: Cache }).default,
      () => openNextWorker.fetch(request,env,context),
      work => (context as {waitUntil(promise:Promise<unknown>):void}).waitUntil(work), sharedDocuments);report(response.status);return response;}
    catch(error){report(500);throw error;}
  },
};

// @ts-expect-error These OpenNext exports are generated after the application build.
export { BucketCachePurge, DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";
