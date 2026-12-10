import {expect,it} from 'vitest';
import {directoryDefinitions,findDirectory} from '@/lib/directory-catalog';
import {accessFor,directoryAccess} from '@/lib/directory-access';
it('gives every catalog directory a way to get listed, and nothing outside the catalog',()=>{
 for(const d of directoryDefinitions)expect(directoryAccess[d.id],d.name).toBeDefined();
 for(const id of Object.keys(directoryAccess))expect(findDirectory(id),id).toBeDefined();
});
it('links only to https pages and gives claim directories steps and a link',()=>{
 for(const [id,a] of Object.entries(directoryAccess)){
  if(a.url)expect(new URL(a.url).protocol,id).toBe('https:');
  if(a.kind==='claim'){expect(a.url,id).toBeTruthy();expect(a.steps,id).toBeTruthy();}
 }
 expect(Object.values(directoryAccess).filter(a=>a.kind==='claim')).toHaveLength(29);
 expect(Object.values(directoryAccess).filter(a=>a.kind==='provider')).toHaveLength(21);
});
it('drops directories that are not listings for US local businesses',()=>{
 for(const name of ['OpenAI','Brave','SafeGraph','Pitney Bowes','Property Capsule','tellows','Uber Freight','wogibtswas.de','Yandex','Yango'])expect(findDirectory(name),name).toBeUndefined();
 expect(accessFor('Better Business Bureau')).toMatchObject({kind:'claim',url:'https://www.bbb.org/get-listed/business'});
 expect(accessFor('Yelp')?.steps).toMatch(/Never ask customers/);
});
it("has owners claim Bing, and uses Apple Business, Apple's current name",()=>{
 expect(accessFor('Bing Places')).toMatchObject({kind:'claim',url:'https://www.bing.com/forbusiness'});
 expect(accessFor('Bing Places')?.steps).toMatch(/import your Google Business Profile/);
 for(const id of ['apple-maps','siri']){expect(directoryAccess[id].kind,id).toBe('approval');expect(directoryAccess[id].steps,id).toMatch(/Apple Business/);expect(directoryAccess[id].steps,id).not.toMatch(/Business Connect/);}
});
