// src/components/PergunteAoEstoque.jsx
// Chat moderno estilo DeepSeek + tema VisaoGeral — Âmbar Energia

import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  User,
  Trash2,
  Copy,
  Check,
  Code2
} from 'lucide-react';
import { supabase } from '../lib/supabase';

// Ícone de estrela da IA (com animação opcional)
function StarIcon({ animated = false, size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={animated ? 'animate-star' : ''}
    >
      <style>{`
        @keyframes starPulse {
          0%, 100% { transform: scale(1) rotate(0deg); opacity: 1; }
          25% { transform: scale(1.15) rotate(8deg); opacity: 0.9; }
          50% { transform: scale(0.95) rotate(-5deg); opacity: 1; }
          75% { transform: scale(1.1) rotate(5deg); opacity: 0.95; }
        }
        .animate-star {
          animation: starPulse 1.4s ease-in-out infinite;
          transform-origin: center;
        }
      `}</style>
      <path
        d="M12 2L13.5 8.5L20 10L13.5 11.5L12 18L10.5 11.5L4 10L10.5 8.5L12 2Z"
        fill="#f58220"
      />
      <path
        d="M19 4L19.7 6.3L22 7L19.7 7.7L19 10L18.3 7.7L16 7L18.3 6.3L19 4Z"
        fill="#f58220"
        opacity="0.8"
      />
      <path
        d="M5 15L5.5 16.5L7 17L5.5 17.5L5 19L4.5 17.5L3 17L4.5 16.5L5 15Z"
        fill="#f58220"
        opacity="0.6"
      />
    </svg>
  );
}

const SUGGESTIONS = [
  'Qual o valor do estoque nos meses 08, 09 e 10 de 2026?',
  'Valor do estoque do mês 10 somente das ativas',
  'Me traga o valor do estoque de material crítico',
  'Quais itens mais consumiram no período atual?'
];

const GROQ_MODELS = [
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'qwen/qwen3.8-27b'
];

const GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash'
];

const MAX_ITENS_API = 50;
const MAX_HISTORICO_MSG = 8;

const SCHEMA_BANCO = `
TABELA 1: painel_estoque
Colunas:
- id (int4)
- mes_referencia (int4) -- 1 a 12
- ano_referencia (int4)
- unidade_almoxarifado (text)
- codigo_produto (text)
- nome_produto (text)
- un (text)
- ge (text) -- CON, APL, REP
- item_critico (text) -- 'Sim', 'Não', '0-Sim', etc.
- localizacao (text) -- endereço físico
- qtde_saldo_atual (numeric)
- preco_medio (numeric)
- valor_saldo_atual (numeric)
- codigo_local_estoque (int4)
- nome_local_estoque (text) -- Insumo, Obsoleto, Obra, etc.
- qtde_saida_cons_interno (numeric) -- pode ser negativo
- valor_saida_cons_interno (numeric) -- pode ser negativo
- qtde_entrada_compras (numeric)
- valor_entrada_compras (numeric)
- qtde_saida_outras (numeric)
- valor_saida_outras (numeric)
- qtde_entrada_outras (numeric)
- valor_entrada_outras (numeric)
- qtde_saida_inventarios (numeric)
- valor_saida_inventarios (numeric)
- qtde_entrada_inventarios (numeric)
- valor_entrada_inventarios (numeric)
- qtde_saida_devolucoes (numeric)
- valor_saida_devolucoes (numeric)
- qtde_entrada_devolucoes (numeric)
- valor_entrada_devolucoes (numeric)
- qtde_saida_vendas (numeric)
- valor_saida_vendas (numeric)
- qtde_saldo_anterior (numeric)
- valor_saldo_anterior (numeric)
- estoque_minimo (numeric)
- estoque_maximo (numeric)
- duracao_minima_dias (numeric)
- duracao_maxima_dias (numeric)
- aplicacao (text)
- familia (text)
- categoria (text)
- created_at (timestamptz)
- "Sigla" (text)
- "Segmento" (text)
- "Região" (text)
- "nCdEmpresa" (int8)

TABELA 2: painel_inventario
Colunas:
- id (int8)
- data_inicio (text)
- data_fim (text)
- empresa_nome (text)
- codigo_produto (text)
- nome_produto (text)
- localizacao (text)
- valor_unitario (numeric)
- saldo_anterior_consolidado (numeric)
- inventario_consolidado (numeric)
- diferenca_consolidada (numeric)
- saldo_anterior_val (numeric)
- inventario_val (numeric)
- diferenca_val (numeric)
- tipo_inventario (text)
- nome_inventario (text)
- local_estoque (text)
- aplicacao (text)
- familia (text)
- categoria (text)
- id_inventario (text)
- id_local_estoque (text)
- mes_referencia (int4)
- ano_referencia (int4)
- created_at (timestamptz)
- "nCdEmpresa" (int8)
- sigla_empresa (text)
- segmento_empresa (text)
- regiao_empresa (text)
`;

const DICIONARIO_NEGOCIO = `
DICIONÁRIO DE NEGÓCIO (mapa de significados — NÃO aplicar filtro automaticamente):

REGRA DE OURO:
- Só aplique filtro de APL, REP, CON, crítico, ativas, gerenciais, insumos, obsoletos, obra, etc.
  SE o usuário mencionar explicitamente o termo (ou sinônimo claro) na pergunta atual ou no histórico recente.
- Se a pergunta for genérica (ex: "valor do estoque nos meses 08, 09 e 10"),
  consulte a BASE COMPLETA do período, SEM esses filtros.
- NÃO coloque no título "Crítico", "Ativas", "APL" se o usuário não pediu.

PERÍODO
- mes_referencia (1-12), ano_referencia
- Sem data → período mais recente do contexto
- Vários meses ("08, 09 e 10", "meses 1 a 6") → mes_referencia IN (...) GROUP BY mes_referencia

QUANDO O USUÁRIO CITAR O TERMO → use a regra:
- ativas / unidades ativas / só operacionais → TRIM(unidade_almoxarifado) NOT ILIKE '%gerencial%'
- gerenciais / só gerenciais → TRIM(unidade_almoxarifado) ILIKE '%gerencial%'
- crítico / material crítico → item_critico ILIKE '%sim%'   (pega 'Sim', '0-Sim', etc.)
- APL → ge ILIKE '%APL%'
- REP / reposição → ge ILIKE '%REP%'
- CON (grupo de estoque) → ge ILIKE '%CON%'
- insumos → nome_local_estoque ILIKE '%insumo%'
- obsoletos → nome_local_estoque ILIKE '%obsoleto%'
- obra → nome_local_estoque ILIKE '%obra%'
- solar / renovável / UFV → "Segmento" ILIKE '%UFV%'
- térmica / termelétrica / UTE → "Segmento" ILIKE '%UTE%'
- PCH / hidrelétrica → "Segmento" ILIKE '%PCH%'

CONSUMO (só quando a pergunta for sobre consumo)
- qtde_saida_cons_interno / valor_saida_cons_interno podem ser NEGATIVOS na Base
- Use ABS() na agregação e ordenação
- Exiba consumo como valor positivo (montante consumido)
- "itens que mais consumiram": filtrar consumo > 0, ORDER BY ABS(valor) DESC, LIMIT N

OUTROS
- unidade / usina / produto / região: TRIM + ILIKE
- valor em estoque → SUM(valor_saldo_atual)
- sem saldo físico → COALESCE(qtde_saldo_atual,0)=0
- sem valor financeiro → COALESCE(valor_saldo_atual,0)=0
- localização = endereço físico (prateleira), não confundir com nome_local_estoque
`;

function MarkdownRenderer({ text }) {
  if (!text) return null;

  const formatInline = (line) => {
    const parts = [];
    let remaining = line;
    let key = 0;

    while (remaining.length > 0) {
      const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
      const codeMatch = remaining.match(/`([^`]+)`/);
      let match = null;
      let type = null;

      if (boldMatch && codeMatch) {
        if (boldMatch.index <= codeMatch.index) {
          match = boldMatch;
          type = 'bold';
        } else {
          match = codeMatch;
          type = 'code';
        }
      } else if (boldMatch) {
        match = boldMatch;
        type = 'bold';
      } else if (codeMatch) {
        match = codeMatch;
        type = 'code';
      }

      if (!match) {
        parts.push(remaining);
        break;
      }

      if (match.index > 0) parts.push(remaining.slice(0, match.index));

      if (type === 'bold') {
        parts.push(
          <strong key={key++} className="font-semibold text-white">
            {match[1]}
          </strong>
        );
      } else {
        parts.push(
          <code
            key={key++}
            className="px-1.5 py-0.5 mx-0.5 text-xs font-mono rounded bg-[#1a1a1a] text-[#f58220] border border-[#f58220]/30"
          >
            {match[1]}
          </code>
        );
      }

      remaining = remaining.slice(match.index + match[0].length);
    }

    return parts;
  };

  const lines = text.split('\n');
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      lines[i + 1].trim().match(/^\|?[\s:-]+\|/)
    ) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }

      if (tableLines.length >= 2) {
        const parseRow = (rowStr) =>
          rowStr
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((cell) => cell.trim());

        const headers = parseRow(tableLines[0]);
        const rows = tableLines.slice(2).map(parseRow);

        elements.push(
          <div
            key={`table-${i}`}
            className="my-3 overflow-x-auto rounded-lg border border-[#2A2A2A] bg-[#0c0c0c]/90"
          >
            <table className="w-full text-left border-collapse text-xs min-w-[480px]">
              <thead>
                <tr className="bg-[#1a1a1a] border-b border-[#2A2A2A] text-[#f58220] uppercase tracking-wider text-[11px]">
                  {headers.map((h, idx) => (
                    <th key={idx} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                      {formatInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2A2A]/70">
                {rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[#1a1a1a]/70 transition-colors">
                    {row.map((cell, cIdx) => {
                      const isNumeric = cell.includes('R$') || /^-?[\d.,]+%?$/.test(cell);
                      return (
                        <td
                          key={cIdx}
                          className={`py-2 px-3 text-gray-300 ${
                            isNumeric ? 'font-mono tabular-nums text-gray-200' : ''
                          }`}
                        >
                          {formatInline(cell)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
      elements.push(
        <h4
          key={`h-${i}`}
          className="mt-3 mb-1.5 text-sm font-bold text-[#f58220] tracking-wide"
        >
          {formatInline(trimmed.replace(/^#{2,3}\s+/, ''))}
        </h4>
      );
      i++;
      continue;
    }

    if (trimmed === '---' || trimmed === '***') {
      elements.push(<hr key={`hr-${i}`} className="my-3 border-[#2A2A2A]" />);
      i++;
      continue;
    }

    if (/^[•\-*]\s+/.test(trimmed)) {
      elements.push(
        <div key={`ul-${i}`} className="flex items-start gap-2 my-1 pl-1">
          <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#f58220] shrink-0" />
          <span className="text-gray-200 leading-relaxed text-sm">
            {formatInline(trimmed.replace(/^[•\-*]\s+/, ''))}
          </span>
        </div>
      );
      i++;
      continue;
    }

    const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
    if (numMatch) {
      elements.push(
        <div key={`ol-${i}`} className="flex items-start gap-2 my-1.5 pl-1">
          <span className="px-1.5 py-0.5 text-[11px] font-bold rounded bg-[#f58220]/20 text-[#f58220] border border-[#f58220]/30 shrink-0 mt-0.5">
            {numMatch[1]}
          </span>
          <span className="text-gray-200 leading-relaxed text-sm">{formatInline(numMatch[2])}</span>
        </div>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('⚠️') || trimmed.startsWith('💡')) {
      elements.push(
        <div
          key={`alert-${i}`}
          className="my-2.5 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs sm:text-sm"
        >
          {formatInline(trimmed)}
        </div>
      );
      i++;
      continue;
    }

    if (trimmed === '') {
      elements.push(<div key={`sp-${i}`} className="h-1.5" />);
      i++;
      continue;
    }

    elements.push(
      <p key={`p-${i}`} className="my-1 text-gray-200 leading-relaxed text-sm">
        {formatInline(line)}
      </p>
    );
    i++;
  }

  return <div className="space-y-0.5">{elements}</div>;
}

export default function PergunteAoEstoque({ data = [], loading = false }) {
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'bot',
      text: 'Olá! Sou a assistente do **Almoxarifado Âmbar Energia**, conectada à **Base**.\n\nConsultas genéricas consideram **tudo** do período. Filtros (ativas, crítico, APL, insumos…) só entram se você pedir.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      badge: 'Base Conectada'
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [visibleSqlId, setVisibleSqlId] = useState(null);
  const [dbPeriodoRecente, setDbPeriodoRecente] = useState({ mes: null, ano: null });
  const [dbConnected, setDbConnected] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);

  const chatEndRef = useRef(null);
  const geminiApiKey = import.meta.env.VITE_GEMINI_API_KEY;
  const groqApiKey = import.meta.env.VITE_GROQ_API_KEY;

  const hasUserMessages = messages.some(m => m.sender === 'user');

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    const verificarConexao = async () => {
      try {
        const { data: pingRes, error: pingErr } = await supabase.rpc('executar_consulta_ia', {
          query_sql: 'SELECT 1 AS ok'
        });

        if (!pingErr && pingRes) {
          setDbConnected(true);
          const { data: perRes, error: perErr } = await supabase.rpc('executar_consulta_ia', {
            query_sql:
              'SELECT ano_referencia AS ano, mes_referencia AS mes FROM painel_estoque WHERE ano_referencia IS NOT NULL AND mes_referencia IS NOT NULL ORDER BY ano_referencia DESC, mes_referencia DESC LIMIT 1'
          });
          if (!perErr && Array.isArray(perRes) && perRes.length > 0) {
            setDbPeriodoRecente({
              mes: Number(perRes[0].mes),
              ano: Number(perRes[0].ano)
            });
          }
        }
      } catch (err) {
        console.warn('Verificação da Base:', err);
      }
    };
    verificarConexao();
  }, []);

  const formatarMoeda = (v) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Math.abs(v || 0));
  const formatarNumero = (v) => new Intl.NumberFormat('pt-BR').format(Math.abs(v || 0));

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const montarHistoricoConversa = () => {
    const msgs = messages
      .filter((m) => (m.sender === 'user' || m.sender === 'bot') && m.id !== 1)
      .slice(-MAX_HISTORICO_MSG);
    if (msgs.length === 0) return 'Nenhuma conversa anterior neste chat.';
    return msgs.map((m) => `${m.sender === 'user' ? 'USUÁRIO' : 'ASSISTENTE'}: ${m.text}`).join('\n\n');
  };

  const extrairSQLPuro = (texto) => {
    if (!texto) return null;
    let limpo = texto
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/```sql/gi, '')
      .replace(/```/g, '')
      .trim();
    const match = limpo.match(/\b(SELECT|WITH)\b[\s\S]*/i);
    if (match) limpo = match[0].trim();
    return limpo.replace(/;+\s*$/, '').trim();
  };

  const getPeriodoMaisRecente = () => {
    if (dbPeriodoRecente.mes && dbPeriodoRecente.ano) return dbPeriodoRecente;
    if (!data?.length) return { mes: null, ano: null };
    let maiorAno = 0;
    let maiorMes = 0;
    data.forEach((item) => {
      const ano = Number(item.ano_referencia) || 0;
      const mes = Number(item.mes_referencia) || 0;
      if (ano > maiorAno || (ano === maiorAno && mes > maiorMes)) {
        maiorAno = ano;
        maiorMes = mes;
      }
    });
    return { mes: maiorMes || null, ano: maiorAno || null };
  };

  const extrairPeriodos = (prompt) => {
    const p = prompt.toLowerCase();
    const recente = getPeriodoMaisRecente();
    const mapaMeses = {
      janeiro: 1, jan: 1,
      fevereiro: 2, fev: 2,
      março: 3, marco: 3, mar: 3,
      abril: 4, abr: 4,
      maio: 5, mai: 5,
      junho: 6, jun: 6,
      julho: 7, jul: 7,
      agosto: 8, ago: 8,
      setembro: 9, set: 9,
      outubro: 10, out: 10,
      novembro: 11, nov: 11,
      dezembro: 12, dez: 12
    };

    if (
      p.includes('hoje') ||
      p.includes('atual') ||
      p.includes('agora') ||
      p.includes('recente') ||
      p.includes('último') ||
      p.includes('ultimo')
    ) {
      return {
        meses: recente.mes ? [recente.mes] : [],
        ano: recente.ano,
        origem: 'periodo_atual'
      };
    }

    let ano = null;
    const matchAno = p.match(/\b(202[0-9])\b/);
    if (matchAno) ano = parseInt(matchAno[1], 10);

    const mesesNum = [];
    const reNum = /(?:mês|mes)?\s*(\d{1,2})(?=\s*[,/e]|\s+e\s+|\s*$|\s+de\s+|\s+do\s+)/gi;
    let m;
    const textoParaNum = p.replace(/\b(20\d{2})\b/g, ' ');
    while ((m = reNum.exec(textoParaNum)) !== null) {
      const n = parseInt(m[1], 10);
      if (n >= 1 && n <= 12 && !mesesNum.includes(n)) mesesNum.push(n);
    }

    const matchSlash = p.match(/(\d{1,2})\s*\/\s*(202[0-9])/);
    if (matchSlash) {
      const mesSlash = parseInt(matchSlash[1], 10);
      const anoSlash = parseInt(matchSlash[2], 10);
      if (!mesesNum.includes(mesSlash)) mesesNum.push(mesSlash);
      if (!ano) ano = anoSlash;
    }

    Object.entries(mapaMeses).forEach(([nome, num]) => {
      if (p.includes(nome) && !mesesNum.includes(num)) mesesNum.push(num);
    });

    if (mesesNum.length === 0 && ano === null) {
      return {
        meses: recente.mes ? [recente.mes] : [],
        ano: recente.ano,
        origem: 'periodo_atual_padrao'
      };
    }

    if (mesesNum.length === 0 && ano !== null) {
      return { meses: [], ano, origem: 'ano_inteiro' };
    }

    return {
      meses: mesesNum.sort((a, b) => a - b),
      ano: ano || recente.ano,
      origem: mesesNum.length > 1 ? 'multiplos' : 'explicito'
    };
  };

  const extrairIntencaoGerencial = (prompt) => {
    const p = prompt.toLowerCase();
    if (
      p.includes('somente gerencial') ||
      p.includes('só gerencial') ||
      p.includes('so gerencial') ||
      p.includes('apenas gerencial') ||
      p.includes('só as gerenciais') ||
      p.includes('somente as gerenciais')
    ) {
      return 'somente_gerenciais';
    }
    if (
      p.includes('sem gerencial') ||
      p.includes('desconsidere gerencial') ||
      p.includes('exceto gerencial') ||
      p.includes('não gerencial') ||
      p.includes('nao gerencial') ||
      p.includes('sem as gerenciais') ||
      p.includes('fora gerencial') ||
      p.includes('somente das ativas') ||
      p.includes('somente ativas') ||
      p.includes('só ativas') ||
      p.includes('so ativas') ||
      p.includes('unidades ativas') ||
      p.includes('empresas ativas') ||
      p.includes('só operacionais') ||
      p.includes('somente operacionais')
    ) {
      return 'sem_gerenciais';
    }
    return 'nenhum';
  };

  const consultarGroqAPI = async (promptSistema, perguntaUsuario, maxTokens = 1500) => {
    if (!groqApiKey || groqApiKey.includes('SUA_CHAVE')) return null;
    const url = 'https://api.groq.com/openai/v1/chat/completions';

    for (const model of GROQ_MODELS) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 25000);
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groqApiKey}`
          },
          signal: controller.signal,
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: promptSistema },
              { role: 'user', content: perguntaUsuario }
            ],
            temperature: 0.1,
            max_tokens: maxTokens
          })
        });
        clearTimeout(timeoutId);

        if (response.ok) {
          const dataRes = await response.json();
          const content = dataRes.choices?.[0]?.message?.content;
          if (content) return { text: content, model };
        } else {
          const errorText = await response.text();
          console.warn(`Groq ${model} → HTTP ${response.status}:`, errorText);
          if (response.status === 401 || response.status === 403) return null;
        }
      } catch (e) {
        console.warn(`Erro Groq (${model}):`, e.name === 'AbortError' ? 'Timeout' : e.message);
      }
    }
    return null;
  };

  const consultarGeminiAPI = async (promptCompleto, maxTokens = 1500) => {
    if (!geminiApiKey || geminiApiKey.includes('SUA_CHAVE')) return null;

    for (const model of GEMINI_MODELS) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey}`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 25000);
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptCompleto }] }],
            generationConfig: { temperature: 0.1, maxOutputTokens: maxTokens }
          })
        });
        clearTimeout(timeoutId);

        if (response.ok) {
          const result = await response.json();
          const txt = result.candidates?.[0]?.content?.parts?.[0]?.text;
          if (txt) return { text: txt, model };
        } else {
          const errorText = await response.text();
          console.warn(`Gemini ${model} → HTTP ${response.status}:`, errorText);
          if (response.status === 401 || response.status === 403) return null;
        }
      } catch (e) {
        console.warn(`Erro Gemini (${model}):`, e.name === 'AbortError' ? 'Timeout' : e.message);
      }
    }
    return null;
  };

  const chamarIAEmCascata = async (promptSistema, promptUsuario, maxTokens = 1500) => {
    const g = await consultarGroqAPI(promptSistema, promptUsuario, maxTokens);
    if (g?.text) return { text: g.text, provedor: 'Groq', model: g.model };
    const ge = await consultarGeminiAPI(`${promptSistema}\n\n${promptUsuario}`, maxTokens);
    if (ge?.text) return { text: ge.text, provedor: 'Gemini', model: ge.model };
    return null;
  };

  const consultarViaBaseSQL = async (
    perguntaUsuario,
    periodos,
    historicoConversa,
    intencaoGerencial
  ) => {
    const periodoRecente = getPeriodoMaisRecente();
    const refAno = periodos.ano || periodoRecente.ano;
    const refMeses = periodos.meses?.length ? periodos.meses : periodoRecente.mes ? [periodoRecente.mes] : [];
    const multiplos = refMeses.length > 1;

    const filtroPeriodoSQL = multiplos
      ? `mes_referencia IN (${refMeses.join(',')}) AND ano_referencia = ${refAno}`
      : refMeses.length === 1
      ? `mes_referencia = ${refMeses[0]} AND ano_referencia = ${refAno}`
      : refAno
      ? `ano_referencia = ${refAno}`
      : `ano_referencia = ${periodoRecente.ano} AND mes_referencia = ${periodoRecente.mes}`;

    let regraGerencial = '';
    if (intencaoGerencial === 'sem_gerenciais') {
      regraGerencial =
        "O usuário pediu ATIVAS/SEM GERENCIAIS → aplique: AND TRIM(unidade_almoxarifado) NOT ILIKE '%gerencial%'.";
    } else if (intencaoGerencial === 'somente_gerenciais') {
      regraGerencial =
        "O usuário pediu SOMENTE GERENCIAIS → aplique: AND TRIM(unidade_almoxarifado) ILIKE '%gerencial%'.";
    } else {
      regraGerencial =
        'O usuário NÃO pediu filtro de ativas/gerenciais → NÃO filtre por gerencial. Considere todas as unidades.';
    }

    const promptGeradorSQL = `Você é Especialista Sênior em PostgreSQL da Âmbar Energia.
Gere UMA consulta SQL SELECT válida.

${SCHEMA_BANCO}

${DICIONARIO_NEGOCIO}

HISTÓRICO:
${historicoConversa}

PERÍODO DETECTADO:
- Ano: ${refAno}
- Meses: ${refMeses.length ? refMeses.join(', ') : 'não especificado'}
- Filtro de período: ${filtroPeriodoSQL}
- ${multiplos ? 'MÚLTIPLOS MESES: GROUP BY mes_referencia e compare.' : ''}

${regraGerencial}

REGRAS OBRIGATÓRIAS:
1. APENAS SQL puro (SELECT/WITH). Sem markdown, sem ; final.
2. NUNCA INSERT/UPDATE/DELETE/DROP/ALTER.
3. Colunas maiúsculas: "Sigla", "Segmento", "Região", "nCdEmpresa".
4. REGRA DE OURO DOS FILTROS: só filtre por APL, REP, CON, crítico, insumos, obsoletos, obra, segmento, ativas/gerenciais SE o usuário mencionou o termo na pergunta. Pergunta genérica = BASE COMPLETA do período.
5. Crítico (quando pedido): item_critico ILIKE '%sim%'
6. Consumo (quando pedido): ABS(COALESCE(valor_saida_cons_interno,0)) e ABS(COALESCE(qtde_saida_cons_interno,0)); ranking sem zeros.
7. Listagens: LIMIT ${MAX_ITENS_API}
8. Aliases em português.
9. TRIM + ILIKE em textos de nome/unidade.`;

    const geracao = await chamarIAEmCascata(
      promptGeradorSQL,
      `Pergunta do usuário: "${perguntaUsuario}"`,
      1000
    );
    if (!geracao) return null;

    let sqlGerado = extrairSQLPuro(geracao.text);
    if (!sqlGerado) return null;
    console.log('SQL gerado:', sqlGerado);

    let { data: dadosBanco, error: erroBanco } = await supabase.rpc('executar_consulta_ia', {
      query_sql: sqlGerado
    });

    if (erroBanco) {
      console.warn('Erro 1ª tentativa SQL:', erroBanco.message);
      const correcao = await chamarIAEmCascata(
        promptGeradorSQL,
        `SQL falhou.\nSQL:\n${sqlGerado}\nErro:\n${erroBanco.message}\n\nCorrija. Não invente filtros (APL/crítico/ativas) se o usuário não pediu.`,
        1000
      );
      if (correcao) {
        const sqlCorrigido = extrairSQLPuro(correcao.text);
        if (sqlCorrigido) {
          sqlGerado = sqlCorrigido;
          console.log('SQL corrigido:', sqlGerado);
          const retry = await supabase.rpc('executar_consulta_ia', { query_sql: sqlGerado });
          dadosBanco = retry.data;
          erroBanco = retry.error;
        }
      }
    }

    if (erroBanco) {
      console.error('Falha SQL definitiva:', erroBanco.message);
      return null;
    }

    const linhas = Array.isArray(dadosBanco) ? dadosBanco : [];
    const labelPeriodo = multiplos
      ? `meses ${refMeses.map((m) => String(m).padStart(2, '0')).join(', ')}/${refAno}`
      : `${String(refMeses[0] || '').padStart(2, '0')}/${refAno}`;

    const promptFormatador = `Você é a Assistente Executiva do Almoxarifado Âmbar Energia.

HISTÓRICO:
${historicoConversa}

PERGUNTA: "${perguntaUsuario}"
SQL: ${sqlGerado}
PERÍODO: ${labelPeriodo}
LINHAS: ${linhas.length}

DADOS:
${JSON.stringify(linhas, null, 2)}

INSTRUÇÕES:
1. Markdown executivo, fiel aos dados.
2. 2+ linhas → tabela.
3. Valores em R$; consumo como positivo (montante consumido).
4. Múltiplos meses → tabela comparativa por mês.
5. NÃO invente no título "Crítico", "Ativas", "APL", "Insumos" etc. se a pergunta não pediu esses filtros.
6. JSON vazio → informe que não há registros.
7. Use somente os dados retornados.`;

    const formatacao = await chamarIAEmCascata(
      promptFormatador,
      'Formate a resposta executiva.',
      2000
    );
    if (!formatacao) return null;

    return {
      texto: formatacao.text,
      sql: sqlGerado,
      provedor: `Base SQL • ${formatacao.provedor}`,
      labelPeriodo
    };
  };

  const processarConsultaLocal = (pergunta, periodos, intencaoGerencial) => {
    if (!data?.length) return null;
    const p = pergunta.toLowerCase();
    const refAno = periodos.ano;
    const refMeses = periodos.meses || [];

    let dadosFiltrados = data.filter((item) => {
      const itemMes = Number(item.mes_referencia);
      const itemAno = Number(item.ano_referencia);
      const bateAno = refAno ? itemAno === refAno : true;
      const bateMes = refMeses.length ? refMeses.includes(itemMes) : true;
      return bateAno && bateMes;
    });

    if (intencaoGerencial === 'sem_gerenciais') {
      dadosFiltrados = dadosFiltrados.filter(
        (i) => !(i.unidade_almoxarifado || '').toUpperCase().includes('GERENCIAL')
      );
    } else if (intencaoGerencial === 'somente_gerenciais') {
      dadosFiltrados = dadosFiltrados.filter((i) =>
        (i.unidade_almoxarifado || '').toUpperCase().includes('GERENCIAL')
      );
    }

    if (p.includes('apl')) {
      dadosFiltrados = dadosFiltrados.filter((i) =>
        String(i.ge || '').toUpperCase().includes('APL')
      );
    }
    if (/\brep\b/.test(p) || p.includes('reposição') || p.includes('reposicao')) {
      dadosFiltrados = dadosFiltrados.filter((i) =>
        String(i.ge || '').toUpperCase().includes('REP')
      );
    }
    if (p.includes('crítico') || p.includes('critico')) {
      dadosFiltrados = dadosFiltrados.filter((i) =>
        String(i.item_critico || '').toLowerCase().includes('sim')
      );
    }
    if (p.includes('insumo')) {
      dadosFiltrados = dadosFiltrados.filter((i) =>
        String(i.nome_local_estoque || '').toLowerCase().includes('insumo')
      );
    }
    if (p.includes('obsoleto')) {
      dadosFiltrados = dadosFiltrados.filter((i) =>
        String(i.nome_local_estoque || '').toLowerCase().includes('obsoleto')
      );
    }

    if (!dadosFiltrados.length) return null;

    const labelPeriodo =
      refMeses.length > 1
        ? `${refMeses.map((m) => String(m).padStart(2, '0')).join(', ')}/${refAno}`
        : `${String(refMeses[0] || '').padStart(2, '0')}/${refAno}`;

    if (refMeses.length > 1 && (p.includes('valor') || p.includes('estoque') || p.includes('compar'))) {
      const porMes = {};
      dadosFiltrados.forEach((item) => {
        const m = Number(item.mes_referencia);
        if (!porMes[m]) porMes[m] = { saldo: 0, entradas: 0, consumo: 0, qtd: 0 };
        porMes[m].saldo += Number(item.valor_saldo_atual) || 0;
        porMes[m].entradas += Number(item.valor_entrada_compras) || 0;
        porMes[m].consumo += Math.abs(Number(item.valor_saida_cons_interno) || 0);
        porMes[m].qtd += 1;
      });

      let resposta = `### 📊 Comparativo de Estoque — ${labelPeriodo}\n\n`;
      resposta += `| Mês | Registros | Valor Estoque | Entradas | Consumo |\n| :---: | :---: | :---: | :---: | :---: |\n`;
      Object.keys(porMes)
        .map(Number)
        .sort((a, b) => a - b)
        .forEach((m) => {
          const x = porMes[m];
          resposta += `| ${String(m).padStart(2, '0')}/${refAno} | ${formatarNumero(x.qtd)} | ${formatarMoeda(x.saldo)} | ${formatarMoeda(x.entradas)} | ${formatarMoeda(x.consumo)} |\n`;
        });
      return resposta;
    }

    if (p.includes('consum') && (p.includes('mais') || p.includes('maior') || p.includes('itens'))) {
      const mapa = {};
      dadosFiltrados.forEach((item) => {
        const cod = item.codigo_produto || 'S/C';
        if (!mapa[cod]) {
          mapa[cod] = {
            codigo: cod,
            nome: item.nome_produto || 'Sem descrição',
            unidade: item.unidade_almoxarifado,
            qtd: 0,
            valor: 0
          };
        }
        mapa[cod].qtd += Math.abs(Number(item.qtde_saida_cons_interno) || 0);
        mapa[cod].valor += Math.abs(Number(item.valor_saida_cons_interno) || 0);
      });

      const top = Object.values(mapa)
        .filter((i) => i.valor > 0 || i.qtd > 0)
        .sort((a, b) => b.valor - a.valor)
        .slice(0, MAX_ITENS_API);

      let resposta = `### 📉 Itens que mais consumiram — ${labelPeriodo}\n\n`;
      if (!top.length) return `${resposta}Nenhum consumo registrado neste período.`;
      resposta += `| # | Código | Material | Unidade | Qtd. Consumo | Valor Consumo |\n| :---: | :--- | :--- | :--- | :---: | :---: |\n`;
      top.forEach((i, idx) => {
        resposta += `| ${idx + 1} | \`${i.codigo}\` | ${i.nome} | ${i.unidade} | ${formatarNumero(i.qtd)} | ${formatarMoeda(i.valor)} |\n`;
      });
      return resposta;
    }

    let valorTotal = 0;
    let valorEntradas = 0;
    let valorConsumo = 0;
    const porUnidade = {};

    dadosFiltrados.forEach((item) => {
      const saldo = Number(item.valor_saldo_atual) || 0;
      const entrada = Number(item.valor_entrada_compras) || 0;
      const consumo = Math.abs(Number(item.valor_saida_cons_interno) || 0);
      valorTotal += saldo;
      valorEntradas += entrada;
      valorConsumo += consumo;

      const und = (item.unidade_almoxarifado || 'N/A').trim();
      if (!porUnidade[und]) porUnidade[und] = { saldo: 0, qtdItens: 0, consumo: 0 };
      porUnidade[und].saldo += saldo;
      porUnidade[und].qtdItens += 1;
      porUnidade[und].consumo += consumo;
    });

    if (p.includes('maior') || p.includes('top')) {
      const top = [...dadosFiltrados]
        .sort((a, b) => (Number(b.valor_saldo_atual) || 0) - (Number(a.valor_saldo_atual) || 0))
        .slice(0, Math.min(10, MAX_ITENS_API));
      let resposta = `### 🏆 Top itens por valor — ${labelPeriodo}\n\n`;
      resposta += `| # | Código | Material | Unidade | Valor |\n| :---: | :--- | :--- | :--- | :---: |\n`;
      top.forEach((i, idx) => {
        resposta += `| ${idx + 1} | \`${i.codigo_produto || 'S/C'}\` | ${i.nome_produto} | ${i.unidade_almoxarifado} | ${formatarMoeda(i.valor_saldo_atual)} |\n`;
      });
      return resposta;
    }

    let resposta = `### 📊 Resumo do Estoque — ${labelPeriodo}\n\n`;
    if (intencaoGerencial === 'sem_gerenciais') resposta += `_Filtro: ativas (sem gerenciais)_\n\n`;
    if (p.includes('crítico') || p.includes('critico')) resposta += `_Filtro: material crítico_\n\n`;
    resposta += `• **Valor Total:** ${formatarMoeda(valorTotal)}\n`;
    resposta += `• **Entradas:** ${formatarMoeda(valorEntradas)}\n`;
    resposta += `• **Consumo:** ${formatarMoeda(valorConsumo)}\n`;
    resposta += `• **Registros:** ${formatarNumero(dadosFiltrados.length)}\n\n`;
    resposta += `| Unidade | SKUs | Consumo | Saldo |\n| :--- | :---: | :---: | :---: |\n`;
    Object.entries(porUnidade)
      .sort((a, b) => b[1].saldo - a[1].saldo)
      .slice(0, 15)
      .forEach(([und, info]) => {
        resposta += `| **${und}** | ${formatarNumero(info.qtdItens)} | ${formatarMoeda(info.consumo)} | ${formatarMoeda(info.saldo)} |\n`;
      });
    return resposta;
  };

  const handleSend = async (textToSend) => {
    const query = (textToSend || input).trim();
    if (!query || isLoading) return;

    setShowSuggestions(false);

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        sender: 'user',
        text: query,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
    if (!textToSend) setInput('');
    setIsLoading(true);

    try {
      const periodos = extrairPeriodos(query);
      const historico = montarHistoricoConversa();
      const intencaoGerencial = extrairIntencaoGerencial(query);

      const labelPeriodo =
        periodos.meses?.length > 1
          ? `${periodos.meses.map((m) => String(m).padStart(2, '0')).join(', ')}/${periodos.ano}`
          : `${String(periodos.meses?.[0] || '').padStart(2, '0')}/${periodos.ano}`;

      const resultadoSQL = await consultarViaBaseSQL(
        query,
        periodos,
        historico,
        intencaoGerencial
      );

      if (resultadoSQL?.texto) {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            sender: 'bot',
            text: resultadoSQL.texto,
            sql: resultadoSQL.sql,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            badge: `${resultadoSQL.labelPeriodo || labelPeriodo} • ${resultadoSQL.provedor}`
          }
        ]);
        return;
      }

      const local = processarConsultaLocal(query, periodos, intencaoGerencial);
      if (local) {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            sender: 'bot',
            text: local,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            badge: `${labelPeriodo} • Motor Local`
          }
        ]);
      } else {
        throw new Error(`Sem dados para ${labelPeriodo}. Verifique a função de consulta da Base.`);
      }
    } catch (error) {
      console.error(error);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'bot',
          text: `⚠️ **Não foi possível concluir:**\n\n${error.message}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          badge: 'Aviso'
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: Date.now(),
        sender: 'bot',
        text: 'Histórico limpo. Pode perguntar novamente.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        badge: 'Pronto'
      }
    ]);
    setShowSuggestions(true);
  };

  const isReady = dbConnected || (!loading && data.length > 0);
  const periodoAtual = getPeriodoMaisRecente();

  return (
    <div className="flex flex-col h-[100dvh] sm:h-[calc(100vh-4rem)] w-full max-w-4xl mx-auto bg-[#0a0a0a] text-white">
      {/* Minimal Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A2A2A]/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#2a1610] border border-[#f58220]/30 flex items-center justify-center">
            <StarIcon size={16} />
          </div>
          <span className="font-medium text-sm text-white">Pergunte ao Estoque</span>
          {isReady && (
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          )}
        </div>
        <button
          onClick={handleClearChat}
          className="text-xs text-[#8c9ba5] hover:text-white flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-[#1a1a1a] transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Limpar</span>
        </button>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6 custom-scrollbar">
        {!hasUserMessages && (
          <div className="flex flex-col items-center justify-center h-full min-h-[300px] text-center px-4">
            <div className="w-16 h-16 rounded-2xl bg-[#2a1610] border border-[#f58220]/30 flex items-center justify-center mb-6">
              <StarIcon size={32} />
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold text-white mb-2">
              Como posso te ajudar hoje?
            </h2>
            <p className="text-[#8c9ba5] text-sm max-w-md">
              Pergunte sobre valor de estoque, consumo, itens críticos, ativas ou qualquer análise do almoxarifado.
            </p>
          </div>
        )}

        {messages.filter(m => m.id !== 1 || hasUserMessages).map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                msg.sender === 'user'
                  ? 'bg-[#2A2A2A]'
                  : 'bg-[#2a1610] border border-[#f58220]/30'
              }`}
            >
              {msg.sender === 'user' ? (
                <User className="w-4 h-4 text-gray-300" />
              ) : (
                <StarIcon size={18} />
              )}
            </div>
            <div className={`max-w-[85%] sm:max-w-[75%] ${msg.sender === 'user' ? 'items-end' : ''}`}>
              <div
                className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-[#2A2A2A] text-white'
                    : 'bg-transparent text-gray-200'
                }`}
              >
                {msg.sender === 'bot' && msg.badge && (
                  <div className="text-[10px] text-[#f58220] font-medium mb-1.5 uppercase tracking-wide">
                    {msg.badge}
                  </div>
                )}
                {msg.sender === 'user' ? (
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                ) : (
                  <MarkdownRenderer text={msg.text} />
                )}
                {msg.sender === 'bot' && msg.sql && (
                  <div className="mt-3">
                    <button
                      onClick={() => setVisibleSqlId(visibleSqlId === msg.id ? null : msg.id)}
                      className="text-[11px] text-[#8c9ba5] hover:text-[#f58220] flex items-center gap-1"
                    >
                      <Code2 className="w-3 h-3" />
                      {visibleSqlId === msg.id ? 'Ocultar SQL' : 'Ver SQL'}
                    </button>
                    {visibleSqlId === msg.id && (
                      <pre className="mt-2 p-3 rounded-lg bg-[#0c0c0c] border border-[#2A2A2A] text-[11px] text-emerald-400 overflow-x-auto font-mono">
                        {msg.sql}
                      </pre>
                    )}
                  </div>
                )}
              </div>
              <div className={`flex items-center gap-2 mt-1 ${msg.sender === 'user' ? 'justify-end' : ''}`}>
                <span className="text-[10px] text-[#555]">{msg.timestamp}</span>
                {msg.sender === 'bot' && (
                  <button
                    onClick={() => handleCopy(msg.id, msg.text)}
                    className="text-[#555] hover:text-gray-300"
                  >
                    {copiedId === msg.id ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-[#2a1610] border border-[#f58220]/30 flex items-center justify-center">
              <StarIcon animated size={18} />
            </div>
            <div className="flex items-center gap-2 text-sm text-[#8c9ba5] py-2">
              <span>Trabalhando nisso...</span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Suggestions (only when no user messages) */}
      {showSuggestions && !hasUserMessages && (
        <div className="px-4 pb-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-2xl mx-auto">
            {SUGGESTIONS.map((s, i) => (
              <button
                key={i}
                onClick={() => handleSend(s)}
                disabled={isLoading || !isReady}
                className="text-left px-3 py-2.5 rounded-xl border border-[#2A2A2A] bg-[#111] hover:border-[#f58220]/40 hover:bg-[#161616] text-xs text-gray-300 transition-all disabled:opacity-40"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="p-4 border-t border-[#2A2A2A]/50">
        <div className="max-w-2xl mx-auto">
          <div className="relative flex items-end rounded-2xl bg-[#161616] border border-[#2A2A2A] focus-within:border-[#f58220]/50 transition-colors">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading || !isReady}
              placeholder={isReady ? 'Pergunte sobre o estoque...' : 'Conectando...'}
              rows={1}
              className="flex-1 bg-transparent px-4 py-3 text-sm text-white placeholder-[#666] focus:outline-none disabled:opacity-50 resize-none max-h-32"
              style={{ minHeight: '44px' }}
            />
            <button
              onClick={() => handleSend()}
              disabled={!input.trim() || isLoading || !isReady}
              className="m-1.5 p-2.5 rounded-xl bg-[#f58220] text-white hover:bg-[#e07010] disabled:opacity-30 disabled:hover:bg-[#f58220] transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[10px] text-center text-[#555] mt-2">
            Âmbar Energia • Base completa por padrão
          </p>
        </div>
      </div>
    </div>
  );
}
