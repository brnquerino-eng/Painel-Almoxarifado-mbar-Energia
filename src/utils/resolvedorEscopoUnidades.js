// Resolve unidades operacionais e gerenciais somente pelo catalogo autorizado.
import { normalizarBusca } from './catalogoInteligente';
const n = normalizarBusca;
const base = valor => n(valor).replace(/\s+GERENCIAL$/, '').trim();
export function resolverEscopoUnidades(empresas = [], escopo = 'todos', catalogo = []) {
  if (!Array.isArray(empresas) || !Array.isArray(catalogo)) return {ok:false,erro:'Lista de empresas inválida.'};
  if (!['todos','ativas','gerenciais',null].includes(escopo)) return {ok:false,erro:'Escopo inválido.'};
  const selecionadas = [], ausentes = [], ambiguas = [];
  for (const empresa of empresas) {
    const origem = catalogo.filter(x => n(x) === n(empresa));
    if (origem.length !== 1) { ausentes.push(empresa); continue; }
    if (!escopo || escopo === 'todos') { selecionadas.push(origem[0]); continue; }
    const raiz = base(origem[0]);
    const candidatos = catalogo.filter(x => base(x) === raiz &&
      (escopo === 'gerenciais' ? /\sGERENCIAL$/.test(n(x)) : !/\sGERENCIAL$/.test(n(x))));
    if (candidatos.length === 1) selecionadas.push(candidatos[0]);
    else if (candidatos.length === 0) ausentes.push(`${empresa} (${escopo})`);
    else ambiguas.push({empresa, candidatos});
  }
  return {ok:!ausentes.length&&!ambiguas.length, unidades:[...new Set(selecionadas)], ausentes, ambiguas,
    erro: ausentes.length ? `Unidades correspondentes não encontradas: ${ausentes.join(', ')}.` :
      ambiguas.length ? 'Há correspondências ambíguas; confirme a unidade.' : null};
}
