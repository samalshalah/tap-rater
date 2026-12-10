'use client';
import {useState,type FormEvent} from 'react';
import {X} from 'lucide-react';
import {ModalDialog} from '@/components/ui/modal-dialog';
import type {LocationGroup} from '@/lib/location-groups';

/** Put a location in a group (one practice with several offices) so Google posts can go to the whole group. */
export function LocationGroupDialog({businessId,name,groups,onClose,onSaved}:{businessId:string;name:string;groups:LocationGroup[];onClose:()=>void;onSaved:(message:string)=>void}){
 const current=groups.find(group=>group.locationIds.includes(businessId));
 const [choice,setChoice]=useState<string>(current?.id||(groups.length?'none':'new')),[newName,setNewName]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(event:FormEvent){
  event.preventDefault();if(busy)return;setBusy(true);setError('');
  const body=choice==='new'?{groupName:newName.trim()}:choice==='none'?{}:{groupId:choice};
  try{
   const response=await fetch('/api/account/location-groups',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'setGroup',businessId,...body})});
   const result=await response.json();if(!response.ok)throw Error(result.error);
   const joined=choice==='new'?newName.trim():groups.find(group=>group.id===choice)?.name;
   onSaved(joined?`${name} is in ${joined}. New Google posts can go to every location in the group.`:`${name} isn’t in a group. Its posts are for this location only.`);
  }catch(e){setError(e instanceof Error?e.message:'The group could not be saved.');}finally{setBusy(false);}
 }
 return <ModalDialog labelledBy="location-group-title" onClose={()=>{if(!busy)onClose();}}><form onSubmit={save} className="tr-card tr-account-form w-[min(460px,calc(100vw-32px))] p-5">
  <header className="mb-3 flex items-center justify-between"><strong id="location-group-title" data-dialog-heading tabIndex={-1}>Group · {name}</strong><button type="button" aria-label="Close" disabled={busy} onClick={onClose}><X size={20}/></button></header>
  <p className="mb-3 text-sm text-muted">Locations in a group share Google posts: write one post and it goes to every location in the group.</p>
  {error&&<p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
  <fieldset disabled={busy} className="grid gap-2 text-sm">
   <label className="flex items-center gap-2"><input type="radio" name="location-group" checked={choice==='none'} onChange={()=>setChoice('none')}/>No group (posts for this location only)</label>
   {groups.map(group=><label key={group.id} className="flex items-center gap-2"><input type="radio" name="location-group" checked={choice===group.id} onChange={()=>setChoice(group.id)}/>{group.name} <span className="text-muted">({group.locationIds.length} location{group.locationIds.length===1?'':'s'})</span></label>)}
   <label className="flex items-center gap-2"><input type="radio" name="location-group" checked={choice==='new'} onChange={()=>setChoice('new')}/>New group</label>
   {choice==='new'&&<label>Group name<input required maxLength={100} value={newName} placeholder="e.g. Reform Dentistry" onChange={e=>setNewName(e.target.value)}/></label>}
  </fieldset>
  <footer className="mt-5 flex justify-end gap-2"><button type="button" className="tr-button-ghost" disabled={busy} onClick={onClose}>Cancel</button><button className="tr-button-primary" disabled={busy||(choice==='new'&&!newName.trim())||(choice===(current?.id||'none'))}>{busy?'Saving…':'Save'}</button></footer>
 </form></ModalDialog>;
}
