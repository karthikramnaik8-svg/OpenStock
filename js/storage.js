import { apply } from './inventory.js';
import { sample } from './sample.js';

export const KEY='openstock.inventory.v1';
export const ROLE='openstock.demo-role.v1';
export function openStore() {
  const previous=localStorage.getItem(KEY);
  if(previous!==null) {
    const db=JSON.parse(previous);
    if(!Array.isArray(db.items)||!Number.isSafeInteger(db.revision)) throw Error('Invalid OpenStock data.');
    return db;
  }
  const db=sample();
  localStorage.setItem(KEY,JSON.stringify(db));
  return db;
}
export async function commit(db, command, role) {
  // Reject asynchronously so lock implementations release on storage errors.
  const write=async ()=>{
    if(JSON.parse(localStorage.getItem(KEY))?.revision!==db.revision) throw Error('Stock changed in another tab. Reload and retry.');
    const next=apply(db,command,role);
    localStorage.setItem(KEY,JSON.stringify(next));
    return next;
  };
  return navigator.locks ? navigator.locks.request(KEY,write) : write();
}
