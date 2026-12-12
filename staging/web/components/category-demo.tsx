"use client";
import { useState } from "react";

const concepts: Record<string,{brand:string; headline:string; action:string; items:string[]; labels:string[]; result:string; color:string}> = {
 "Business & Corporate":{brand:"NORTHLINE",headline:"Make your next move.",action:"Request consultation",items:["Business strategy","Digital transformation","Operations review"],labels:["Advisory","Technology","Operations"],result:"Consultation request preview created.",color:"bg-sky-950"},
 "Reservations & Scheduling":{brand:"TIME & PLACE",headline:"Find a time that works.",action:"Reserve sample slot",items:["Monday · 10:00 AM","Tuesday · 2:00 PM","Thursday · 11:30 AM"],labels:["Morning","Afternoon","Morning"],result:"Sample reservation confirmed.",color:"bg-teal-950"},
 "Real Estate & Housing":{brand:"HABITAT",headline:"Find a place to call home.",action:"Request sample viewing",items:["Oak Street studio","Parkside two-bedroom","Riverside townhouse"],labels:["Studio","Apartment","House"],result:"Viewing request preview created.",color:"bg-amber-950"},
 "Food & Hospitality":{brand:"TABLE & THYME",headline:"Fresh flavors, made for you.",action:"Add to sample order",items:["Garden bowl","Roasted vegetable flatbread","Citrus iced tea"],labels:["Main","Main","Drink"],result:"Item added to sample order.",color:"bg-orange-950"},
 "Healthcare & Wellness":{brand:"WELLSPACE",headline:"Make time for your wellbeing.",action:"Request sample appointment",items:["General wellness visit","Fitness consultation","Nutrition consultation"],labels:["Wellness","Fitness","Nutrition"],result:"Sample appointment request created.",color:"bg-cyan-950"},
 "Education & Training":{brand:"FIELDNOTES",headline:"Learn something new today.",action:"Mark sample lesson complete",items:["Introduction to design","Working with data","Planning your project"],labels:["Design","Technology","Business"],result:"Sample lesson marked complete.",color:"bg-violet-950"},
 "Social Networking & Communities":{brand:"GATHER",headline:"Connect around shared interests.",action:"Join sample community",items:["Design circle","Weekend readers","Creative technology"],labels:["Design","Books","Technology"],result:"Sample community joined.",color:"bg-indigo-950"},
 "Entertainment & Media":{brand:"AFTER HOURS",headline:"Discover your next favorite.",action:"Add to watchlist",items:["City lights","The creative process","Weekend stories"],labels:["Film","Documentary","Series"],result:"Added to sample watchlist.",color:"bg-fuchsia-950"},
 "Finance & Insurance":{brand:"CLEARLEDGER",headline:"See your sample finances clearly.",action:"Review sample record",items:["Monthly spending · $420","Savings goal · $1,200","Invoice · $180"],labels:["Spending","Savings","Billing"],result:"Sample record reviewed. No financial transaction occurred.",color:"bg-emerald-950"},
 "Automotive & Transportation":{brand:"MOTORLINE",headline:"Keep your journey moving.",action:"Request sample service",items:["Vehicle inspection","Interior detailing","Daily vehicle rental"],labels:["Repair","Detailing","Rental"],result:"Sample service request created.",color:"bg-slate-800"},
 "Travel & Tourism":{brand:"WAYFARER",headline:"Explore somewhere new.",action:"Add to sample itinerary",items:["Coastal walking tour","Mountain weekend","City museum pass"],labels:["Coast","Outdoors","City"],result:"Added to sample itinerary.",color:"bg-blue-950"},
 "Employment & Human Resources":{brand:"NEXTROLE",headline:"Find your next opportunity.",action:"Save sample opportunity",items:["Frontend developer","Operations coordinator","Product designer"],labels:["Technology","Operations","Design"],result:"Sample opportunity saved.",color:"bg-indigo-950"},
 "Enterprise & SaaS":{brand:"WORKFRAME",headline:"Keep projects moving.",action:"Complete sample task",items:["Review project brief","Update inventory record","Resolve support ticket"],labels:["Projects","Inventory","Support"],result:"Sample task completed.",color:"bg-slate-800"},
 "Artificial Intelligence & Automation":{brand:"FLOWLAB",headline:"Explore a simpler workflow.",action:"Run simulated workflow",items:["Organize document","Summarize sample inquiry","Classify sample request"],labels:["Documents","Support","Automation"],result:"Simulated workflow completed locally. No AI provider was contacted.",color:"bg-violet-950"},
 "Nonprofit & Public Services":{brand:"COMMON GOOD",headline:"Make a difference together.",action:"Save sample opportunity",items:["Community garden","Food collection","Neighborhood cleanup"],labels:["Environment","Food","Community"],result:"Sample opportunity saved. No donation or registration was sent.",color:"bg-green-950"},
 "Creative & Specialized Projects":{brand:"STUDIO FORM",headline:"Explore creative work.",action:"Save sample concept",items:["Editorial identity","Interior concept","Event collection"],labels:["Branding","Interiors","Events"],result:"Sample concept saved.",color:"bg-rose-950"}
};

export default function CategoryDemo({category}:{category:string}) {
 const c=concepts[category];
 const [query,setQuery]=useState("");
 const [filter,setFilter]=useState("All");
 const [selected,setSelected]=useState<string[]>([]);
 const [notice,setNotice]=useState("");
 if(!c) return null;
 const visible=c.items.filter((item,i)=>(filter==="All"||c.labels[i]===filter)&&item.toLowerCase().includes(query.trim().toLowerCase()));
 return <div className="space-y-6">
 <section className={c.color+" rounded-2xl p-8 text-white"}><p className="text-xs tracking-widest">{c.brand} / SAMPLE CONCEPT</p><h2 className="my-4 text-3xl font-semibold">{c.headline}</h2><p>Explore a fictional interface with local interactions.</p></section>
 <div className="grid gap-4 sm:grid-cols-2"><div><label htmlFor="concept-search">Search sample items</label><input id="concept-search" className="mt-2 w-full rounded-lg border border-slate-500 bg-transparent p-3" value={query} onChange={e=>setQuery(e.target.value)}/></div><div><label htmlFor="concept-filter">Filter</label><select id="concept-filter" className="mt-2 w-full rounded-lg border border-slate-500 bg-slate-900 p-3" value={filter} onChange={e=>setFilter(e.target.value)}>{["All",...new Set(c.labels)].map(label=><option key={label}>{label}</option>)}</select></div></div>
 <div className="grid gap-4 md:grid-cols-3">{visible.map(item=><article key={item} className="rounded-xl border border-slate-500/40 p-5"><div className={c.color+" mb-4 rounded-lg p-5 text-lg font-semibold text-white"}>{c.labels[c.items.indexOf(item)]}</div><h3 className="mb-4 text-xl font-semibold">{item}</h3><button type="button" className="nf-button-secondary" disabled={selected.includes(item)} onClick={()=>{setSelected(old=>[...old,item]);setNotice(c.result);}}>{selected.includes(item)?"Selected":c.action}</button></article>)}</div>
 {!visible.length&&<p>No matching sample items.</p>}
 <section className="rounded-xl border border-slate-500/40 p-5"><h3 className="text-xl font-semibold">Your demo activity ({selected.length})</h3>{selected.map(item=><div key={item} className="my-3 flex flex-wrap items-center gap-3"><span className="flex-1">{item}</span><button type="button" className="nf-button-secondary" onClick={()=>{setSelected(old=>old.filter(x=>x!==item));setNotice("Sample selection removed.");}}>Undo</button></div>)}<p role="status" className="mt-3 text-cyan-200">{notice}</p><button type="button" className="nf-button-secondary mt-4" onClick={()=>{setSelected([]);setNotice("Demo reset.");setQuery("");setFilter("All");}}>Reset demo</button></section>
 </div>;
}
