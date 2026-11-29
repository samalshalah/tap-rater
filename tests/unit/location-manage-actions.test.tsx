import {beforeEach,expect,it,vi} from 'vitest';
const m=vi.hoisted(()=>({index:0,removing:false,settings:false,paused:false,active:true}));
vi.mock('next/navigation',()=>({useRouter:()=>({}),useSearchParams:()=>({get:()=>null})}));
const location=()=>({id:'qa',business_name:'QA business',plan_managed:true,plan_active:m.active,service_pause_available:true,google_assignment_exists:true,google_enabled:true,connected:true,service_paused:m.paused,review_count:0,settings_version:1});
vi.mock('react',async original=>({...await original<object>(),useEffect:vi.fn(),useMemo:(f:()=>unknown)=>f(),useState:(initial:unknown)=>{const i=m.index++;return [i===0?{locations:[location()],listings:[]}:(i===12&&m.removing)||(i===15&&m.settings)?location():initial,vi.fn()];}}));
import {CustomerLocations} from '@/components/account/customer-locations';
function find(n:any,p:(n:any)=>boolean):any{if(!n)return null;if(Array.isArray(n))return n.map(c=>find(c,p)).find(Boolean);return p(n)?n:find(n.props?.children,p);}
beforeEach(()=>{m.index=0;m.removing=false;m.settings=false;m.paused=false;m.active=true;});
it.each([false,true])('puts pause, resume and delete behind a labelled Settings button, paused=%s',paused=>{
 m.paused=paused;const row=CustomerLocations({businesses:[]});
 expect(find(row,n=>n.type==='button'&&n.props['aria-label']==='Settings for QA business')?.props.children).toBe('Settings');
 m.index=0;m.settings=true;const tree=CustomerLocations({businesses:[]});const label=paused?'Resume service':'Pause service';
 const labelled=(t:string)=>find(tree,n=>n.type==='button'&&find(n.props.children,c=>c.type==='span'&&c.props.children===t));
 expect(labelled(label)).toBeTruthy();expect(labelled('Delete location')).toBeTruthy();
});
it('keeps location deletion separate from subscription changes',()=>{
 m.removing=true;const tree=CustomerLocations({businesses:[]});
 expect(find(tree,n=>n.props?.href==='/account/packages')).toBeFalsy();
 expect(find(tree,n=>n.type==='button'&&n.props.children==='Delete location')).toBeTruthy();
});
it('keeps deletion confirmation available after service ends',()=>{
 m.removing=true;m.active=false;const tree=CustomerLocations({businesses:[]});
 expect(find(tree,n=>n.type==='button'&&n.props.children==='Delete location')).toBeTruthy();
});
