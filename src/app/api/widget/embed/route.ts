import {widgetLoaderScript} from '@/lib/review-widget';
/** The script businesses paste with their widget snippet. */
export function GET(){
 return new Response(widgetLoaderScript(),{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'public, max-age=3600','Access-Control-Allow-Origin':'*','X-Content-Type-Options':'nosniff'}});
}
