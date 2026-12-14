import {useMemo} from 'react';
type Measurement={state:string;rank:number|null};
export function summarizeHeatmapRanks<T extends Measurement>(measurements:T[]){
 const completed=measurements.filter(point=>point.state==='complete');
 const found=completed.filter(point=>point.rank!==null);
 const share=(min:number,max:number)=>completed.length?`${(completed.filter(point=>point.rank!==null&&point.rank>=min&&point.rank<=max).length/completed.length*100).toFixed(0)}%`:'—';
 return {completed,found,share};
}
/** Background scans send 100 points every 15 minutes; results come back on the following run. */
export const HEATMAP_POINTS_PER_RUN=100;
const waiting=['queued','pending','submitting'];
/** Progress of one scan: points done for the selected keyword, and a rough time until every keyword finishes. */
export function scanProgress(points:{trackId:string;state:string}[],trackId:string,now=new Date(),scan:{startedAt?:string|null;capped?:boolean}={}){
 const mine=points.filter(p=>p.trackId===trackId),done=mine.filter(p=>!waiting.includes(p.state)).length;
 const queued=points.filter(p=>p.state==='queued').length,inFlight=points.some(p=>p.state==='pending'||p.state==='submitting');
 // Queued points with nothing at the provider are not moving: this month's scan points are used up, or nothing was
 // sent for two hours (a whole scan normally goes out within an hour). Say it stopped instead of counting down.
 const started=scan.startedAt?Date.parse(scan.startedAt):NaN;
 const stalled=queued>0&&!inFlight&&(Boolean(scan.capped)||now.getTime()-started>2*3600_000);
 const unsent=stalled?mine.filter(p=>p.state==='queued').length:0;
 if(stalled)return {done,total:mine.length,active:false,minutesLeft:0,stalled,unsent};
 const active=points.some(p=>waiting.includes(p.state));
 // Runs at :00, :15, :30, :45. Queued points need one run each per 100 to be sent, plus one more run to collect.
 const runs=Math.ceil(queued/HEATMAP_POINTS_PER_RUN)+(queued||inFlight?1:0);
 const toNextRun=15-(now.getMinutes()%15);
 const minutesLeft=active?toNextRun+Math.max(0,runs-1)*15:0;
 return {done,total:mine.length,active,minutesLeft,stalled,unsent};
}
export function useHeatmapRankStats<T extends Measurement,U extends Measurement>(measurements:T[],displayMeasurements:U[]){
 const targetAverage=useMemo(()=>{const ranks=measurements.filter(point=>point.state==='complete'&&point.rank!==null);return ranks.length?(ranks.reduce((sum,point)=>sum+(point.rank||0),0)/ranks.length).toFixed(1):'—';},[measurements]);
 const summary=useMemo(()=>summarizeHeatmapRanks(displayMeasurements),[displayMeasurements]);
 return {targetAverage,...summary};
}

export function createHeatmapPointDisplay<T extends Measurement & {count?:number|null}>(index:Map<number,T>){
 const measurement=(point:number)=>index.get(point);
 const label=(index:number)=>{const p=measurement(index);return !p?'Not scanned':p.state==='complete'?(p.rank?`Rank ${p.rank}`:`Not found among ${p.count??0} returned results`):p.state==='error'||p.state==='uncertain'?'Scan needs attention':p.state==='queued'?'Queued':'Processing';};
 // Points not finished yet are light gray, so a scan in progress doesn't look like a dark, broken map.
 const color=(index:number)=>{const p=measurement(index);return p?.state==='error'||p?.state==='uncertain'?'#94a3b8':p?.state!=='complete'?'#e2e8f0':p.rank===null?'#dc2626':p.rank<=3?'#047857':p.rank<=10?'#ca8a04':'#ea580c';};

 return {measurement,label,color};
}
