import {it,expect,vi,beforeEach,afterEach} from 'vitest';
const m=vi.hoisted(()=>({index:0,setters:[] as ReturnType<typeof vi.fn>[],router:{refresh:vi.fn(),push:vi.fn()}}));
vi.mock('next/navigation',()=>({useRouter:()=>m.router,useSearchParams:()=>({get:()=>null})}));
// Hook order: 0 data, 4 error, 5 notice, 7 connecting, 8 selection, 11 adding, 17 manual.
vi.mock('react',async original=>({...await original<object>(),useEffect:vi.fn(),useMemo:(factory:()=>unknown)=>factory(),useState:(initial:unknown)=>{
 const i=m.index++;const setter=vi.fn();m.setters[i]=setter;
 const overrides:Record<number,unknown>={0:{locations:[],listings:[],licenses:{unlimited_locations:true,used:0,location_limit:1}},8:null,11:true,17:true};
 return [i in overrides?overrides[i]:initial,setter];
}}));
import {CustomerLocations,manualFields} from '@/components/account/customer-locations';
function findForm(node:any):any {if(!node)return null;if(Array.isArray(node))return node.map(findForm).find(Boolean);if(node.type==='form'&&node.props.onSubmit)return node;return findForm(node.props?.children);}
const form=(values:Record<string,string>)=>{const data=new FormData();for(const [k,v] of Object.entries(values))data.set(k,v);return data;};
beforeEach(()=>{m.index=0;m.setters=[];vi.clearAllMocks();});afterEach(()=>{vi.unstubAllGlobals();});

it('reads a typed-in business, adding https:// to a bare domain',()=>{
 expect(manualFields(form({name:' Tap Rater ',street:'23 Main St',suite:'Ste 4',city:'Stafford',state:'VA',zip:'22554',phone:'540-555-0100',website:'taprater.com'}))).toEqual({name:'Tap Rater',address:'23 Main St Ste 4, Stafford, VA 22554, USA',phone:'540-555-0100',website:'https://taprater.com'});
});

it('saves the address parts in Google’s one-line format, skipping empty parts',()=>{
 expect(manualFields(form({name:'X',street:'  1  Elm  Rd ',city:'Austin',state:'TX',zip:'78701-1234'}))?.address).toBe('1 Elm Rd, Austin, TX 78701-1234, USA');
 expect(manualFields(form({name:'X',city:'Richmond',state:'VA'}))?.address).toBe('Richmond, VA, USA');
 expect(manualFields(form({name:'X',state:''}))?.address).toBe('');
 expect(manualFields(form({name:'X',website:'http://x.example'}))?.website).toBe('http://x.example');
 expect(manualFields(form({name:'X'}))?.website).toBe('');
 expect(manualFields(form({name:'  '}))).toBeNull();
});

it('adds a typed-in location without opening the Google connection',async()=>{
 const typed=form({name:'Tap Rater',city:'Stafford',state:'VA',phone:'540-555-0100',website:'taprater.com'});
 vi.stubGlobal('FormData',class{constructor(){return typed;}});
 const fetcher=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({id:'manual-location'}))).mockResolvedValueOnce(new Response(JSON.stringify({locations:[],listings:[]})));vi.stubGlobal('fetch',fetcher);
 await findForm(CustomerLocations({businesses:[]})).props.onSubmit({preventDefault:vi.fn(),currentTarget:{}});
 expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({action:'createLocation',name:'Tap Rater',address:'Stafford, VA, USA',phone:'540-555-0100',website:'https://taprater.com'});
 expect(m.setters[7]).not.toHaveBeenCalled();
 expect(m.setters[11]).toHaveBeenCalledWith(false);
 expect(m.setters[5]).toHaveBeenCalledWith(expect.stringMatching(/isn’t connected to Google/));
});
