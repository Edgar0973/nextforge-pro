"use client";
import { useState } from "react";

const products = [{name:"Studio headphones",price:89,kind:"Tech",icon:"◉"},{name:"Canvas everyday bag",price:48,kind:"Lifestyle",icon:"▧"},{name:"Desk lamp",price:65,kind:"Home",icon:"◒"},{name:"Wireless keyboard",price:79,kind:"Tech",icon:"⌨"}];
const profiles = [{name:"Alex",age:29,bio:"Photography, hiking and coffee",icon:"A"},{name:"Jordan",age:31,bio:"Cooking, books and weekend trips",icon:"J"},{name:"Morgan",age:28,bio:"Music, design and cycling",icon:"M"}];
const listings = [{name:"Brand identity design",price:250,kind:"Design"},{name:"Website usability review",price:120,kind:"Technology"},{name:"Product photography",price:180,kind:"Creative"},{name:"Landing page design",price:320,kind:"Design"}];
const button = "rounded-lg border border-slate-400/40 px-4 py-2 font-semibold hover:bg-slate-500/15 focus-visible:outline-2 focus-visible:outline-cyan-400";
const card = "rounded-xl border border-slate-400/30 bg-white/5 p-5";
export default function DemoExperience({kind}:{kind:string}) {
 const [filter,setFilter]=useState("All");
 const [query,setQuery]=useState("");
 const [cart,setCart]=useState<Record<string,number>>({});
 const [annual,setAnnual]=useState(false);
 const [plan,setPlan]=useState("");
 const [profile,setProfile]=useState(0);
 const [liked,setLiked]=useState<string[]>([]);
 const [saved,setSaved]=useState<string[]>([]);
 const [message,setMessage]=useState("");
 const [notice,setNotice]=useState("");
 const [messages,setMessages]=useState<string[]>([]);
 const [chat,setChat]=useState("");
 const total=products.reduce((sum,p)=>sum+p.price*(cart[p.name]||0),0);
 const person=profiles[profile];
 return <div className="space-y-6">
 {kind==="commerce" && <>
 <div className="rounded-2xl bg-stone-100 p-6 text-stone-900"><p className="text-xs tracking-widest">FORM & FIELD / CONCEPT SHOP</p><h2 className="my-3 text-3xl font-semibold">Objects for everyday living.</h2><p>Discover our curated collection.</p></div>
 <div className="flex flex-wrap gap-2">{["All","Tech","Lifestyle","Home"].map(k=><button key={k} type="button" className={button} aria-pressed={filter===k} onClick={()=>setFilter(k)}>{k}</button>)}</div>
 <div className="grid gap-4 sm:grid-cols-2">{products.filter(p=>filter==="All"||p.kind===filter).map(p=><article key={p.name} className={card}><div aria-hidden="true" className="mb-4 grid h-24 place-items-center rounded-lg bg-stone-200 text-5xl text-stone-700">{p.icon}</div><h3 className="font-semibold">{p.name}</h3><p className="my-2">${p.price}</p><button className={button} onClick={()=>{setCart(c=>({...c,[p.name]:(c[p.name]||0)+1}));setNotice("");}}>Add to cart</button></article>)}</div>
 <section className={card}><h3 className="text-xl font-semibold">Shopping cart</h3>{products.filter(p=>cart[p.name]>0).map(p=><div key={p.name} className="my-3 flex flex-wrap items-center gap-3"><span className="flex-1">{p.name} × {cart[p.name]}</span><button className={button} aria-label={"Remove one "+p.name} onClick={()=>setCart(c=>({...c,[p.name]:Math.max(0,(c[p.name]||0)-1)}))}>−</button><button className={button} aria-label={"Add one "+p.name} onClick={()=>setCart(c=>({...c,[p.name]:(c[p.name]||0)+1}))}>+</button></div>)}<p className="my-4">Total: ${total.toFixed(2)}</p><button className={button} disabled={!total} onClick={()=>{setNotice("Sample order completed. No payment was collected.");setCart({});}}>Simulate checkout</button></section>
 </>}
 {kind==="subscriptions" && <>
 <div className="rounded-2xl bg-indigo-950 p-7"><p className="text-indigo-300">ORBIT / MEMBERSHIP CONCEPT</p><h2 className="my-3 text-3xl font-semibold">Choose your membership.</h2><p>Flexible plans for growing teams.</p></div>
 <label className="flex items-center gap-3"><input type="checkbox" checked={annual} onChange={e=>setAnnual(e.target.checked)}/> Annual billing (20% less)</label>
 <div className="grid gap-4 md:grid-cols-3">{[{name:"Starter",price:10,features:"Personal workspace"},{name:"Pro",price:25,features:"Shared projects and reporting"},{name:"Team",price:50,features:"Team access and permissions"}].map(p=><article className={card} key={p.name}><h3 className="text-xl">{p.name}</h3><p className="my-4 text-3xl">${annual?p.price*0.8:p.price}<span className="text-sm"> / mo</span></p><p className="mb-4">{p.features}</p><button className={button} onClick={()=>{setPlan(p.name);setNotice("");}}>Select {p.name}</button></article>)}</div>
 <section className={card}><h3 className="text-xl">Member dashboard</h3><p className="my-3">{plan?plan+" plan selected · "+(annual?"Annual":"Monthly")+" billing":"No plan selected"}</p><button className={button} disabled={!plan} onClick={()=>setNotice(plan+" demo membership activated. No charge was made.")}>Activate sample membership</button>{plan&&<button className={button+" ml-2"} onClick={()=>{setPlan("");setNotice("Sample membership canceled.");}}>Cancel selection</button>}</section>
 </>}
 {kind==="dating" && <>
 <div className="rounded-2xl bg-rose-950 p-6"><p className="text-rose-200">MEET / SOCIAL DISCOVERY CONCEPT</p><h2 className="my-3 text-3xl font-semibold">Find common ground.</h2><p>All profiles are fictional adults.</p></div>
 <div className="grid gap-5 md:grid-cols-2"><section className={card}><div className="grid h-40 place-items-center rounded-xl bg-rose-200 text-7xl text-rose-900" aria-hidden="true">{person.icon}</div><h3 className="mt-4 text-2xl">{person.name}, {person.age}</h3><p className="my-3">{person.bio}</p><div className="flex flex-wrap gap-2"><button className={button} onClick={()=>setProfile((profile+1)%profiles.length)}>Next profile</button><button className={button} onClick={()=>{setLiked(l=>l.includes(person.name)?l:[...l,person.name]);setNotice("Sample match with "+person.name);}}>Like profile</button><button className={button} onClick={()=>{setLiked(l=>l.filter(n=>n!==person.name));if(chat===person.name){setChat("");setMessages([]);}setProfile((profile+1)%profiles.length);setNotice("Profile skipped in this demo.");}}>Skip</button></div></section><section className={card}><h3 className="text-xl">Sample matches</h3>{liked.length?liked.map(n=><button key={n} className={button+" m-1"} onClick={()=>{setChat(n);setMessages([]);}}>{n}</button>):<p className="my-3">Like a profile to create a sample match.</p>}{chat&&<form className="mt-4 space-y-3" onSubmit={e=>{e.preventDefault();if(message.trim()){setMessages(m=>[...m,message.trim()]);setMessage("");}}}><h4>Conversation with {chat}</h4>{messages.map((m,i)=><p key={i} className="rounded-lg bg-rose-900/40 p-2">{m}</p>)}<label htmlFor="demo-message">Sample message</label><input id="demo-message" className="w-full rounded border bg-transparent p-2" value={message} maxLength={300} onChange={e=>setMessage(e.target.value)}/><button className={button} disabled={!message.trim()}>Send locally</button></form>}</section></div>
 </>}
 {kind==="marketplace" && <>
 <div className="rounded-2xl bg-emerald-950 p-6"><p className="text-emerald-200">COMMON / MARKETPLACE CONCEPT</p><h2 className="my-3 text-3xl font-semibold">Find your next collaborator.</h2></div>
 <label htmlFor="listing-query">Search listings</label><input id="listing-query" className="w-full rounded-lg border bg-transparent p-3" value={query} onChange={e=>setQuery(e.target.value)}/>
 <div className="flex flex-wrap gap-2">{["All","Design","Technology","Creative"].map(k=><button className={button} key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}>{k}</button>)}</div>
 <div className="grid gap-4 sm:grid-cols-2">{listings.filter(l=>(filter==="All"||l.kind===filter)&&l.name.toLowerCase().includes(query.toLowerCase())).map(l=><article key={l.name} className={card}><p className="text-sm text-emerald-300">{l.kind}</p><h3 className="my-2 text-xl">{l.name}</h3><p className="mb-4">From ${l.price}</p><div className="flex flex-wrap gap-2"><button className={button} aria-pressed={saved.includes(l.name)} onClick={()=>setSaved(s=>s.includes(l.name)?s.filter(n=>n!==l.name):[...s,l.name])}>{saved.includes(l.name)?"Saved":"Save"}</button><button className={button} onClick={()=>setNotice("Sample inquiry for "+l.name+". Nothing was sent.")}>Simulate inquiry</button></div></article>)}</div><section className={card}><h3>Saved listings ({saved.length})</h3>{saved.map(n=><p key={n}>{n}</p>)}</section>
 </>}
 <p role="status" className="text-cyan-200">{notice}</p>
 </div>;
}
