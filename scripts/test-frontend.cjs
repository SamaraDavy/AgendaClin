const fs=require("fs"),vm=require("vm"),assert=require("assert");
const selectors=new Map(), elements=new Map();
function el(id){if(!elements.has(id)) elements.set(id,{value:"",textContent:"",hidden:false,innerHTML:"",dataset:{},classList:{toggle(){}},setAttribute(){},getAttribute(){return ""},querySelectorAll(){return []},querySelector(){return el("sub")},replaceChildren(){},addEventListener(){}});return elements.get(id)}
const ctx=vm.createContext({console,Date,Intl,Array,Object,String,Number,Math,Set,Promise,
  $:el, escapeHtml:s=>String(s??"").replace(/</g,"&lt;"), icon:()=>"<svg></svg>", api:()=>new Promise(()=>{}),
  document:{querySelectorAll:s=>selectors.get(s)||[],addEventListener(){},hidden:false}, window:{addEventListener(){}},
  localStorage:{getItem(){return null},setItem(){}},matchMedia:()=>({matches:false,addEventListener(){}}),setInterval(){},clearTimeout(){},setTimeout(){},
  location:{hash:"",replace(){}}});
vm.runInContext(fs.readFileSync("AgendaClin/wwwroot/painel.js","utf8"),ctx);
const run=(code)=>vm.runInContext(code,ctx);
run(`state.config={hoje:"2027-02-02", fusoHorario:"America/Bahia", inicioExpediente:8,fimExpediente:18}; state.focus="2027-02-02"; state.session={perfil:"Recepcionista"}; state.catalog.profissionais=[{id:1,nome:"Dra Ana"},{id:2,nome:"Dr João"}]; clinicNow=()=>"2027-02-02T08:00";
state.items=[{id:1,cliente:{id:1,nome:"José",telefone:"71991234567"},profissional:state.catalog.profissionais[0],servico:{nome:"Consulta"},status:"Agendado",inicio:"2027-02-02T08:15",fim:"2027-02-02T08:45"}]; state.todayItems=state.items;`);
assert.deepEqual([...run("periodRange()")],["2027-02-01","2027-02-05"]);
run('state.period="day";renderAgenda()');assert.equal(el("metric-total").textContent,1);assert.equal(el("metric-free").textContent,76);assert(el("calendar-body").innerHTML.includes('data-slot="2027-02-02T08:15"'));
el("professional-filter").value="1";run("renderAgenda()");assert(!el("calendar-body").innerHTML.includes('data-slot="2027-02-02T08:15"'));assert(el("calendar-body").innerHTML.includes('data-slot="2027-02-02T08:45"'));
run('state.period="month";renderAgenda()');assert.deepEqual([...run("periodRange()")],["2027-02-01","2027-02-28"]);assert.equal((el("month-view").innerHTML.match(/class="month-day"/g)||[]).length,28);
run('state.focus="2028-02-02"');assert.deepEqual([...run("periodRange()")],["2028-02-01","2028-02-29"]);
run('state.focus="2027-12-15"');assert.deepEqual([...run("periodRange()")],["2027-12-01","2027-12-31"]);
run('state.focus="2027-02-02";state.view="list";renderAgenda()');assert(el("list-view").innerHTML.includes("data-quick-confirm"));assert(el("list-view").innerHTML.includes("data-quick-cancel"));
run('state.catalog.clientes=[{id:1,nome:"José Santos",telefone:"(71) 99123-4567"},{id:2,nome:"Maria",telefone:"(71) 99000-5555"}]; state.page="clientes"');
el("directory-search").value="99123";run("renderDirectory()");assert.equal(el("directory-count").textContent,"1 registro");assert(el("directory-table").innerHTML.includes("José Santos"));
el("directory-search").value="jose";run("renderDirectory()");assert.equal(el("directory-count").textContent,"1 registro");
console.log("PASS pure front logic: weekly/day/month ranges; leap year; slots and capacity by professional; list actions; name/telephone filtering.");
