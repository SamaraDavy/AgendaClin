const fs=require("fs"),vm=require("vm"),assert=require("assert");
const selectors=new Map(), elements=new Map();
function el(id){if(!elements.has(id)) elements.set(id,{value:"",textContent:"",hidden:false,innerHTML:"",dataset:{},classList:{toggle(){}},setAttribute(){},getAttribute(){return ""},querySelectorAll(){return []},querySelector(){return el("sub")},replaceChildren(){},addEventListener(){},showModal(){this.open=true},close(){this.open=false}});return elements.get(id)}
const ctx=vm.createContext({console,Date,Intl,Array,Object,String,Number,Math,Set,Promise,
  $:el, escapeHtml:s=>String(s??"").replace(/</g,"&lt;"), icon:()=>"<svg></svg>", api:()=>new Promise(()=>{}),
  document:{querySelectorAll:s=>selectors.get(s)||[],addEventListener(){},hidden:false}, window:{addEventListener(){}},
  localStorage:{getItem(){return null},setItem(){}},matchMedia:()=>({matches:false,addEventListener(){}}),setInterval(){},clearTimeout(){},setTimeout(){},
  location:{hash:"",replace(){}}});
vm.runInContext(fs.readFileSync("AgendaClin/wwwroot/painel.js","utf8"),ctx);
const run=(code)=>vm.runInContext(code,ctx);
run(`state.config={hoje:"2027-02-02", fusoHorario:"America/Bahia", inicioExpediente:8,fimExpediente:18}; state.focus="2027-02-02"; state.session={perfil:"Recepcionista"}; state.catalog.profissionais=[{id:1,nome:"Dra Ana"},{id:2,nome:"Dr João"}]; clinicNow=()=>"2027-02-02T08:00";
state.items=[{id:1,cliente:{id:1,nome:"José",telefone:"71991234567"},profissional:state.catalog.profissionais[0],servico:{nome:"Consulta"},status:"Agendado",inicio:"2027-02-02T08:15",fim:"2027-02-02T08:45"}]; state.todayItems=state.items; state.summaryReady=true;`);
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
// Resumo diário: os mesmos registros alimentam os cards e os detalhes.
el("professional-filter").value="";
run(`state.page="agenda"; state.todayItems=[
  {...state.items[0],id:1,status:"Agendado"},
  {...state.items[0],id:2,status:"Confirmado",inicio:"2027-02-02T09:00",fim:"2027-02-02T09:45"},
  {...state.items[0],id:3,status:"Faltou",inicio:"2027-02-02T10:00",fim:"2027-02-02T10:45"},
  {...state.items[0],id:4,status:"Cancelado",inicio:"2027-02-02T11:00",fim:"2027-02-02T11:30"},
  {...state.items[0],id:5,profissional:state.catalog.profissionais[1],status:"Confirmado",inicio:"2027-02-02T12:00",fim:"2027-02-02T12:30"}
]; renderSummary();`);
assert.equal(el("metric-total").textContent,4);
assert.equal(el("metric-confirmed").textContent,2);
assert.equal(el("metric-absent").textContent,1);
assert.deepEqual([...run("metricSnapshot().confirmed.map(x=>x.id)")],[2,5]);
assert.deepEqual([...run("metricSnapshot().absent.map(x=>x.id)")],[3]);
assert(!run("metricSnapshot().total.some(x=>x.id===4)"));
assert.equal(run("metricSnapshot().free.length"),el("metric-free").textContent);
assert(run('metricSnapshot().free.some(x=>x.professional.id===1 && x.start==="2027-02-02T11:00")'));
assert(!run('metricSnapshot().free.some(x=>x.professional.id===1 && x.start==="2027-02-02T09:30")'));
el("professional-filter").value="2";run("renderSummary()");
assert.equal(el("metric-total").textContent,1);
assert.equal(el("metric-confirmed").textContent,1);
assert.equal(el("metric-absent").textContent,0);
assert(run("metricSnapshot().free.every(x=>x.professional.id===2)"));
assert.equal(run('accountIdentity({nome:"Recepção Demo",perfil:"Recepcionista"}).name'),"Recepção");
assert.equal(run('accountIdentity({nome:"Ana Silva",perfil:"Recepcionista"}).name'),"Ana Silva");
assert.equal(run('accountIdentity({nome:"Recepção Demo",perfil:"Recepcionista"}).initials'),"R");
assert.equal(run("appointmentDuration(state.todayItems[1])"),45);
run('metricDetails("confirmed")');
assert(el("dialog").innerHTML.includes("Consultas confirmadas hoje"));
assert(el("dialog").innerHTML.includes('data-summary-event="5"'));
assert(!el("dialog").innerHTML.includes('data-summary-event="2"'));
run('metricDetails("free")');
assert(el("dialog").innerHTML.includes("Horários livres hoje"));
assert(el("dialog").innerHTML.includes('data-professional="2"'));
assert(!el("dialog").innerHTML.includes('data-professional="1"'));
run('metricDetails("absent")');
assert(el("dialog").innerHTML.includes("Nenhum registro para este indicador hoje."));

run("state.summaryReady=false;renderSummary()");
assert.equal(el("metric-free").textContent,"–");
run(`state.page="usuarios"; state.session={perfil:"Administrador"}; state.catalog.usuarios=[
  {id:1,nome:"Ana",login:"ana",ativo:true},
  {id:2,nome:"Beto",login:"beto",ativo:false}
];`);
el("directory-search").value="";run("renderDirectory()");
assert(el("directory-table").innerHTML.includes('class="status user-active">Ativo'));
assert(el("directory-table").innerHTML.includes('class="status user-inactive">Inativo'));
assert(el("directory-table").innerHTML.includes('data-user-status="1">Desativar'));
assert(el("directory-table").innerHTML.includes('data-user-status="2">Reativar'));
run("promptUserStatus(state.catalog.usuarios[0])");
assert(el("dialog").innerHTML.includes("Desativar usuário?"));
assert(el("dialog").innerHTML.includes("histórico serão preservados"));
run("promptUserStatus(state.catalog.usuarios[1])");
assert(el("dialog").innerHTML.includes("Reativar usuário?"));
assert(el("dialog").innerHTML.includes("entrar novamente"));
run('state.session={perfil:"Recepcao"};renderDirectory()');
assert(!el("directory-table").innerHTML.includes("data-user-status="));
console.log("PASS: status e ações de usuários, confirmação e permissão de interface.");
console.log("PASS: períodos da agenda, filtros, indicadores interativos, listas dos indicadores, intervalos por profissional e identidade da conta.");
