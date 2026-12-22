// src/components/PergunteAoEstoque.jsx
// Chat moderno estilo DeepSeek + tema VisaoGeral — Âmbar Energia

import React, { useState, useRef, useEffect, useId } from 'react';
import {
  Send,
  User,
  Trash2,
  Copy,
  Check,
  Code2
} from 'lucide-react';
import { executarConsultaEstoque } from '../utils/executarConsultaEstoque';
import { consultarFluxos } from '../utils/fluxosAnalytics';
import { consultarClassificacoes } from '../utils/classificacoesAnalytics';
import { consultarInventarios } from '../utils/inventarioAnalytics';
import { consultarEmpresasRegioes } from '../utils/consultasEmpresasRegioes';
import { interpretarComIA } from '../utils/interpretadorIA';
import { executarPlanoIA } from '../utils/executarPlanoIA';
import { atualizarContexto } from '../utils/contextoConversacional';
import { continuarComparacao } from '../utils/continuidadeComparacao';
import { validarIntencaoIA } from '../utils/validadorPlanoIA';

// Ícone Scanner 3D animado (adaptado ao tema Âmbar)
function Scanner3DIcon({
  isProcessing = false,
  size = 32,
  speed = 1,
  className = '',
}) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const cycleDuration = `${(6.4 / speed).toFixed(2)}s`;

  return (
    <>
      <style>{`
        @keyframes ambarOmni8Scan {
          0% { transform: translate(0px, -24px) rotate(0deg) scaleX(1); opacity: 0; }
          2% { opacity: 1; }
          6.25% { transform: translate(0px, 0px) rotate(0deg) scaleX(1); opacity: 1; }
          10.5% { opacity: 1; }
          12.5% { transform: translate(0px, 24px) rotate(0deg) scaleX(1); opacity: 0; }
          12.51% { transform: translate(-24px, 0px) rotate(90deg) scaleX(1); opacity: 0; }
          14.5% { opacity: 1; }
          18.75% { transform: translate(0px, 0px) rotate(90deg) scaleX(1); opacity: 1; }
          23% { opacity: 1; }
          25% { transform: translate(24px, 0px) rotate(90deg) scaleX(1); opacity: 0; }
          25.01% { transform: translate(0px, 24px) rotate(0deg) scaleX(1); opacity: 0; }
          27% { opacity: 1; }
          31.25% { transform: translate(0px, 0px) rotate(0deg) scaleX(1); opacity: 1; }
          35.5% { opacity: 1; }
          37.5% { transform: translate(0px, -24px) rotate(0deg) scaleX(1); opacity: 0; }
          37.51% { transform: translate(24px, 0px) rotate(90deg) scaleX(1); opacity: 0; }
          39.5% { opacity: 1; }
          43.75% { transform: translate(0px, 0px) rotate(90deg) scaleX(1); opacity: 1; }
          48% { opacity: 1; }
          50% { transform: translate(-24px, 0px) rotate(90deg) scaleX(1); opacity: 0; }
          50.01% { transform: translate(-21px, -21px) rotate(-45deg) scaleX(0.2); opacity: 0; }
          51.8% { opacity: 1; }
          53.125% { transform: translate(-10.5px, -10.5px) rotate(-45deg) scaleX(0.66); opacity: 1; }
          56.25% { transform: translate(0px, 0px) rotate(-45deg) scaleX(1); opacity: 1; }
          59.375% { transform: translate(10.5px, 10.5px) rotate(-45deg) scaleX(0.66); opacity: 1; }
          60.7% { opacity: 1; }
          62.5% { transform: translate(21px, 21px) rotate(-45deg) scaleX(0.2); opacity: 0; }
          62.51% { transform: translate(21px, -21px) rotate(45deg) scaleX(0.2); opacity: 0; }
          64.3% { opacity: 1; }
          65.625% { transform: translate(10.5px, -10.5px) rotate(45deg) scaleX(0.66); opacity: 1; }
          68.75% { transform: translate(0px, 0px) rotate(45deg) scaleX(1); opacity: 1; }
          71.875% { transform: translate(-10.5px, 10.5px) rotate(45deg) scaleX(0.66); opacity: 1; }
          73.2% { opacity: 1; }
          75% { transform: translate(-21px, 21px) rotate(45deg) scaleX(0.2); opacity: 0; }
          75.01% { transform: translate(21px, 21px) rotate(-45deg) scaleX(0.2); opacity: 0; }
          76.8% { opacity: 1; }
          78.125% { transform: translate(10.5px, 10.5px) rotate(-45deg) scaleX(0.66); opacity: 1; }
          81.25% { transform: translate(0px, 0px) rotate(-45deg) scaleX(1); opacity: 1; }
          84.375% { transform: translate(-10.5px, -10.5px) rotate(-45deg) scaleX(0.66); opacity: 1; }
          85.7% { opacity: 1; }
          87.5% { transform: translate(-21px, -21px) rotate(-45deg) scaleX(0.2); opacity: 0; }
          87.51% { transform: translate(-21px, 21px) rotate(45deg) scaleX(0.2); opacity: 0; }
          89.3% { opacity: 1; }
          90.625% { transform: translate(-10.5px, 10.5px) rotate(45deg) scaleX(0.66); opacity: 1; }
          93.75% { transform: translate(0px, 0px) rotate(45deg) scaleX(1); opacity: 1; }
          96.875% { transform: translate(10.5px, -10.5px) rotate(45deg) scaleX(0.66); opacity: 1; }
          98.2% { opacity: 1; }
          100% { transform: translate(21px, -21px) rotate(45deg) scaleX(0.2); opacity: 0; }
        }
        @keyframes ambarOmni8StarPulse {
          0%, 12.5%, 25%, 37.5%, 50%, 62.5%, 75%, 87.5%, 100% {
            transform: scale(1);
            filter: drop-shadow(0 0 3px rgba(245, 130, 32, 0.45));
          }
          6.25%, 18.75%, 31.25%, 43.75%, 56.25%, 68.75%, 81.25%, 93.75% {
            transform: scale(1.19);
            filter: drop-shadow(0 0 9px rgba(255, 178, 88, 0.95));
          }
        }
        @keyframes ambarOmni8Brackets {
          0%, 100% { opacity: 0.88; }
          50% { opacity: 1; }
        }
        .ambar-3d-scanner-wrap {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: transparent;
          border: none;
          padding: 0;
          flex-shrink: 0;
          user-select: none;
        }
        .ambar-3d-laser-beam {
          animation: ambarOmni8Scan var(--scan-duration, 6.4s) linear infinite;
          will-change: transform, opacity;
        }
        .ambar-3d-star {
          transform-origin: 40px 40px;
          transition: transform 0.3s ease, filter 0.3s ease;
        }
        .ambar-3d-star--active {
          animation: ambarOmni8StarPulse var(--scan-duration, 6.4s) ease-in-out infinite;
        }
        .ambar-3d-brackets--active {
          animation: ambarOmni8Brackets 2.2s ease-in-out infinite;
        }
      `}</style>
      <div
        className={`ambar-3d-scanner-wrap ${className}`}
        style={{
          width: size,
          height: size,
          '--scan-duration': cycleDuration,
        }}
        role="img"
        aria-label="Pergunte ao Estoque IA"
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 80 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ overflow: 'visible' }}
        >
          <defs>
            <linearGradient id={`metalBody_${uid}`} x1="12" y1="12" x2="68" y2="68" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF9E44" />
              <stop offset="48%" stopColor="#f58220" />
              <stop offset="100%" stopColor="#8E3A04" />
            </linearGradient>
            <linearGradient id={`glassSheen_${uid}`} x1="16" y1="14" x2="54" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE1BF" stopOpacity="0.62" />
              <stop offset="42%" stopColor="#FF9B42" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#f58220" stopOpacity="0" />
            </linearGradient>
            <radialGradient id={`starCore_${uid}`} cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#FFF5DC" />
              <stop offset="45%" stopColor="#FFA447" />
              <stop offset="100%" stopColor="#f58220" />
            </radialGradient>
            <linearGradient id={`laserHalo_${uid}`} x1="0" y1="-4.5" x2="0" y2="4.5" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f58220" stopOpacity="0" />
              <stop offset="50%" stopColor="#FF9336" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#f58220" stopOpacity="0" />
            </linearGradient>
            <filter id={`drop3d_${uid}`} x="-20%" y="-20%" width="140%" height="145%">
              <feDropShadow dx="1.4" dy="2.4" stdDeviation="1.8" floodColor="#000000" floodOpacity="0.72" />
            </filter>
            <clipPath id={`scanClip_${uid}`}>
              <rect x="13" y="13" width="54" height="54" rx="6" />
            </clipPath>
          </defs>
          <g filter={`url(#drop3d_${uid})`}>
            <g className={isProcessing ? 'ambar-3d-brackets--active' : ''}>
              <g transform="translate(1.4, 2)" stroke="#461C03" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 24V15C12 13.3431 13.3431 12 15 12H24" />
                <path d="M56 12H65C66.6569 12 68 13.3431 68 15V24" />
                <path d="M12 56V65C12 66.6569 13.3431 68 15 68H24" />
                <path d="M56 68H65C66.6569 68 68 66.6569 68 65V56" />
              </g>
              <g stroke={`url(#metalBody_${uid})`} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 24V15C12 13.3431 13.3431 12 15 12H24" />
                <path d="M56 12H65C66.6569 12 68 13.3431 68 15V24" />
                <path d="M12 56V65C12 66.6569 13.3431 68 15 68H24" />
                <path d="M56 68H65C66.6569 68 68 66.6569 68 65V56" />
              </g>
              <g stroke={`url(#glassSheen_${uid})`} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12.4 23V15C12.4 13.56 13.56 12.4 15 12.4H23" />
                <path d="M57 12.4H65C66.44 12.4 67.6 13.56 67.6 15V23" />
                <path d="M12.4 57V65C12.4 66.44 13.56 67.6 15 67.6H23" />
                <path d="M57 67.6H65C66.44 67.6 67.6 66.44 67.6 65V57" />
              </g>
            </g>
            <g>
              <g transform="translate(1.2, 1.7)" fill="#461C03">
                <rect x="19" y="21" width="2.2" height="38" rx="1.1" />
                <rect x="23" y="21" width="3.4" height="37" rx="1.2" />
                <rect x="28.2" y="21" width="1.9" height="38" rx="0.95" />
                <rect x="31.8" y="21" width="2.3" height="14.5" rx="1.1" />
                <rect x="31.8" y="44.5" width="2.3" height="13.5" rx="1.1" />
                <rect x="35.8" y="20" width="1.8" height="10.5" rx="0.9" />
                <rect x="35.8" y="49.5" width="1.8" height="10.5" rx="0.9" />
                <rect x="39.1" y="19" width="1.8" height="7" rx="0.9" />
                <rect x="39.1" y="54" width="1.8" height="7" rx="0.9" />
                <rect x="42.4" y="20" width="1.8" height="10.5" rx="0.9" />
                <rect x="42.4" y="49.5" width="1.8" height="10.5" rx="0.9" />
                <rect x="45.9" y="21" width="2.3" height="14.5" rx="1.1" />
                <rect x="45.9" y="44.5" width="2.3" height="13.5" rx="1.1" />
                <rect x="49.9" y="21" width="1.9" height="38" rx="0.95" />
                <rect x="53.6" y="21" width="3.4" height="37" rx="1.2" />
                <rect x="58.8" y="21" width="2.2" height="38" rx="1.1" />
              </g>
              <g fill={`url(#metalBody_${uid})`}>
                <rect x="19" y="21" width="2.2" height="38" rx="1.1" />
                <rect x="23" y="21" width="3.4" height="37" rx="1.2" />
                <rect x="28.2" y="21" width="1.9" height="38" rx="0.95" />
                <rect x="31.8" y="21" width="2.3" height="14.5" rx="1.1" />
                <rect x="31.8" y="44.5" width="2.3" height="13.5" rx="1.1" />
                <rect x="35.8" y="20" width="1.8" height="10.5" rx="0.9" />
                <rect x="35.8" y="49.5" width="1.8" height="10.5" rx="0.9" />
                <rect x="39.1" y="19" width="1.8" height="7" rx="0.9" />
                <rect x="39.1" y="54" width="1.8" height="7" rx="0.9" />
                <rect x="42.4" y="20" width="1.8" height="10.5" rx="0.9" />
                <rect x="42.4" y="49.5" width="1.8" height="10.5" rx="0.9" />
                <rect x="45.9" y="21" width="2.3" height="14.5" rx="1.1" />
                <rect x="45.9" y="44.5" width="2.3" height="13.5" rx="1.1" />
                <rect x="49.9" y="21" width="1.9" height="38" rx="0.95" />
                <rect x="53.6" y="21" width="3.4" height="37" rx="1.2" />
                <rect x="58.8" y="21" width="2.2" height="38" rx="1.1" />
              </g>
              <g fill={`url(#glassSheen_${uid})`}>
                <rect x="19" y="21" width="2.2" height="18" rx="1.1" />
                <rect x="23" y="21" width="3.4" height="17" rx="1.2" />
                <rect x="28.2" y="21" width="1.9" height="16" rx="0.95" />
                <rect x="31.8" y="21" width="2.3" height="12" rx="1.1" />
                <rect x="45.9" y="21" width="2.3" height="12" rx="1.1" />
                <rect x="49.9" y="21" width="1.9" height="16" rx="0.95" />
                <rect x="53.6" y="21" width="3.4" height="17" rx="1.2" />
                <rect x="58.8" y="21" width="2.2" height="18" rx="1.1" />
              </g>
            </g>
            <g className={`ambar-3d-star ${isProcessing ? 'ambar-3d-star--active' : ''}`}>
              <path
                transform="translate(1.1, 1.6)"
                d="M40 28.5C40 35.8 44.2 40 51.5 40C44.2 40 40 44.2 40 51.5C40 44.2 35.8 40 28.5 40C35.8 40 40 35.8 40 28.5Z"
                fill="#4A1D03"
              />
              <path
                d="M40 28.5C40 35.8 44.2 40 51.5 40C44.2 40 40 44.2 40 51.5C40 44.2 35.8 40 28.5 40C35.8 40 40 35.8 40 28.5Z"
                fill={`url(#starCore_${uid})`}
                stroke="#FFD39B"
                strokeWidth="0.9"
                strokeLinejoin="round"
              />
            </g>
          </g>
          {isProcessing && (
            <g clipPath={`url(#scanClip_${uid})`}>
              <g transform="translate(40, 40)">
                <g className="ambar-3d-laser-beam">
                  <rect x="-27" y="-4.5" width="54" height="9" fill={`url(#laserHalo_${uid})`} />
                  <line x1="-27" y1="0" x2="27" y2="0" stroke="#FFD59E" strokeWidth="1.8" strokeLinecap="round" />
                </g>
              </g>
            </g>
          )}
        </svg>
      </div>
    </>
  );
}

// Diagnóstico temporário: somente agregados financeiros, sem expor linhas da base.
function diagnosticarCentavosEstoque(dados, pergunta) {
  const q = String(pergunta ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  if (!/\b(NOVEMBRO|11\/2026)\b/.test(q) || !/2026/.test(q) || !/\b(ESTOQUE|GERENCIAIS|GERENCIAL|CUIABA|CANDIOTA)\b/.test(q)) return;
  const grupos = new Map();
  let invalidos = 0;
  for (const r of dados) {
    if (Number(r.ano_referencia) !== 2026 || Number(r.mes_referencia) !== 11) continue;
    const nome = String(r.unidade_almoxarifado ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
    if (!nome.endsWith(' GERENCIAL')) continue;
    const valor = Number(r.valor_saldo_atual);
    if (!Number.isFinite(valor)) { invalidos++; continue; }
    const item = grupos.get(nome) ?? { registros: 0, somaOriginal: 0, somaArredondadaPorRegistro: 0, fracoesDeCentavo: 0 };
    item.registros++;
    item.somaOriginal += valor;
    item.somaArredondadaPorRegistro += Math.round((valor + Number.EPSILON) * 100) / 100;
    if (Math.abs(valor * 100 - Math.round(valor * 100)) > 1e-7) item.fracoesDeCentavo++;
    grupos.set(nome, item);
  }
  const centavos = valor => Math.round((valor + Number.EPSILON) * 100);
  const resumo = [...grupos].map(([unidade, g]) => ({
    unidade,
    registros: g.registros,
    registrosComFracaoCentavo: g.fracoesDeCentavo,
    somaOriginal6Casas: Number(g.somaOriginal.toFixed(6)),
    somaExibidaCentavos: centavos(g.somaOriginal),
    somaArredondadaPorRegistroCentavos: centavos(g.somaArredondadaPorRegistro)
  }));
  const totalOriginal = [...grupos.values()].reduce((s, g) => s + g.somaOriginal, 0);
  const somaTotaisExibidos = resumo.reduce((s, g) => s + g.somaExibidaCentavos, 0);
  const cuiaba = grupos.get('CUIABA GERENCIAL');
  const candiota = grupos.get('CANDIOTA GERENCIAL');
  console.log('[ESTOQUE] Auditoria financeira 11/2026:', {
    unidadesGerenciais: resumo,
    registrosInvalidos: invalidos,
    totalOriginal6Casas: Number(totalOriginal.toFixed(6)),
    totalArredondadoCentavos: centavos(totalOriginal),
    somaTotaisExibidosCentavos: somaTotaisExibidos,
    diferencaConsolidadoMenosLinhasCentavos: centavos(totalOriginal) - somaTotaisExibidos,
    comparacaoCuiabaCandiota: cuiaba && candiota ? {
      diferencaOriginal6Casas: Number((cuiaba.somaOriginal - candiota.somaOriginal).toFixed(6)),
      diferencaArredondadaCentavos: centavos(cuiaba.somaOriginal - candiota.somaOriginal),
      diferencaEntreValoresExibidosCentavos: centavos(cuiaba.somaOriginal) - centavos(candiota.somaOriginal)
    } : 'Unidade ausente no fechamento'
  });
}

const SUGGESTIONS = [
  'Qual o valor do estoque de outubro de 2026?',
  'Qual o consumo de outubro de 2026?',
  'Qual o valor dos materiais críticos em outubro de 2026?',
  'Quais itens mais consumiram em outubro de 2026?'
];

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

export default function PergunteAoEstoque({ data = [], inventarioData = [], loading = false }) {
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
  const [showSuggestions, setShowSuggestions] = useState(true);
  const chatEndRef = useRef(null);
  const contextoConsultaRef = useRef({});
  const nextIdRef = useRef(2);
  const consultaVersaoRef = useRef(0);
  const enviandoRef = useRef(false);
  const novoId = () => nextIdRef.current++;

  const hasUserMessages = messages.some(m => m.sender === 'user');

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleCopy = async (id, text) => {
    try { await navigator.clipboard.writeText(text); setCopiedId(id); setTimeout(() => setCopiedId(null), 2000); }
    catch (err) { console.warn('Erro ao copiar', err); }
  };

  const handleSend = async (textToSend) => {
    const query = String(textToSend ?? input).trim();
    if (!query || enviandoRef.current || isLoading || loading || (!data?.length && !inventarioData?.length)) return;
    enviandoRef.current = true;
    const versao = ++consultaVersaoRef.current;
    const inicio = performance.now();
    setShowSuggestions(false);
    setMessages(prev => [...prev, {id:novoId(),sender:'user',text:query,timestamp:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}]);
    setInput(''); setIsLoading(true);
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
    try {
      const normalizada = query.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
      const foraEscopo = /\b(giro|cobertura|parad\w*|duplicad\w*|minim\w*|maxim\w*|familia|aplicacao|localizacao|pedido\w*|requisic\w*)\b/.test(normalizada);
      // Prioriza classificacoes; depois fluxos; depois consultas de saldo.
      // A IA interpreta. Somente planos suportados são executados no motor determinístico.
      // Se a API falhar, preservamos o comportamento local já validado.
      // A IA interpreta todas as perguntas; se falhar, os motores locais continuam disponíveis.
      // Uma pergunta que altera apenas o escopo reutiliza a comparação anterior.
      // Não chama Groq/Gemini quando o motor local já consegue continuar.
      const resultadoContinuidade = continuarComparacao(query, contextoConsultaRef.current, data);
      const interpretacao = resultadoContinuidade
        ? { ok: false }
        : await interpretarComIA(query, data, inventarioData, contextoConsultaRef.current);
      if (versao !== consultaVersaoRef.current) return;
      let resultadoIA = null;
      const validacaoIA = interpretacao.ok ? validarIntencaoIA(interpretacao.plano, query, data, contextoConsultaRef.current) : {ok:false};
      console.log("[ESTOQUE] Validação IA:", validacaoIA);
      if (validacaoIA.ok) {
        const plano = validacaoIA.plano;
        if (plano.operacao === 'nao_suportado' || plano.indicador === 'nao_suportado') {
          // Plano inconclusivo: motor local tenta a consulta, sem inventar dados.
          resultadoIA = null;
        } else {
          resultadoIA = executarPlanoIA(plano, data, contextoConsultaRef.current);
          console.log("[ESTOQUE] Resultado executor:", resultadoIA);
          // Plano não implementado: preservar motores locais já validados.
          if (!resultadoIA) resultadoIA = null;
        }
      }
      // Fallback controlado: indisponibilidade da IA não deve impedir um motor
      // local especializado de responder. Planos executados (inclusive erros de
      // dados/filtros) mantêm prioridade e não são silenciosamente substituídos.
      const semPlanoExecutado = !resultadoContinuidade && !resultadoIA;
      const perguntaFluxo = /\b(consum\w*|compr\w*|entrada\w*|saida\w*)\b/.test(normalizada);
      const perguntaInventario = /\b(inventari\w*|divergenc\w*|acuracidade)\b/.test(normalizada);
      const resultadoFluxos = semPlanoExecutado && perguntaFluxo && !foraEscopo && !perguntaInventario
        ? consultarFluxos(data, query, contextoConsultaRef.current)
        : null;
      const resultadoInventario = semPlanoExecutado && !resultadoFluxos
        ? consultarInventarios(inventarioData, query, contextoConsultaRef.current)
        : null;
      const resultadoEmpresas = semPlanoExecutado && !resultadoFluxos && !resultadoInventario
        ? consultarEmpresasRegioes(data, query, contextoConsultaRef.current)
        : null;
      const resultado = resultadoContinuidade || resultadoIA || resultadoFluxos || resultadoInventario || resultadoEmpresas || (foraEscopo
        ? {ok:false,texto:'Essa análise ainda não está habilitada no motor local. Não vou apresentar números sem uma regra validada.'}
        : consultarClassificacoes(data,query,contextoConsultaRef.current)
          || consultarFluxos(data,query,contextoConsultaRef.current)
          || executarConsultaEstoque(data,query,contextoConsultaRef.current));
      diagnosticarCentavosEstoque(data, query);
      console.log('[ESTOQUE] Diagnóstico final:', {
        interpretacaoOK: interpretacao.ok,
        validacaoOK: validacaoIA.ok,
        motivoValidacao: validacaoIA.motivo,
        resultadoIA,
        resultadoContinuidade,
        resultadoInventario,
        resultadoFluxos,
        resultadoEmpresas,
        resultadoFinal: resultado
      });
      await new Promise(resolve => setTimeout(resolve, Math.max(0, 1400 - (performance.now() - inicio))));
      if (versao !== consultaVersaoRef.current) return;
      if (resultado.ok) {
        contextoConsultaRef.current = atualizarContexto(
          contextoConsultaRef.current, resultado, resultadoIA?.ok && validacaoIA.ok ? validacaoIA.plano : null
        );
      }
      setMessages(prev => [...prev, {
        id:novoId(),sender:'bot',text:resultado.texto,
        auditoria:resultado.ok?resultado.auditoria:null,
        timestamp:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}),
        badge:resultado.ok?(resultadoIA?.ok?'IA + Motor Analítico • Memória Local':'Motor Analítico • Memória Local'):'Consulta não concluída'
      }]);
    } catch (err) {
      console.error('Falha no motor analítico:',err);
      await new Promise(resolve => setTimeout(resolve, Math.max(0, 1400 - (performance.now() - inicio))));
      if (versao !== consultaVersaoRef.current) return;
      setMessages(prev => [...prev, {id:novoId(),sender:'bot',text:'⚠️ Não foi possível concluir a consulta. Nenhum valor foi estimado.',badge:'Aviso',timestamp:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}]);
    } finally { if (versao === consultaVersaoRef.current) { enviandoRef.current = false; setIsLoading(false); } }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClearChat = () => {
    consultaVersaoRef.current++;
    enviandoRef.current = false;
    setIsLoading(false);
    contextoConsultaRef.current = {};
    setVisibleSqlId(null);
    setMessages([
      {
        id: novoId(),
        sender: 'bot',
        text: 'Histórico limpo. Pode perguntar novamente.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        badge: 'Pronto'
      }
    ]);
    setShowSuggestions(true);
  };

  const isReady = !loading && (data.length > 0 || inventarioData.length > 0);
  

  return (
    <div className="flex flex-col h-full w-full bg-[#0a0a0a] text-white">
      {/* Minimal Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A2A2A]/50 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="animate-float-header" style={{ perspective: '400px' }}>
            <style>{`
              @keyframes floatHeader {
                0%, 100% { 
                  transform: translateY(0px) rotateY(-15deg) rotateX(6deg) rotateZ(-5deg); 
                }
                50% { 
                  transform: translateY(-4px) rotateY(-10deg) rotateX(4deg) rotateZ(-3deg); 
                }
              }
              .animate-float-header {
                animation: floatHeader 3.5s ease-in-out infinite;
                transform-style: preserve-3d;
              }
            `}</style>
            <Scanner3DIcon size={32} isProcessing={false} />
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
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6 custom-scrollbar min-h-0 flex flex-col">
        {!hasUserMessages && (
          <div className="flex flex-col items-center justify-center flex-1 text-center px-4 py-8">
            <div className="mb-8 animate-float" style={{ perspective: '800px' }}>
              <style>{`
                @keyframes floatIcon {
                  0%, 100% { 
                    transform: translateY(0px) rotateY(-18deg) rotateX(8deg) rotateZ(-6deg); 
                  }
                  50% { 
                    transform: translateY(-14px) rotateY(-12deg) rotateX(6deg) rotateZ(-4deg); 
                  }
                }
                .animate-float {
                  animation: floatIcon 3.8s ease-in-out infinite;
                  transform-style: preserve-3d;
                }
              `}</style>
              <Scanner3DIcon size={150} isProcessing={false} />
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
              className={`flex items-center justify-center shrink-0 ${
                msg.sender === 'user'
                  ? 'w-9 h-9 rounded-full bg-[#2A2A2A]'
                  : ''
              }`}
            >
              {msg.sender === 'user' ? (
                <User className="w-4 h-4 text-gray-300" />
              ) : (
                <Scanner3DIcon size={36} isProcessing={false} />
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
                {msg.sender === 'bot' && msg.auditoria && (
                  <div className="mt-3">
                    <button
                      onClick={() => setVisibleSqlId(visibleSqlId === msg.id ? null : msg.id)}
                      className="text-[11px] text-[#8c9ba5] hover:text-[#f58220] flex items-center gap-1"
                    >
                      <Code2 className="w-3 h-3" />
                      {visibleSqlId === msg.id ? 'Ocultar detalhes' : 'Ver detalhes do cálculo'}
                    </button>
                    {visibleSqlId === msg.id && (
                      <pre className="mt-2 p-3 rounded-lg bg-[#0c0c0c] border border-[#2A2A2A] text-[11px] text-emerald-400 overflow-x-auto font-mono">
                        {JSON.stringify(msg.auditoria, null, 2)}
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
            <div className="flex items-center justify-center">
              <Scanner3DIcon size={36} isProcessing={true} />
            </div>
            <div className="flex items-center gap-2 text-sm text-[#8c9ba5] py-2">
              <span role="status" aria-live="polite">Analisando os dados do estoque...</span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Suggestions (only when no user messages) */}
      {showSuggestions && !hasUserMessages && (
        <div className="px-4 pb-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-3xl mx-auto">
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
      <div className="p-4 border-t border-[#2A2A2A]/50 shrink-0">
        <div className="w-full max-w-3xl mx-auto">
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
            Âmbar Energia • Memória local • Consultas controladas
          </p>
        </div>
      </div>
    </div>
  );
}
