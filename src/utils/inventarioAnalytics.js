import { chaveInventario } from './inventarioChaves';
// Fase 4: consultas deterministicas e auditaveis de inventarios.
// Nao calcula acuracidade sem metodologia aprovada.
const normal = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const num = v => {if(v===null||v===undefined||v==='')return null; const n=Number(v);return Number.isFinite(n)?n:null};
const brl = n => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
const inteiro = n => new Intl.NumberFormat('pt-BR').format(n);
const mesLabel = (a,m) => `${String(m).padStart(2,'0')}/${a}`;
const safe = s => String(s??'').replace(/\|/g,'/').replace(/[\r\n]/g,' ');
const table = (cols,rows) => `| ${cols.join(' | ')} |\n| ${cols.map(()=>':---').join(' | ')} |\n${rows.map(r=>`| ${r.map(safe).join(' | ')} |`).join('\n')}`;
const campo = (r,k) => num(r[k]);
function somar(rows,key) {let soma=0,validos=0;for(const r of rows){const v=campo(r,key);if(v!==null){soma+=v;validos++}}return {soma,validos}}
function agrupar(rows,chave){const m=new Map();for(const r of rows){const k=chave(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m}
export function consultarInventarios(dados, pergunta, contexto={}) {
 const t=normal(pergunta);
 if(!/\b(inventari\w*|acuracidade|divergenc\w*|contagem fisica)\b/.test(t))return null;
 if(!Array.isArray(dados)||!dados.length)return {ok:false,texto:'Não há dados de inventário disponíveis na memória para este perfil.'};
 if(/\bacuracidade\b/.test(t))return {ok:false,texto:'Acuracidade ainda não habilitada: precisamos confirmar a fórmula e a unidade de contagem para não apresentar um percentual incorreto.'};
 const anoMatch=t.match(/\b(20\d{2})\b/);
 const anos=[...new Set(dados.map(r=>Number(r.ano_referencia)).filter(Number.isInteger))].sort((a,b)=>a-b);
 const ano=anoMatch?Number(anoMatch[1]):contexto.inventarioAno||anos.at(-1);
 const meses={janeiro:1,fevereiro:2,marco:3,abril:4,maio:5,junho:6,julho:7,agosto:8,setembro:9,outubro:10,novembro:11,dezembro:12};
 const nomeMes=t.match(/\b(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/);
 const mesBarra=t.match(/\b(0?[1-9]|1[0-2])\s*\/\s*20\d{2}\b/);
 const mes=mesBarra?Number(mesBarra[1]):nomeMes?meses[nomeMes[1]]:null;
 let filtrados=dados.filter(r=>Number(r.ano_referencia)===ano && (mes===null||Number(r.mes_referencia)===mes));
 const escopo=/\b(ativas|ativa|sem gerenciais)\b/.test(t)?'ativas':/\b(gerenciais|gerencial)\b/.test(t)?'gerenciais':contexto.inventarioEscopo||null;
 if(escopo)filtrados=filtrados.filter(r=>{const ger=normal(r.empresa_nome).includes('gerencial');return escopo==='ativas'?!ger:ger});
 if(!filtrados.length)return {ok:false,texto:`Nenhum registro de inventário encontrado para ${mes?mesLabel(ano,mes):ano} no escopo autorizado.`};
 const financeiros=filtrados.filter(r=>campo(r,'diferenca_val')!==null);
 if(!financeiros.length)return {ok:false,texto:'A base selecionada não possui valores válidos em diferenca_val; não é seguro calcular divergências financeiras.'};
 const liquido=somar(financeiros,'diferenca_val').soma;
 const absoluto=financeiros.reduce((s,r)=>s+Math.abs(campo(r,'diferenca_val')),0);
 const positivos=financeiros.reduce((s,r)=>s+Math.max(campo(r,'diferenca_val'),0),0);
 const negativos=financeiros.reduce((s,r)=>s+Math.min(campo(r,'diferenca_val'),0),0);
 const comDiferenca=financeiros.filter(r=>Math.abs(campo(r,'diferenca_val'))>0.005).length;
 const inventarios=new Set(filtrados.map(chaveInventario).filter(Boolean));
 const porUnidade=/\b(unidade|unidades|empresa|empresas|usina|usinas|ranking|maiores)\b/.test(t);
 let resposta=`### Inventários ${mes?mesLabel(ano,mes):ano}\n\n`;
 if(porUnidade){
  const grupos=agrupar(financeiros,r=>String(r.empresa_nome||'SEM UNIDADE').trim());
  const lista=[...grupos].map(([unidade,rs])=>({unidade,liquido:somar(rs,'diferenca_val').soma,absoluto:rs.reduce((s,r)=>s+Math.abs(campo(r,'diferenca_val')),0),registros:rs.length})).sort((a,b)=>b.absoluto-a.absoluto).slice(0,20);
  resposta+=table(['Unidade','Divergência absoluta','Diferença líquida','Registros'],lista.map(x=>[x.unidade,brl(x.absoluto),brl(x.liquido),inteiro(x.registros)]))+'\n\n';
 }
 resposta+=`- **Registros analisados:** ${inteiro(filtrados.length)}\n`+
 `- **Registros com diferença financeira:** ${inteiro(comDiferenca)}\n`+
 `- **Diferença financeira líquida:** ${brl(liquido)}\n`+
 `- **Divergência financeira absoluta:** ${brl(absoluto)}\n`+
 `- **Diferenças positivas:** ${brl(positivos)}\n`+
 `- **Diferenças negativas:** ${brl(negativos)}\n`+
 (inventarios.size?`- **Inventários distintos (empresa + ID):** ${inteiro(inventarios.size)}\n`:'')+
 `\n**Nota:** divergência absoluta soma os módulos das diferenças por registro. O total líquido pode ocultar compensações. A quantidade de registros não equivale necessariamente à quantidade de inventários.`;
 if(financeiros.length<filtrados.length)resposta+=`\n\n⚠️ ${inteiro(filtrados.length-financeiros.length)} registros sem diferença financeira válida foram excluídos dos cálculos financeiros.`;
 return {ok:true,texto:resposta,contexto:{...contexto,inventarioAno:ano,inventarioEscopo:escopo},auditoria:{fonte:'Memória autorizada de inventários',ano,mes,escopo,registros:filtrados.length,registrosFinanceiros:financeiros.length,metodologia:'Soma de diferenca_val, soma de ABS(diferenca_val) por registro; sem deduplicação de linhas.'}};
}
