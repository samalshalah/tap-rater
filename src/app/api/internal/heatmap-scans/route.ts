import {timingSafeEqual} from 'node:crypto';
import {NextResponse} from 'next/server';
import {runHeatmapMaintenance} from '@/lib/heatmap-scans';
import {runAiVisibilityMaintenance} from '@/lib/ai-visibility';
export async function POST(request:Request){
 const expected=process.env.ADMIN_SESSION_SECRET,received=request.headers.get('x-internal-secret');
 if(!expected||!received||Buffer.byteLength(expected)!==Buffer.byteLength(received)||!timingSafeEqual(Buffer.from(expected),Buffer.from(received)))return NextResponse.json({error:'Unauthorized'},{status:401});
 const heatmap=await runHeatmapMaintenance();
 // AI visibility runs with the heat map job; a failure there never affects heat map scans.
 const ai=await runAiVisibilityMaintenance().catch(()=>({status:'failed',locations:0}));
 return NextResponse.json({...heatmap,ai});
}
