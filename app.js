'use strict';

/* Morales Life OS — versão 1.0
   HTML/CSS/JS puros. Firestore é a fonte oficial; o cache persistente do SDK
   mantém os dados usados recentemente disponíveis offline e sincroniza escritas. */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, updateProfile
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  initializeFirestore, getFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, setDoc, deleteDoc, onSnapshot, getDocs, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';


const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAlFwIoBZo0nPJ5xluwRSBajS9f_RFuXLc",
  authDomain: "morales-life-os.firebaseapp.com",
  projectId: "morales-life-os",
  storageBucket: "morales-life-os.firebasestorage.app",
  messagingSenderId: "540371507005",
  appId: "1:540371507005:web:01c9518524e09b7510d754"
};

const FIREBASE_READY = Object.values(FIREBASE_CONFIG).every(v => v && !String(v).includes('COLE_') && !String(v).includes('SEU_'));

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0,10); };
const uid = () => crypto.randomUUID();
const money = cents => (Number(cents || 0) / 100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const cents = value => Math.round((Number(String(value ?? '').replace(',','.')) || 0) * 100);
const dateBR = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR') : 'Sem data';
const dateTime = value => value ? new Date(value).toLocaleString('pt-BR') : '';
const toast = message => { const el=$('#toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove('show'),2600); };
const friendlyError = error => ({
  'auth/invalid-credential':'E-mail ou senha incorretos.',
  'auth/email-already-in-use':'Este e-mail já possui uma conta.',
  'auth/weak-password':'A senha precisa ter pelo menos 6 caracteres.',
  'auth/invalid-email':'Informe um e-mail válido.',
  'auth/network-request-failed':'Falha de conexão. Confira sua internet.',
  'permission-denied':'O Firestore recusou o acesso. Confira as regras de segurança.',
  'unavailable':'Serviço indisponível. Verifique a conexão.'
}[error?.code] || error?.message || 'Ocorreu um erro inesperado.');

let firebaseApp, auth, db, currentUser=null, unsubscribe=null;
let records=[], activeView='painel', editingId=null, editingType=null, authMode='login', searchTerm='';

const MODULES = {
  agenda:{title:'Agenda e rotina',subtitle:'Compromissos, tarefas, hábitos e recorrências.',type:'agenda',fields:[
    ['title','Título','text',true],['date','Data','date',false],['time','Horário','time',false],['category','Categoria','select',false,['Compromisso','Tarefa','Hábito','Rotina','Estudo','Pessoal']],['priority','Prioridade','select',false,['Alta','Média','Baixa']],['repeat','Repetição','select',false,['Não repetir','Diariamente','Dias úteis','Semanalmente','Mensalmente']],['endDate','Repetir até','date',false],['status','Status','select',false,['Pendente','Concluído','Cancelado']],['notes','Observações','textarea',false]]},
  financeiro:{title:'Financeiro',subtitle:'Receitas, despesas, reservas, dívidas e orçamento.',type:'finance',fields:[
    ['kind','Tipo','select',true,['Receita','Despesa','Reserva','Dívida','Investimento']],['title','Descrição','text',true],['amount','Valor (R$)','number',true],['date','Data ou vencimento','date',true],['category','Categoria','text',false],['account','Conta / origem','text',false],['status','Situação','select',true,['Pendente','Pago / recebido']],['installments','Número de parcelas','number',false],['installmentCurrent','Parcela atual','number',false],['recurring','Recorrente?','select',false,['Não','Mensal','Semanal','Anual']],['notes','Observações','textarea',false]]},
  academico:{title:'Acadêmico',subtitle:'Disciplinas, atividades, provas e evolução dos estudos.',type:'academic',fields:[
    ['title','Título / disciplina','text',true],['category','Tipo','select',false,['Disciplina','Trabalho','Prova','Leitura','Aula','Estudo']],['date','Prazo / data','date',false],['time','Horário','time',false],['status','Status','select',false,['Pendente','Em andamento','Concluído']],['priority','Prioridade','select',false,['Alta','Média','Baixa']],['progress','Progresso (%)','number',false],['notes','Anotações','textarea',false]]},
  profissional:{title:'Profissional',subtitle:'Trabalho, clientes, projetos, entregas e metas.',type:'professional',fields:[
    ['title','Título / projeto','text',true],['category','Tipo','select',false,['Trabalho','Projeto','Cliente','Prospecção','Entrega','Meta']],['date','Prazo / data','date',false],['status','Status','select',false,['Pendente','Em andamento','Aguardando','Concluído']],['priority','Prioridade','select',false,['Alta','Média','Baixa']],['value','Valor (R$)','number',false],['contact','Contato','text',false],['notes','Detalhes','textarea',false]]},
  saude:{title:'Saúde',subtitle:'Treinos, hábitos, sono, alimentação e cuidados.',type:'health',fields:[
    ['title','Registro / atividade','text',true],['category','Categoria','select',false,['Treino','Sono','Alimentação','Hidratação','Consulta','Medicação','Hábito','Outro']],['date','Data','date',true],['time','Horário','time',false],['duration','Duração (minutos)','number',false],['quantity','Quantidade / medida','text',false],['status','Status','select',false,['Planejado','Realizado','Adiado']],['notes','Observações','textarea',false]]},
  pessoal:{title:'Social e pessoal',subtitle:'Vida pessoal, relações, eventos, objetivos e lembretes.',type:'personal',fields:[
    ['title','Título','text',true],['category','Categoria','select',false,['Evento','Família','Amigos','Lazer','Objetivo','Lembrete','Outro']],['date','Data','date',false],['time','Horário','time',false],['status','Status','select',false,['Planejado','Concluído','Cancelado']],['notes','Observações','textarea',false]]},
  budget:{title:'Orçamento',subtitle:'Limites mensais por categoria.',type:'budget',fields:[['title','Categoria','text',true],['amount','Limite mensal (R$)','number',true],['month','Mês de referência (AAAA-MM)','month',true],['notes','Observações','textarea',false]]}
};

function initFirebase(){
  if(!FIREBASE_READY) return false;
  firebaseApp=initializeApp(FIREBASE_CONFIG);
  auth=getAuth(firebaseApp);
  try { db=initializeFirestore(firebaseApp,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})}); }
  catch(error){ console.warn('Cache persistente não pôde ser ativado:',error); db=getFirestore(firebaseApp); }
  return true;
}

function showAuth(){ $('#auth').classList.remove('hidden'); $('#app').classList.add('hidden'); }
function showApp(){ $('#auth').classList.add('hidden'); $('#app').classList.remove('hidden'); $('#user-email').textContent=currentUser?.email || 'Conta'; }
function setSync(state,label){ const el=$('#sync-status'); el.className=`sync-status ${state}`; el.innerHTML=`<i></i> ${label}`; }
function setAuthMode(mode){ authMode=mode; $('#auth-submit').textContent=mode==='login'?'Entrar':'Criar conta'; $('#auth-toggle').textContent=mode==='login'?'Criar minha conta':'Já tenho uma conta'; $('#auth-password').autocomplete=mode==='login'?'current-password':'new-password'; $('#auth-error').textContent=''; }

$('#auth-toggle').addEventListener('click',()=>setAuthMode(authMode==='login'?'register':'login'));
$('#auth-form').addEventListener('submit',async event=>{
  event.preventDefault(); $('#auth-error').textContent='';
  if(!FIREBASE_READY){$('#auth-error').textContent='Configure o objeto FIREBASE_CONFIG no início de app.js conforme o README antes de entrar.';return;}
  const email=$('#auth-email').value.trim(),password=$('#auth-password').value;
  $('#auth-submit').disabled=true;
  try{
    if(authMode==='register') await createUserWithEmailAndPassword(auth,email,password);
    else await signInWithEmailAndPassword(auth,email,password);
  }catch(error){$('#auth-error').textContent=friendlyError(error);}
  finally{$('#auth-submit').disabled=false;}
});
$('#logout').addEventListener('click',async()=>{if(confirm('Sair da sua conta?')){if(unsubscribe)unsubscribe();await signOut(auth);}});

function startDataListener(){
  if(unsubscribe)unsubscribe(); records=[]; render(); setSync(navigator.onLine?'online':'offline',navigator.onLine?'Sincronizando':'Offline');
  const ref=collection(db,'users',currentUser.uid,'records');
  unsubscribe=onSnapshot(ref,{includeMetadataChanges:true},snapshot=>{
    records=snapshot.docs.map(d=>({id:d.id,...d.data()})).filter(r=>!r.deleted);
    const pending=snapshot.metadata.hasPendingWrites;
    setSync(!navigator.onLine?'offline':pending?'':'online',!navigator.onLine?'Offline':pending?'Enviando…':'Sincronizado');
    render();
  },error=>{console.error(error);setSync('offline','Falha de sincronização');toast(friendlyError(error));});
}

function recordRef(id){return doc(db,'users',currentUser.uid,'records',id);}
async function saveRecord(data){
  const id=data.id||uid();
  const payload={...data,id,owner:currentUser.uid,updatedAt:Date.now(),updatedAtServer:serverTimestamp(),deleted:false};
  delete payload.id;
  const write=setDoc(recordRef(id),payload,{merge:true});
  toast(navigator.onLine?'Salvando registro…':'Salvo localmente; será sincronizado quando a conexão voltar.');
  write.then(()=>toast('Registro sincronizado.')).catch(error=>toast(friendlyError(error)));
}
async function removeRecord(record){if(!confirm(`Excluir “${record.title||'este registro'}”?`))return;const write=setDoc(recordRef(record.id),{deleted:true,updatedAt:Date.now(),updatedAtServer:serverTimestamp()},{merge:true});toast(navigator.onLine?'Excluindo registro…':'Exclusão salva localmente; será sincronizada depois.');write.then(()=>toast('Registro excluído.')).catch(error=>toast(friendlyError(error)));}

const VIEW_NAMES={painel:'Visão geral',agenda:'Agenda e rotina',financeiro:'Financeiro',academico:'Acadêmico',profissional:'Profissional',saude:'Saúde','pessoal':'Social e pessoal',assistente:'Assistente interno',dados:'Dados e backup',configuracoes:'Configurações'};
function go(view){location.hash=view;}
function navigate(){activeView=(location.hash||'#painel').slice(1);if(!VIEW_NAMES[activeView])activeView='painel';$('#page-context').textContent=VIEW_NAMES[activeView];$$('#menu a').forEach(a=>a.classList.toggle('active',a.dataset.view===activeView));$('#sidebar').classList.remove('open');render();}
window.addEventListener('hashchange',navigate);
$('#mobile-menu').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
document.addEventListener('click',event=>{if(window.innerWidth<=700&&!$('#sidebar').contains(event.target)&&!$('#mobile-menu').contains(event.target))$('#sidebar').classList.remove('open');});
$('#quick-add').addEventListener('click',()=>openRecordDialog(activeView==='financeiro'?'financeiro':activeView==='agenda'?'agenda':activeView==='academico'?'academico':activeView==='profissional'?'profissional':activeView==='saude'?'saude':activeView==='pessoal'?'pessoal':'agenda'));

function fieldMarkup(field,value=''){
  const [name,label,type,required,options]=field;let control='';
  if(type==='select')control=`<select name="${name}" ${required?'required':''}>${(options||[]).map(v=>`<option ${String(value)===v?'selected':''} value="${esc(v)}">${esc(v)}</option>`).join('')}</select>`;
  else if(type==='textarea')control=`<textarea name="${name}" ${required?'required':''}>${esc(value)}</textarea>`;
  else control=`<input name="${name}" type="${type}" value="${esc(value)}" ${required?'required':''} ${type==='number'?'min="0" step="0.01"':''}>`;
  return `<label class="${type==='textarea'?'wide':''}">${label}${control}</label>`;
}
function openRecordDialog(module,record=null){
  const schema=MODULES[module];if(!schema)return;
  editingId=record?.id||null;editingType=module;
  $('#dialog-title').textContent=record?'Editar registro':`Novo · ${schema.title}`;
  const fields=schema.fields.map(field=>{
    let val=record?.[field[0]]??'';
    if(field[0]==='date'&&!val)val=today();
    if(field[0]==='status'&&!val)val=module==='financeiro'?'Pendente':module==='agenda'?'Pendente':module==='academico'?'Pendente':'Planejado';
    if(field[0]==='priority'&&!val)val='Média';
    if(field[0]==='kind'&&!val)val='Despesa';
    if(field[0]==='installments'&&!val)val=1;
    if(field[0]==='month'&&!val)val=today().slice(0,7);
    if(field[0]==='amount'&&record)val=(Number(record.amount||0)/100).toFixed(2);
    if(field[0]==='value'&&record)val=(Number(record.value||0)/100).toFixed(2);
    return fieldMarkup(field,val);
  }).join('');
  $('#dialog-fields').innerHTML=fields;
  $('#record-dialog').showModal();
}
function closeDialog(){$('#record-dialog').close();}
$('#dialog-close').addEventListener('click',closeDialog);$('#dialog-cancel').addEventListener('click',closeDialog);
$('#record-form').addEventListener('submit',async event=>{
  event.preventDefault();const schema=MODULES[editingType];if(!schema)return;
  const form=new FormData(event.currentTarget),data={};
  schema.fields.forEach(([name,,type])=>{let value=form.get(name);if(type==='number'&&(name==='amount'||name==='value'))value=cents(value);else if(type==='number')value=Number(value||0);data[name]=value??'';});
  if(editingId)data.id=editingId;
  try{await saveRecord({...data,module:editingType,createdAt:records.find(r=>r.id===editingId)?.createdAt||Date.now()});closeDialog();}
  catch(error){toast(friendlyError(error));}
});

function moneyFinance(){
  const tx=records.filter(r=>r.module==='financeiro');
  const total={income:0,expense:0,reserve:0,committed:0,receivable:0,debt:0,invest:0};
  tx.forEach(r=>{const amount=Number(r.amount||0);if(r.kind==='Receita'){if(r.status==='Pago / recebido')total.income+=amount;else total.receivable+=amount;}else if(r.kind==='Despesa'){if(r.status==='Pago / recebido')total.expense+=amount;else total.committed+=amount;}else if(r.kind==='Reserva')total.reserve+=amount;else if(r.kind==='Dívida')total.debt+=amount;else if(r.kind==='Investimento')total.invest+=amount;});
  total.free=total.income-total.expense-total.reserve-total.committed;
  return total;
}
function moneyBar(f){const segments=[['Disponível',Math.max(0,f.free),'#8eb49a'],['Reservado',f.reserve,'#8fa9c9'],['A pagar',f.committed,'#d8b77d']];const sum=segments.reduce((a,x)=>a+x[1],0)||1;return `<div class="bar">${segments.map(x=>`<i style="width:${x[1]/sum*100}%;background:${x[2]}"></i>`).join('')}</div><div class="legend">${segments.map(x=>`<div><small style="--dot:${x[2]}">${x[0]}</small><b>${money(x[1])}</b></div>`).join('')}<div><small style="--dot:#aaa">A receber</small><b>${money(f.receivable)}</b></div></div>`;}
function visibleRecords(module){let arr=records.filter(r=>r.module===module);if(searchTerm)arr=arr.filter(r=>JSON.stringify(r).toLowerCase().includes(searchTerm.toLowerCase()));return arr.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||(b.updatedAt||0)-(a.updatedAt||0));}
function recordCard(r,module){let value='';if(module==='financeiro')value=`<span class="record-value ${r.kind==='Receita'?'positive':''}">${r.kind==='Despesa'?'−':r.kind==='Receita'?'+':''}${money(r.amount)}</span>`;else if(module==='profissional'&&r.value)value=`<span class="record-value">${money(r.value)}</span>`;
 const meta=[r.date?dateBR(r.date):'',r.time||'',r.category||r.kind||'',r.status||'',r.priority?`Prioridade ${r.priority}`:'',r.repeat&&r.repeat!=='Não repetir'?`Repete: ${r.repeat}`:''].filter(Boolean).join(' · ');
 const statusClass=['Concluído','Pago / recebido','Realizado'].includes(r.status)?'green':['Pendente','Em andamento'].includes(r.status)?'amber':'';
 return `<article class="record"><div><div class="record-title">${esc(r.title||r.kind||'Registro')}</div><div class="record-meta">${esc(meta)}</div>${r.notes?`<div class="record-meta">${esc(r.notes)}</div>`:''}</div><div class="record-side">${value}${r.status?`<span class="tag ${statusClass}">${esc(r.status)}</span>`:''}<div class="record-actions"><button class="mini-button" data-edit="${r.id}" data-module="${module}">Editar</button><button class="mini-button" data-delete="${r.id}">Excluir</button></div></div></article>`;
}
function modulePage(module){const schema=MODULES[module],arr=visibleRecords(module);let extra='';
 if(module==='financeiro'){const f=moneyFinance();const budgets=records.filter(r=>r.module==='budget');extra=`<div class="grid three section-gap"><div class="card"><span class="metric-label">Dinheiro disponível</span><div class="metric ${f.free<0?'negative':'positive'}">${money(f.free)}</div></div><div class="card"><span class="metric-label">Reservado</span><div class="metric">${money(f.reserve)}</div></div><div class="card"><span class="metric-label">Comprometido</span><div class="metric">${money(f.committed)}</div></div></div><div class="card section-gap"><h2>Distribuição do dinheiro</h2>${moneyBar(f)}<p class="hint">O cálculo considera receitas recebidas, despesas pagas, reservas e despesas pendentes. Dívidas e investimentos ficam destacados nos registros, sem serem somados novamente ao caixa.</p></div><div class="card section-gap"><div class="metric-row"><h2>Orçamento mensal</h2><button class="mini-button" data-new="budget">＋ Categoria</button></div><div class="record-list">${budgets.map(b=>`<div class="record"><div><div class="record-title">${esc(b.title)}</div><div class="record-meta">${esc(b.month||'')}</div></div><div class="record-side"><span class="record-value">${money(b.amount)}</span><div class="record-actions"><button class="mini-button" data-edit="${b.id}" data-module="budget">Editar</button><button class="mini-button" data-delete="${b.id}">Excluir</button></div></div></div>`).join('')||'<p class="empty">Nenhum limite mensal cadastrado.</p>'}</div></div>`;}
 return `<div class="page-head"><div><h1>${schema.title}</h1><p>${schema.subtitle}</p></div><button class="primary" data-new="${module}">＋ Novo registro</button></div>${extra}<div class="card section-gap"><div class="metric-row"><h2>Registros</h2><span class="tag">${arr.length} item(ns)</span></div><div class="filters"><input id="record-search" type="search" placeholder="Buscar registros..." value="${esc(searchTerm)}"></div><div class="record-list">${arr.map(r=>recordCard(r,module)).join('')||'<p class="empty">Nenhum registro ainda. Adicione o primeiro para começar.</p>'}</div></div>`;
}

function dashboard(){
 const f=moneyFinance(),todayTasks=records.filter(r=>r.module==='agenda'&&r.date===today()&&r.status!=='Concluído'&&r.status!=='Cancelado').sort((a,b)=>(a.time||'').localeCompare(b.time||''));
 const late=records.filter(r=>['agenda','academico','profissional'].includes(r.module)&&r.date&&r.date<today()&&!['Concluído','Cancelado'].includes(r.status));
 const bills=records.filter(r=>r.module==='financeiro'&&r.kind==='Despesa'&&r.status!=='Pago / recebido').sort((a,b)=>(a.date||'').localeCompare(b.date||''));
 const alertHtml=[...late.map(r=>`<div class="alert">Prazo atrasado: ${esc(r.title)} · ${dateBR(r.date)}</div>`),...bills.filter(r=>r.date<today()).map(r=>`<div class="alert red">Conta vencida: ${esc(r.title)} · ${money(r.amount)}</div>`),...(f.free<0?[`<div class="alert red">Seus compromissos superam o dinheiro livre em ${money(-f.free)}.</div>`]:[])].join('');
 const upcoming=records.filter(r=>r.date&&r.date>=today()&&r.module!=='financeiro'&&!['Concluído','Cancelado'].includes(r.status)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
 return `<div class="welcome"><div class="eyebrow-large">${new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).toUpperCase()}</div><h1>Seu espaço. Sua evolução.</h1><p>Uma visão clara do que importa agora.</p></div>${alertHtml}<div class="grid three"><div class="card"><span class="metric-label">Disponível agora</span><div class="metric ${f.free<0?'negative':'positive'}">${money(f.free)}</div><span class="metric-label">Após reservas e contas pendentes</span></div><div class="card"><span class="metric-label">Compromissos de hoje</span><div class="metric">${todayTasks.length}</div><span class="metric-label">Agenda e rotina</span></div><div class="card"><span class="metric-label">Prazos atrasados</span><div class="metric ${late.length?'negative':''}">${late.length}</div><span class="metric-label">Agenda, estudos e trabalho</span></div></div><div class="grid section-gap"><div class="card"><h2>Seu dinheiro</h2>${moneyBar(f)}<p class="hint">${money(f.receivable)} a receber · ${money(f.debt)} em dívidas cadastradas · ${money(f.invest)} em investimentos registrados</p><button class="mini-button" data-go="financeiro">Abrir financeiro →</button></div><div class="card"><h2>Hoje</h2><div class="record-list">${todayTasks.map(r=>recordCard(r,'agenda')).join('')||'<p class="empty">Nenhum compromisso marcado para hoje.</p>'}</div><button class="mini-button" data-go="agenda">Abrir agenda →</button></div><div class="card"><h2>Próximos compromissos</h2><div class="record-list">${upcoming.map(r=>recordCard(r,r.module)).join('')||'<p class="empty">Nenhum compromisso futuro cadastrado.</p>'}</div></div><div class="card"><h2>Contas a pagar</h2><div class="record-list">${bills.slice(0,5).map(r=>recordCard(r,'financeiro')).join('')||'<p class="empty">Nenhuma conta pendente.</p>'}</div></div></div><div class="section-gap"><h2>Adicionar rapidamente</h2><div class="quick-grid"><button class="quick-card" data-new="agenda"><b>＋ Agenda</b><span>Tarefa ou compromisso</span></button><button class="quick-card" data-new="financeiro"><b>＋ Financeiro</b><span>Receita ou despesa</span></button><button class="quick-card" data-new="academico"><b>＋ Acadêmico</b><span>Estudo ou atividade</span></button><button class="quick-card" data-new="profissional"><b>＋ Profissional</b><span>Projeto ou entrega</span></button></div></div>`;
}

function assistant(){return `<div class="page-head"><div><h1>Assistente interno</h1><p>Ajuda local baseada nos dados registrados no Morales Life OS.</p></div><span class="tag green">Sem API externa</span></div><div class="assistant-box"><h2>O que você quer consultar?</h2><p>Faça perguntas sobre seu financeiro, agenda, prazos e registros. As respostas são calculadas no próprio navegador.</p><div class="assistant-input"><input id="assistant-question" placeholder="Ex.: quanto tenho disponível? Quais tarefas estão atrasadas?"><button class="primary" id="assistant-send">Consultar</button></div><div id="assistant-answer" class="assistant-answer">Olá! Posso consultar seus dados cadastrados. Experimente perguntar sobre saldo disponível, contas pendentes, tarefas de hoje, atrasos ou resumo financeiro.</div></div><div class="grid section-gap"><div class="card"><h2>Consultas rápidas</h2><div class="record-list"><button class="mini-button" data-question="Faça um resumo financeiro">Resumo financeiro</button><button class="mini-button" data-question="Quais são minhas tarefas de hoje?">Tarefas de hoje</button><button class="mini-button" data-question="O que está atrasado?">Prazos atrasados</button><button class="mini-button" data-question="Quais contas ainda preciso pagar?">Contas pendentes</button></div></div><div class="card"><h2>Limites do assistente</h2><p class="hint">Este assistente não é um modelo generativo como o ChatGPT. Ele interpreta palavras-chave e calcula respostas com base nos registros do sistema. Não envia seus dados para serviços externos.</p></div></div>`;}
function assistantAnswer(question){const q=question.toLowerCase(),f=moneyFinance();const tasks=records.filter(r=>r.module==='agenda'&&r.status!=='Concluído'&&r.status!=='Cancelado');const late=records.filter(r=>['agenda','academico','profissional'].includes(r.module)&&r.date&&r.date<today()&&!['Concluído','Cancelado'].includes(r.status));const bills=records.filter(r=>r.module==='financeiro'&&r.kind==='Despesa'&&r.status!=='Pago / recebido');
 if(/finance|dinheiro|saldo|resumo|dispon[ií]vel|orçamento/.test(q))return `RESUMO FINANCEIRO\n\nDisponível: ${money(f.free)}\nReservado: ${money(f.reserve)}\nContas comprometidas: ${money(f.committed)}\nA receber: ${money(f.receivable)}\nDívidas cadastradas: ${money(f.debt)}\nInvestimentos cadastrados: ${money(f.invest)}\n\n${f.free<0?'Atenção: seus compromissos superam o dinheiro livre.':'O saldo disponível está positivo conforme os lançamentos cadastrados.'}`;
 if(/hoje|agenda|taref|compromisso/.test(q)){const list=tasks.filter(r=>r.date===today());return list.length?`COMPROMISSOS DE HOJE\n\n${list.map(r=>`• ${r.time||'Sem horário'} — ${r.title}`).join('\n')}`:'Você não tem tarefas pendentes cadastradas para hoje.';}
 if(/atras|vencid|prazo/.test(q)){return late.length?`PENDÊNCIAS ATRASADAS\n\n${late.map(r=>`• ${r.title} — ${dateBR(r.date)} (${r.module})`).join('\n')}`:'Não encontrei prazos atrasados nos registros atuais.';}
 if(/conta|pagar|despesa/.test(q)){return bills.length?`CONTAS A PAGAR\n\n${bills.map(r=>`• ${r.title}: ${money(r.amount)} — ${dateBR(r.date)}`).join('\n')}\n\nTotal pendente: ${money(f.committed)}`:'Não há despesas pendentes cadastradas.';}
 if(/estud|acad[eê]m/.test(q)){const a=records.filter(r=>r.module==='academico');return `REGISTROS ACADÊMICOS\n\n${a.length} registro(s).\n${a.slice(0,10).map(r=>`• ${r.title} — ${r.status||'Sem status'}`).join('\n')||'Nenhum registro acadêmico ainda.'}`;}
 if(/trabalh|profission|cliente|projeto/.test(q)){const a=records.filter(r=>r.module==='profissional');return `REGISTROS PROFISSIONAIS\n\n${a.length} registro(s).\n${a.slice(0,10).map(r=>`• ${r.title} — ${r.status||'Sem status'}`).join('\n')||'Nenhum registro profissional ainda.'}`;}
 return 'Ainda não reconheço essa consulta. Posso responder sobre: resumo financeiro, saldo disponível, contas a pagar, tarefas de hoje, prazos atrasados, estudos e projetos profissionais.';
}

function dataPage(){return `<div class="page-head"><div><h1>Dados e backup</h1><p>Exporte seus dados e mantenha uma cópia independente da nuvem.</p></div></div><div class="grid"><div class="card"><h2>Exportar dados</h2><p class="hint">Baixe todos os registros em JSON ou CSV. O PDF pode ser gerado pela opção de impressão do navegador.</p><div class="data-actions"><button class="primary" id="export-json">Exportar JSON</button><button class="secondary" id="export-csv">Exportar CSV</button><button class="secondary" id="export-pdf">Imprimir / PDF</button></div></div><div class="card"><h2>Restaurar backup JSON</h2><p class="hint">Os registros do arquivo serão mesclados com os atuais. Se houver o mesmo ID, prevalece a versão mais recente.</p><input type="file" id="import-json" accept="application/json"></div><div class="card"><h2>Estado da sincronização</h2><p class="hint">O Firestore mantém cache local dos documentos consultados e enfileira alterações offline. Quando a conexão retorna, o SDK sincroniza automaticamente. Em edições concorrentes do mesmo documento, a última gravação prevalece.</p><p class="metric-label">Registros carregados</p><div class="metric">${records.length}</div></div><div class="card"><h2>Privacidade</h2><p class="hint">Cada registro é salvo no caminho da conta autenticada. As regras de segurança impedem que outro usuário leia ou altere seus documentos. Faça backups periódicos em local seguro.</p></div></div>`;}
function settingsPage(){return `<div class="page-head"><div><h1>Configurações</h1><p>Informações da conta e preferências do sistema.</p></div></div><div class="card"><h2>Conta</h2><p class="hint">Sessão atual: ${esc(currentUser?.email||'')}</p><p class="hint">Identificador da conta: ${esc(currentUser?.uid||'')}</p><button class="secondary" id="settings-logout">Sair da conta</button></div><div class="card section-gap"><h2>Sobre o armazenamento</h2><p class="hint">Fonte oficial: Cloud Firestore. Cache offline persistente: IndexedDB gerenciado pelo SDK do Firebase. O cache pode conter dados pessoais neste dispositivo; use apenas aparelhos confiáveis e encerre a sessão em dispositivos compartilhados.</p></div>`;}

function render(){if(!currentUser)return;const root=$('#view');switch(activeView){case'painel':root.innerHTML=dashboard();break;case'assistente':root.innerHTML=assistant();break;case'dados':root.innerHTML=dataPage();break;case'configuracoes':root.innerHTML=settingsPage();break;default:root.innerHTML=modulePage(activeView);}}

document.addEventListener('click',async event=>{
 const target=event.target.closest('[data-new],[data-edit],[data-delete],[data-go],[data-question],#assistant-send,#export-json,#export-csv,#export-pdf,#settings-logout');if(!target)return;
 if(target.dataset.new){openRecordDialog(target.dataset.new);return;}
 if(target.dataset.edit){const r=records.find(x=>x.id===target.dataset.edit);if(r)openRecordDialog(target.dataset.module||r.module,r);return;}
 if(target.dataset.delete){const r=records.find(x=>x.id===target.dataset.delete);if(r)try{await removeRecord(r);}catch(e){toast(friendlyError(e));}return;}
 if(target.dataset.go){go(target.dataset.go);return;}
 if(target.dataset.question){$('#assistant-question').value=target.dataset.question;$('#assistant-answer').textContent=assistantAnswer(target.dataset.question);return;}
 if(target.id==='assistant-send'){const q=$('#assistant-question').value.trim();$('#assistant-answer').textContent=q?assistantAnswer(q):'Digite uma pergunta.';return;}
 if(target.id==='export-json'){await exportJSON();return;}
 if(target.id==='export-csv'){exportCSV();return;}
 if(target.id==='export-pdf'){window.print();return;}
 if(target.id==='settings-logout'){$('#logout').click();}
});
document.addEventListener('input',event=>{if(event.target.id==='record-search'){searchTerm=event.target.value;const pos=event.target.selectionStart;render();const input=$('#record-search');if(input){input.focus();input.setSelectionRange(pos,pos);}}});

function download(name,content,mime){const blob=new Blob([content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function exportJSON(){const payload={app:'morales-life-os',version:1,exportedAt:new Date().toISOString(),uid:currentUser.uid,records:records.map(r=>({...r}))};download(`morales-life-os-${today()}.json`,JSON.stringify(payload,null,2),'application/json');toast('Backup JSON exportado.');}
function exportCSV(){const headers=['id','module','title','kind','amount','date','time','category','status','priority','notes','updatedAt'];const quote=v=>`"${String(v??'').replace(/"/g,'""')}"`;const lines=[headers.join(';'),...records.map(r=>headers.map(k=>quote(k==='amount'?Number(r[k]||0)/100:r[k])).join(';'))];download(`morales-life-os-${today()}.csv`,'\ufeff'+lines.join('\n'),'text/csv;charset=utf-8');toast('CSV exportado.');}
async function importJSON(file){const data=JSON.parse(await file.text());if(data.app!=='morales-life-os'||!Array.isArray(data.records))throw new Error('Arquivo não reconhecido como backup do Morales Life OS.');if(!confirm(`Importar ${data.records.length} registro(s)? Os dados serão mesclados com os atuais.`))return;for(const item of data.records){if(!item.id||!item.module)continue;const existing=records.find(r=>r.id===item.id);if(!existing||Number(item.updatedAt||0)>Number(existing.updatedAt||0)){const copy={...item,owner:currentUser.uid,updatedAt:Date.now(),updatedAtServer:serverTimestamp()};delete copy.id;setDoc(recordRef(item.id),copy,{merge:true}).catch(error=>toast(friendlyError(error)));}}toast('Backup importado.');}
document.addEventListener('change',async event=>{if(event.target.id==='import-json'&&event.target.files[0]){try{await importJSON(event.target.files[0]);}catch(e){toast(friendlyError(e));}finally{event.target.value='';}}});

window.addEventListener('online',()=>setSync('online','Reconectando…'));window.addEventListener('offline',()=>setSync('offline','Offline'));

if(!FIREBASE_READY){showAuth();$('#auth-error').textContent='Configuração Firebase pendente. Abra README.md e preencha FIREBASE_CONFIG no início de app.js.';}
else{
 try{initFirebase();onAuthStateChanged(auth,user=>{currentUser=user;if(user){showApp();startDataListener();navigate();}else{if(unsubscribe)unsubscribe();records=[];showAuth();}});}
 catch(error){console.error(error);showAuth();$('#auth-error').textContent=`Falha ao iniciar Firebase: ${friendlyError(error)}`;}
}

if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.warn));
