import { auth, db, fb } from "./firebase.js";

const state = { user: null, profile: null, customers: [], transactions: [], currentCustomerId: null, confirmationResult: null };
const appEl = document.getElementById("app");
const logoutBtn = document.getElementById("logoutBtn");
const bottomNav = document.getElementById("bottomNav");

function formatINR(n=0){ return `₹${Number(n).toLocaleString("en-IN")}`; }
function route(){ return location.hash || "#/login"; }
function navProtected(show){ logoutBtn.classList.toggle("hidden", !show); bottomNav.classList.toggle("hidden", !show); }

function statusForTx(tx){ if(tx.status==="paid") return "paid"; if(new Date(tx.dueDate)<new Date()) return "overdue"; return "pending"; }

function renderLogin(){
  navProtected(false);
  appEl.innerHTML=`<section class='card'><h2>Phone Login</h2><p class='small'>Use OTP verification.</p>
  <div id='recaptcha'></div>
  <label>Phone (+91...)</label><input id='phone' placeholder='+919876543210'>
  <button class='btn primary' id='sendOtp'>Send OTP</button>
  <label>Enter OTP</label><input id='otp'>
  <button class='btn' id='verifyOtp'>Verify OTP</button></section>`;

  const recaptcha = new fb.RecaptchaVerifier(auth, "recaptcha", { size: "invisible" });
  document.getElementById("sendOtp").onclick = async () => {
    state.confirmationResult = await fb.signInWithPhoneNumber(auth, document.getElementById("phone").value, recaptcha);
    alert("OTP sent");
  };
  document.getElementById("verifyOtp").onclick = async () => {
    await state.confirmationResult.confirm(document.getElementById("otp").value);
  };
}

async function loadData(){
  const cq = fb.query(fb.collection(db,"customers"), fb.where("userId","==", state.user.uid));
  const c = await fb.getDocs(cq); state.customers = c.docs.map(d=>({id:d.id,...d.data()}));
  const ids = state.customers.map(x=>x.id); state.transactions = [];
  for (const cid of ids){ const tq = fb.query(fb.collection(db,"transactions"), fb.where("customerId","==", cid)); const t=await fb.getDocs(tq); state.transactions.push(...t.docs.map(d=>({id:d.id,...d.data()}))); }
}

function calc(){
  let pending=0, received=0, overdue=0;
  state.transactions.forEach(t=>{ const st=statusForTx(t); if(st==="paid") received+=Number(t.amount||0); else pending+=Number(t.amount||0); if(st==="overdue") overdue+=Number(t.amount||0); });
  return {pending, received, overdue};
}

function renderDashboard(){
  const m = calc();
  const recent = state.transactions.slice(0,5).map(t=>`<div class='list-item'><span>${formatINR(t.amount)} • ${t.notes||"-"}</span><span class='status ${statusForTx(t)}'>${statusForTx(t)}</span></div>`).join("");
  appEl.innerHTML=`<section class='grid grid-3'>
  <div class='card'><div class='small'>Total Pending</div><div class='metric' style='color:var(--pending)'>${formatINR(m.pending)}</div></div>
  <div class='card'><div class='small'>Total Received</div><div class='metric' style='color:var(--paid)'>${formatINR(m.received)}</div></div>
  <div class='card'><div class='small'>Total Customers</div><div class='metric'>${state.customers.length}</div></div>
  </section>
  <section class='card'><h3>Quick Actions</h3><div class='actions'><button class='btn primary' id='addCustomerBtn'>Add Customer</button><button class='btn' id='addTxBtn'>Add Transaction</button><a href='#/customers' class='btn warn'>Send Reminder</a></div></section>
  <section class='card'><h3>Overdue Amount</h3><div class='metric' style='color:var(--overdue)'>${formatINR(m.overdue)}</div></section>
  <section class='card'><h3>Recent Activity</h3>${recent || '<p class="small">No activity yet.</p>'}</section>`;
  document.getElementById("addCustomerBtn").onclick=()=>location.hash="#/customers/new";
  document.getElementById("addTxBtn").onclick=()=>location.hash="#/transactions/new";
}

function renderCustomers(){
  const list = state.customers.map(c=>{
    const tx = state.transactions.filter(t=>t.customerId===c.id);
    const pending = tx.filter(t=>statusForTx(t)!=="paid").reduce((a,b)=>a+Number(b.amount||0),0);
    const latest = tx.sort((a,b)=> new Date(b.createdAt?.seconds?b.createdAt.seconds*1000:b.createdAt)-new Date(a.createdAt?.seconds?a.createdAt.seconds*1000:a.createdAt))[0];
    const st = pending>0 ? (tx.some(t=>statusForTx(t)==="overdue")?"overdue":"pending") : "paid";
    return `<div class='list-item'><div><b>${c.name}</b><div class='small'>${c.phone} • ${latest?.notes||"No activity"}</div></div><div><div>${formatINR(pending)}</div><span class='status ${st}'>${st}</span></div><button class='btn ghost' data-id='${c.id}' data-del='1'>Delete</button><a class='btn' href='#/customer/${c.id}'>Open</a></div>`;
  }).join("");
  appEl.innerHTML=`<section class='card'><h2>Customers</h2><input id='search' placeholder='Search by name or phone'><a class='btn primary' href='#/customers/new'>Add Customer</a></section><section class='card' id='custList'>${list||"No customers"}</section>`;
  appEl.querySelectorAll("[data-del='1']").forEach(b=>b.onclick=()=>deleteCustomer(b.dataset.id));
  document.getElementById("search").oninput = e => {
    const q=e.target.value.toLowerCase();
    document.querySelectorAll("#custList .list-item").forEach(el=>el.style.display=el.textContent.toLowerCase().includes(q)?"flex":"none");
  }
}

function renderAddCustomer(){ appEl.innerHTML=`<section class='card'><h2>Add Customer</h2><label>Name</label><input id='name'><label>Phone</label><input id='phone'><label>Notes</label><textarea id='notes'></textarea><button id='save' class='btn primary'>Save</button></section>`; document.getElementById("save").onclick=saveCustomer; }

function renderCustomerDetails(id){
  const c = state.customers.find(x=>x.id===id); if(!c) return location.hash="#/customers";
  const tx = state.transactions.filter(t=>t.customerId===id);
  const rows = tx.map(t=>`<div class='list-item'><div><b>${formatINR(t.amount)}</b><div class='small'>Due ${t.dueDate} • reminders ${t.reminderCount||0}</div></div><div class='actions'><button class='btn ${t.status==='paid'?'warn':'primary'}' data-toggle='${t.id}'>${t.status==='paid'?'Mark Unpaid':'Mark Paid'}</button><button class='btn ghost' data-remind='${t.id}'>WhatsApp</button></div></div>`).join("");
  appEl.innerHTML=`<section class='card'><h2>${c.name}</h2><p>${c.phone}</p><p class='small'>${c.notes||""}</p><a href='#/transactions/new?customerId=${id}' class='btn primary'>Add Transaction</a></section><section class='card'>${rows||"No transactions"}</section>`;
  appEl.querySelectorAll("[data-toggle]").forEach(b=>b.onclick=()=>togglePaid(b.dataset.toggle));
  appEl.querySelectorAll("[data-remind]").forEach(b=>b.onclick=()=>sendReminder(b.dataset.remind, c));
}

function renderAddTransaction(){
  const cid = new URLSearchParams(location.hash.split("?")[1]||"").get("customerId") || state.customers[0]?.id;
  const options = state.customers.map(c=>`<option value='${c.id}' ${c.id===cid?"selected":""}>${c.name}</option>`).join("");
  appEl.innerHTML=`<section class='card'><h2>Add Transaction</h2><label>Customer</label><select id='customerId'>${options}</select><label>Amount</label><input id='amount' type='number'><label>Due date</label><input id='dueDate' type='date'><label>Status</label><select id='status'><option value='pending'>Pending</option><option value='paid'>Paid</option></select><label>Notes</label><textarea id='notes'></textarea><button id='saveTx' class='btn primary'>Save</button></section>`;
  document.getElementById("saveTx").onclick=saveTransaction;
}

function renderAnalytics(){
  const m = calc();
  const top = [...state.customers].sort((a,b)=>{
    const pa=state.transactions.filter(t=>t.customerId===a.id&&statusForTx(t)!=="paid").reduce((s,t)=>s+Number(t.amount||0),0);
    const pb=state.transactions.filter(t=>t.customerId===b.id&&statusForTx(t)!=="paid").reduce((s,t)=>s+Number(t.amount||0),0); return pb-pa;
  })[0];
  appEl.innerHTML=`<section class='card'><h2>Analytics</h2><canvas id='chart' height='160'></canvas><p>Total recovered: <b>${formatINR(m.received)}</b></p><p>Highest pending customer: <b>${top?.name||"-"}</b></p></section>`;
  const cv=document.getElementById("chart"); const ctx=cv.getContext("2d"); const total=Math.max(m.pending+m.received,1); const paidW=(m.received/total)*cv.width;
  ctx.fillStyle="#16a34a";ctx.fillRect(0,20,paidW,50); ctx.fillStyle="#dc2626";ctx.fillRect(paidW,20,cv.width-paidW,50); ctx.fillStyle="#0f172a";ctx.fillText(`Paid ${formatINR(m.received)} | Pending ${formatINR(m.pending)}`,10,90);
}

function renderSettings(){
  appEl.innerHTML=`<section class='card'><h2>Settings</h2><label>Shop Name</label><input id='shopName' value='${state.profile?.shopName||""}'><label>UPI ID</label><input id='upiId' value='${state.profile?.upiId||""}'><label>Language</label><select id='lang'><option>English</option><option>Hindi</option></select><button id='saveSettings' class='btn primary'>Save</button></section>`;
  document.getElementById("saveSettings").onclick=saveSettings;
}

async function saveCustomer(){ await fb.addDoc(fb.collection(db,"customers"),{ userId:state.user.uid, name:val("name"), phone:val("phone"), notes:val("notes"), createdAt:fb.serverTimestamp() }); await bootstrap(); location.hash="#/customers"; }
async function deleteCustomer(id){ if(!confirm("Delete customer?")) return; await fb.deleteDoc(fb.doc(db,"customers",id)); await bootstrap(); renderCustomers(); }
async function saveTransaction(){ await fb.addDoc(fb.collection(db,"transactions"),{ customerId:val("customerId"), amount:Number(val("amount")), dueDate:val("dueDate"), status:val("status"), notes:val("notes"), reminderCount:0, createdAt:fb.serverTimestamp() }); await bootstrap(); location.hash="#/customers"; }
async function togglePaid(id){ const tx=state.transactions.find(t=>t.id===id); await fb.updateDoc(fb.doc(db,"transactions",id),{ status: tx.status==="paid"?"pending":"paid" }); await bootstrap(); router(); }
async function saveSettings(){ await fb.updateDoc(fb.doc(db,"users",state.user.uid),{ shopName:val("shopName"), upiId:val("upiId") }); alert("Saved"); await bootstrap(); }
async function sendReminder(txId, customer){ const tx=state.transactions.find(t=>t.id===txId); const msg=`Hi ${customer.name}, your payment of ₹${tx.amount} is pending. Please clear it soon. Thank you.`; window.open(`https://wa.me/${customer.phone.replace(/\D/g,'')}?text=${encodeURIComponent(msg)}`,'_blank'); await fb.updateDoc(fb.doc(db,"transactions",txId),{ reminderCount:(tx.reminderCount||0)+1, lastReminderSent:new Date().toISOString() }); await bootstrap(); }
function val(id){ return document.getElementById(id).value.trim(); }

async function bootstrap(){
  await loadData();
}
function router(){
  if(!state.user) return renderLogin();
  navProtected(true);
  const r = route();
  if(r.startsWith("#/dashboard")) return renderDashboard();
  if(r.startsWith("#/customers/new")) return renderAddCustomer();
  if(r.startsWith("#/customers")) return renderCustomers();
  if(r.startsWith("#/customer/")) return renderCustomerDetails(r.split("#/customer/")[1]);
  if(r.startsWith("#/transactions/new")) return renderAddTransaction();
  if(r.startsWith("#/analytics")) return renderAnalytics();
  if(r.startsWith("#/settings")) return renderSettings();
  location.hash="#/dashboard";
}

fb.onAuthStateChanged(auth, async user=>{
  state.user = user;
  if(!user){ router(); return; }
  const q=fb.query(fb.collection(db,"users"), fb.where("userId","==",user.uid)); const docs = await fb.getDocs(q);
  if(docs.empty){ await fb.addDoc(fb.collection(db,"users"),{ userId:user.uid, name:user.displayName||"User", phone:user.phoneNumber||"", shopName:"My Shop", upiId:"", planType:"free", createdAt:fb.serverTimestamp() }); }
  const docs2=await fb.getDocs(q); state.profile = docs2.docs[0]?.data();
  await bootstrap();
  if(route()==="#/login") location.hash="#/dashboard"; else router();
});
window.addEventListener("hashchange", router);
logoutBtn.onclick = ()=>fb.signOut(auth);
router();
