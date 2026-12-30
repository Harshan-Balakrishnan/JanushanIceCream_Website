"use client";

import {useEffect, useRef, useState, type FormEvent} from "react";
import type {User} from "firebase/auth";
import type {Product} from "@/lib/catalog";
import {parseTestPickup, statusReference, type testReceipt} from "@/lib/staging-pickup";
import styles from "./TestPickup.module.css";

type Result = NonNullable<ReturnType<typeof testReceipt>>;
type Attempt = {requestId:string;productId:string;quantity:number;totalMinor:number};
type RecordState = {attempt:Attempt;orderNumber?:string};

const apiKey=process.env.NEXT_PUBLIC_JIC_TEST_FIREBASE_API_KEY;
async function testAuth(){
  if (!apiKey) throw Error("Test authentication unavailable");
  const {initializeApp,getApps}=await import("firebase/app");
  const {initializeAuth,inMemoryPersistence}=await import("firebase/auth");
  const name="jic-pickup-test";
  const app=getApps().find(a=>a.name===name)??initializeApp({apiKey,projectId:"jic-order-staging"},name);
  return initializeAuth(app,{persistence:inMemoryPersistence});
}
function saved(user:User):RecordState|null{
  const raw=localStorage.getItem("jic.pickup.test."+user.uid);
  if(!raw)return null;
  const record=JSON.parse(raw) as RecordState;
  if(!parseTestPickup(record.attempt) || (record.orderNumber!==undefined&&!statusReference({orderNumber:record.orderNumber}))) throw Error("Invalid ticket");
  return record;
}
function persist(user:User,record:RecordState|null){
  const key="jic.pickup.test."+user.uid;
  if(record)localStorage.setItem(key,JSON.stringify(record));
  else localStorage.removeItem(key);
}
async function callERP(user:User,body:Attempt|{orderNumber:string}){
  const token=await user.getIdToken();
  const response=await fetch("/api/jic-staging/pickup",{
    method:"POST",body:JSON.stringify(body),cache:"no-store",redirect:"error",
    headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},signal:AbortSignal.timeout(16000)
  });
  const data=await response.json();
  if(!response.ok){
    if((response.status===409&&data.code==="stock_changed")||(response.status===422&&data.code==="price_changed"))return null;
    throw Error("Unavailable");
  }
  if(!statusReference({orderNumber:data.orderNumber})||
    ("orderNumber" in body?data.orderNumber!==body.orderNumber:data.totalMinor!==body.totalMinor))throw Error("Mismatched ticket");
  return data as Result;
}
const labels:Record<string,string>={
  submitted:"Waiting for staff",accepted:"Accepted",preparing:"Preparing",ready:"Ready at counter",
  collected:"Collected",cancelled:"Cancelled",expired:"Hold expired",payment_verified:"Payment verified"
};

export default function TestPickup({product}:{product:Product|undefined}){
  const [user,setUser]=useState<User|null>(null);
  const [ticket,setTicket]=useState<RecordState|null>(null);
  const [quantity,setQuantity]=useState(1);
  const [result,setResult]=useState<Result|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [rating,setRating]=useState(0);
  const lock=useRef(false);
  const totalMinor=Math.round((product?.price??0)*100)*quantity;
  const available=product && ["in-stock","low-stock"].includes(product.availability??"") && totalMinor>0;
  const terminal=result && ["collected","cancelled","expired"].includes(result.stage);
  const reference=ticket?.orderNumber;
  useEffect(()=>{
    if(!user||!reference||terminal)return;
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    async function poll(account:User,orderNumber:string){
      if(!document.hidden) {
        try{
          const update=await callERP(account,{orderNumber});
          if(!active)return;
          if(!update||update.totalMinor!==ticket?.attempt.totalMinor)throw Error("Mismatch");
          setMessage("");setResult(update);
        }catch{if(active){setResult(null);setMessage("Status unavailable. Reconnecting…");}}
      }
      if(active)timer=setTimeout(()=>void poll(account,orderNumber),8000);
    }
    void poll(user,reference);
    return ()=>{active=false;clearTimeout(timer);};
  },[user,reference,terminal,ticket]);
  async function login(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const data=new FormData(form);
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage("");
    try{
      const {signInWithEmailAndPassword}=await import("firebase/auth");
      const auth=await testAuth();
      const {user:account}=await signInWithEmailAndPassword(auth,String(data.get("email")).trim(),String(data.get("password")));
      const previous=saved(account);
      setTicket(previous);setUser(account);
    }catch{setMessage("Cannot open test checkout. Check the test login and browser storage.");}
    finally {form.reset();lock.current=false;setBusy(false);}
  }
  async function submit(){
    if(!user||lock.current||reference)return;
    lock.current=true;setBusy(true);setMessage("");
    try {
      if(!navigator.locks)throw Error("Browser lock unavailable");
      await navigator.locks.request("jic-test-pickup",async()=>{
        const existing=saved(user);
        if(existing?.orderNumber){setTicket(existing);return;}
        if(existing && existing.attempt.requestId!==ticket?.attempt.requestId){
          setTicket(existing);setMessage("Check the pending pickup before retrying.");return;
        }
        if(!existing && (ticket||!available||!product))throw Error("Review the current menu");
        const attempt=existing?.attempt??{requestId:crypto.randomUUID(),productId:product!.id,quantity,totalMinor};
        if(!parseTestPickup(attempt))throw Error("Invalid order");
        persist(user,{attempt});setTicket({attempt});
        const receipt=await callERP(user,attempt);
        if(!receipt){
          persist(user,null);setTicket(null);setMessage("Price or stock changed. Check the updated menu before ordering.");return;
        }
        const confirmed={attempt,orderNumber:receipt.orderNumber};
        persist(user,confirmed);setTicket(confirmed);setResult(receipt);
      });
    }catch{setMessage("Order unconfirmed. Keep the same test account and retry the saved request.");}
    finally{lock.current=false;setBusy(false);}
  }
  async function sendFeedback(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!user||!reference||!result?.feedback||result.feedback.rating!==null||rating<1||rating>5||lock.current)return;
    lock.current=true;setBusy(true);setMessage("");
    try{
      const token=await user.getIdToken();
      const response=await fetch("/api/jic-staging/pickup",{method:"POST",body:JSON.stringify({orderNumber:reference,rating}),
        cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},signal:AbortSignal.timeout(16000)});
      const data=await response.json();
      if(!response.ok||data.orderNumber!==reference||!Number.isInteger(data.rating)||data.rating<1||data.rating>5)throw Error("Unconfirmed");
      setResult(current=>current?.orderNumber===reference?{...current,feedback:{rating:data.rating as number}}:current);
    }catch{setMessage("Feedback not confirmed. You can retry.");}
    finally{lock.current=false;setBusy(false);}
  }
  async function clearCompleted(){
    if(!user||!terminal||busy||!reference)return;
    try{
      await navigator.locks.request("jic-test-pickup",()=>{
        if(saved(user)?.orderNumber===reference)persist(user,null);
        setTicket(saved(user));setMessage("");setResult(null);setRating(0);
      });
    }catch{setMessage("Unable to clear this completed test.");}
  }
  async function logout(){
    try{await (await testAuth()).signOut();}
    finally{setUser(null);setResult(null);setTicket(null);setMessage("");setRating(0);}
  }
  return <details className={styles.box}>
    <summary>Test a pickup at Nelukkulam</summary>
    <p>Private test only. Use the designated Firebase account. No payment, travel or real customer details.</p>
    {!user?<form onSubmit={login}>
      <label>Test email<input required type="email" name="email" autoComplete="off"/></label>
      <label>Test password<input required type="password" name="password" autoComplete="off"/></label>
      <button disabled={busy}>Sign in for testing</button>
    </form>:<>
      {reference?<div role="status">
        <strong>{reference}</strong>
        {result && <p>{labels[result.stage]??"Staff review"} · LKR {(result.totalMinor/100).toFixed(2)}
          {result.payment!=="unknown" && " · "+result.payment}
          {result.invoice && <><br/>Receipt {result.invoice}</>}</p>}
        {result?.feedback && (result.feedback.rating!==null?<p>Thank you for your feedback.</p>:<form onSubmit={sendFeedback}>
          <label>How was your visit? (Optional)<select value={rating} onChange={e=>setRating(Number(e.target.value))} disabled={busy} required>
            <option value={0} disabled>Choose a rating</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} / 5</option>)}
          </select></label><button disabled={busy||rating<1||rating>5}>Send feedback</button>
        </form>)}
        {terminal && <button disabled={busy} onClick={clearCompleted}>Close completed test</button>}
      </div>:<>
        {!ticket && available && product && <div className={styles.row}>
          <strong>{product.name}</strong>
          <button aria-label="Remove one" disabled={busy||quantity===1} onClick={()=>setQuantity(quantity-1)}>−</button>
          <output>{quantity}</output>
          <button aria-label="Add one" disabled={busy||quantity===10} onClick={()=>setQuantity(quantity+1)}>+</button>
        </div>}
        {ticket||available?<button disabled={busy} onClick={submit}>
          {busy?"Checking with the shop…":ticket?"Retry saved pickup":"Confirm test pickup"} · LKR {((ticket?.attempt.totalMinor??totalMinor)/100).toFixed(2)}
        </button>:<p>Waiting for an available test product.</p>}
      </>}
      <button disabled={busy} className={styles.signOut} onClick={logout}>Sign out</button>
    </>}
    {message && <p role="status">{message}</p>}
  </details>;
}
