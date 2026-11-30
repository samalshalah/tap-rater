import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readdirSync, readFileSync, unlinkSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { createAdminSessionValue } from "../src/lib/admin-auth";

// Isolated fixture service; never reads credentials or writes production data.
const env={...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4362",SUPABASE_SERVICE_ROLE_KEY:"business-cache-fixture",DATABASE_URL:"",NEON_DATABASE_URL:"",PUBLIC_DATA_CACHE_ENABLED:"true",ADMIN_EMAIL:"business-cache@example.test",ADMIN_SESSION_SECRET:"isolated-business-cache-test-secret"};
process.env.ADMIN_EMAIL=env.ADMIN_EMAIL;process.env.ADMIN_SESSION_SECRET=env.ADMIN_SESSION_SECRET;
let title="Business cache fixture original",reads=0;
const database=createServer(async(req,res)=>{
  res.setHeader("Content-Type","application/json");
  const table=new URL(req.url!,"http://127.0.0.1").pathname.split("/").pop();
  if(req.method==="GET"){
    if(table==="business_uses"||table==="product_business_uses")reads++;
    res.end(JSON.stringify(table==="business_uses"?[{slug:"restaurant-food",title,is_active:true,sort_order:1}]:[]));
  }else if(req.method==="DELETE"){res.end("[]");}
  else{let raw="";for await(const chunk of req)raw+=chunk;const row=JSON.parse(raw);if(table==="business_uses")title=row.title;res.end(JSON.stringify(row));}
});
async function main(){
  await new Promise<void>(done=>database.listen(4362,"127.0.0.1",done));
  const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","4361"],{env,stdio:"ignore"});
  const base="http://127.0.0.1:4361";
  try{
    let ready=false;for(let i=0;i<60;i++){try{await fetch(base+"/account/login");ready=true;break;}catch{}await new Promise(r=>setTimeout(r,500));}assert(ready);
    const save=async(next:string)=>{const r=await fetch(base+"/api/admin/business-uses",{method:"POST",headers:{"Content-Type":"application/json",Cookie:`taprater_admin=${createAdminSessionValue(env.ADMIN_EMAIL)}`},body:JSON.stringify({slug:"restaurant-food",title:next,isActive:true,productSlugs:[]})});assert.equal(r.status,200,await r.text());};
    const read=async()=>{const r=await fetch(base+"/business");assert.equal(r.status,200);return r.text();};
    await save(title);assert.match(await read(),/Business cache fixture original/);
    const before=reads;await read();await read();assert.equal(reads,before,"warm page requests must reuse both business queries");
    await save("Business cache fixture updated");assert.match(await read(),/Business cache fixture updated/);
    assert.equal(reads,before+2,"saving invalidates the next public read immediately");
    console.log({passed:true,checks:["warm business pages reuse database results","admin changes appear on the next public request"],databaseReads:reads});
  }finally{
    await new Promise<void>(done=>{server.once("exit",()=>done());server.kill();});database.close();
    const directory=resolve(".next/cache/fetch-cache");
    if(existsSync(directory))for(const entry of readdirSync(directory,{withFileTypes:true})){
      const path=join(directory,entry.name);
      if(entry.isFile()&&path.startsWith(directory+"/")===false&&path.startsWith(directory+"\\")===false)throw new Error("Cache path escaped test directory");
      if(entry.isFile()&&readFileSync(path,"utf8").includes("Business cache fixture"))unlinkSync(path);
    }
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
