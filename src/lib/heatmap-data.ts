import {z} from 'zod';

/** Grid sizes, point spacing and keywords per location (Semrush-style ranges, up to 15 × 15). */
export const GRID_SIZES=[3,5,7,9,11,13,15] as const;
export const GRID_SPACINGS_KM=[0.25,0.5,1,2,3,5] as const;
// 5 keywords per location, scanned weekly (owner decision 2026-12-01). The database allows up to 10 slots.
export const HEATMAP_KEYWORD_LIMIT=5;

export const gridSettingsSchema=z.object({
 keyword:z.string().trim().min(2).max(120).regex(/^[\p{L}\p{N}\s'’&.,-]+$/u,'Use a plain search phrase without search operators.').transform(v=>v.replace(/\s+/g,' ')),
 size:z.union([z.literal(3),z.literal(5),z.literal(7),z.literal(9),z.literal(11),z.literal(13),z.literal(15)]),
 spacingKm:z.union([z.literal(0.25),z.literal(0.5),z.literal(1),z.literal(2),z.literal(3),z.literal(5)]),
 language:z.enum(['en','es','fr','ar']),
}).strict();
export type GridSettings=z.infer<typeof gridSettingsSchema>;
export type GridPoint={index:number;row:number;column:number;latitude:number;longitude:number};
export type HeatmapAnchor={title:string;latitude:number;longitude:number;placeId:string;centerSource:'google_api'|'google_places'|'selected';synced_at:string};
export type HeatmapTrack=GridSettings&{id:string;version:number;active:boolean;updated_at:string};

/** Equally spaced north/east offsets projected onto a sphere, with a stable row-major index. */
export function buildGrid(latitude:number,longitude:number,size:number,spacingKm:number):GridPoint[]{
 if(!Number.isFinite(latitude)||Math.abs(latitude)>80||!Number.isFinite(longitude)||Math.abs(longitude)>180||!(GRID_SIZES as readonly number[]).includes(size)||!(GRID_SPACINGS_KM as readonly number[]).includes(spacingKm))throw new Error('Invalid map grid');
 const points:GridPoint[]=[],rad=Math.PI/180,lat=latitude*rad,lng=longitude*rad,half=(size-1)/2;
 for(let row=0;row<size;row++)for(let column=0;column<size;column++){
  const north=(half-row)*spacingKm,east=(column-half)*spacingKm,distance=Math.hypot(north,east)/6371.0088,bearing=Math.atan2(east,north);
  const phi=Math.asin(Math.sin(lat)*Math.cos(distance)+Math.cos(lat)*Math.sin(distance)*Math.cos(bearing));
  const lambda=lng+Math.atan2(Math.sin(bearing)*Math.sin(distance)*Math.cos(lat),Math.cos(distance)-Math.sin(lat)*Math.sin(phi));
  points.push({index:row*size+column,row,column,latitude:Number((phi/rad).toFixed(7)),longitude:Number((((lambda/rad+540)%360)-180).toFixed(7))});
 }
 return points;
}

/**
 * Places the grid on a street map, zoomed so the grid fills the map (like Semrush and Birdeye).
 * The zoom can fall between map tile levels: tiles are drawn at the level below and scaled up.
 */
export function mapLayout(points:GridPoint[],latitude:number,longitude:number,width=800,height=600){
 const world=(lat:number,lng:number)=>{const s=Math.sin(lat*Math.PI/180);return {x:(lng+180)/360,y:0.5-Math.log((1+s)/(1-s))/(4*Math.PI)};};
 const c=world(latitude,longitude);
 // Offsets from the center as a share of the world, wrapped across the date line.
 const offsets=points.map(p=>{const q=world(p.latitude,p.longitude);return {dx:((q.x-c.x+1.5)%1)-0.5,dy:q.y-c.y};});
 const spanX=Math.max(1e-9,...offsets.map(o=>Math.abs(o.dx))),spanY=Math.max(1e-9,...offsets.map(o=>Math.abs(o.dy)));
 const margin=56,fit=Math.min((width/2-margin)/(256*spanX),(height/2-margin)/(256*spanY));
 const zoom=Math.max(2,Math.min(17,Math.log2(fit))),tileZoom=Math.floor(zoom),size=256*2**(zoom-tileZoom),world_px=256*2**zoom;
 const left=c.x*world_px-width/2,top=c.y*world_px-height/2,count=2**tileZoom,tiles=[];
 for(let y=Math.floor(top/size);y<=Math.floor((top+height)/size);y++)for(let x=Math.floor(left/size);x<=Math.floor((left+width)/size);x++)if(y>=0&&y<count)tiles.push({x:((x%count)+count)%count,y,left:x*size-left,top:y*size-top,zoom:tileZoom,size});
 return {zoom,tiles,points:points.map((p,i)=>({...p,x:width/2+offsets[i].dx*world_px,y:height/2+offsets[i].dy*world_px}))};
}
