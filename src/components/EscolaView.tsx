import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { SchoolClass, SchoolInfo, SchoolStage, SchoolState } from '../types/entresinais';

interface EscolaViewProps {
  escola: SchoolState;
  planosCount: number;
  onUpdateInfo: (info: SchoolInfo) => void;
  onAddClass: (turma: SchoolClass) => void;
  onDeleteClass: (id: string) => void;
}

export function EscolaView({
  escola,
  planosCount,
  onUpdateInfo,
  onAddClass,
  onDeleteClass,
}: EscolaViewProps) {
  const [nome, setNome] = useState(escola.info.nome);
  const [rede, setRede] = useState(escola.info.rede);
  const [uf, setUf] = useState(escola.info.uf);

  const [turmaNome, setTurmaNome] = useState('');
  const [turmaEtapa, setTurmaEtapa] = useState<SchoolStage>('Fundamental I');
  const [turmaDocente, setTurmaDocente] = useState('');
  const [turmaDisciplina, setTurmaDisciplina] = useState('');

  useEffect(() => {
    setNome(escola.info.nome);
    setRede(escola.info.rede);
    setUf(escola.info.uf);
  }, [escola.info]);

  const docentesUnicos = new Set(escola.turmas.map((t) => t.docente.trim().toLowerCase())).size;
  const mediaParticipacao = escola.turmas.length
    ? Math.round(
        escola.turmas.reduce((acc, t) => acc + parseInt(t.participacao, 10), 0) /
          escola.turmas.length
      )
    : 0;

  const handleSubmitInfo = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateInfo({
      nome: nome.trim(),
      rede,
      uf: uf.trim(),
    });
  };

  const handleSubmitTurma = (e: React.FormEvent) => {
    e.preventDefault();
    onAddClass({
      id: `t-${Date.now()}`,
      nome: turmaNome.trim(),
      etapa: turmaEtapa,
      docente: turmaDocente.trim(),
      disciplina: turmaDisciplina.trim(),
      participacao: '75%',
    });
    setTurmaNome('');
    setTurmaDocente('');
    setTurmaDisciplina('');
  };

  return (
    <section aria-labelledby="titulo-escola" className="space-y-6">
      <div>
        <h1
          id="titulo-escola"
          className="text-2xl sm:text-3xl font-extrabold text-[var(--es-blue-dark)] tracking-tight"
        >
          Espaço da Escola e Gestão Escolar
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-[var(--es-muted)] max-w-2xl">
          Organize instituição, docentes e turmas, acompanhe os materiais utilizados e visualize
          indicadores agregados de participação.
        </p>
      </div>

      <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-amber-soft)] p-4 text-sm text-[var(--es-text)]">
        <strong>Protótipo com dados demonstrativos locais:</strong> Em respeito ao ECA e à LGPD,
        este painel não coleta nomes, CPFs ou notas individuais de menores de idade — apenas
        indicadores agregados por turma.
      </div>

      {/* KPIs Agregados */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--es-blue)]">
            {escola.turmas.length}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Turmas organizadas</p>
          <p className="text-xs text-[var(--es-muted)]">Fundamental e Médio</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--es-green)]">
            {docentesUnicos}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Docentes participantes</p>
          <p className="text-xs text-[var(--es-muted)]">Com turmas ativas</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Indicador agregado</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--es-blue-dark)]">
            {planosCount}
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">Planos de aula na escola</p>
          <p className="text-xs text-[var(--es-muted)]">Transversais em Libras</p>
        </div>

        <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5">
          <p className="text-xs font-semibold text-[var(--es-muted)]">Sem exposição individual</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--es-blue)]">
            {mediaParticipacao}%
          </p>
          <p className="mt-1 text-sm font-bold text-[var(--es-text)]">
            Engajamento médio por turma
          </p>
          <p className="text-xs text-[var(--es-muted)]">Métrica anônima agregada</p>
        </div>
      </div>

      {/* Formulários */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSubmitInfo}
          className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
            Dados da Instituição (Local / Demo)
          </h2>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="esc-nome" className="text-xs font-bold text-[var(--es-text)]">
              Nome da escola
            </label>
            <input
              id="esc-nome"
              type="text"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="esc-rede" className="text-xs font-bold text-[var(--es-text)]">
                Rede de ensino
              </label>
              <select
                id="esc-rede"
                value={rede}
                onChange={(e) => setRede(e.target.value)}
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              >
                <option value="Pública Estadual">Pública Estadual</option>
                <option value="Pública Municipal">Pública Municipal</option>
                <option value="Pública Federal">Pública Federal</option>
                <option value="Privada">Privada</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="esc-uf" className="text-xs font-bold text-[var(--es-text)]">
                Cidade / UF
              </label>
              <input
                id="esc-uf"
                type="text"
                required
                value={uf}
                onChange={(e) => setUf(e.target.value)}
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer"
          >
            Atualizar Escola (Local)
          </button>
        </form>

        <form
          onSubmit={handleSubmitTurma}
          className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
            Cadastrar Turma e Docente Responsável
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="turma-nome" className="text-xs font-bold text-[var(--es-text)]">
                Turma
              </label>
              <input
                id="turma-nome"
                type="text"
                required
                value={turmaNome}
                onChange={(e) => setTurmaNome(e.target.value)}
                placeholder="Ex.: 8º Ano B"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="turma-etapa" className="text-xs font-bold text-[var(--es-text)]">
                Etapa
              </label>
              <select
                id="turma-etapa"
                value={turmaEtapa}
                onChange={(e) => setTurmaEtapa(e.target.value as SchoolStage)}
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              >
                <option value="Fundamental I">Fundamental I</option>
                <option value="Fundamental II">Fundamental II</option>
                <option value="Ensino Médio">Ensino Médio</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="turma-docente" className="text-xs font-bold text-[var(--es-text)]">
                Docente / Colaborador(a)
              </label>
              <input
                id="turma-docente"
                type="text"
                required
                value={turmaDocente}
                onChange={(e) => setTurmaDocente(e.target.value)}
                placeholder="Ex.: Prof. Carlos Eduardo"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="turma-disciplina" className="text-xs font-bold text-[var(--es-text)]">
                Disciplina integrada
              </label>
              <input
                id="turma-disciplina"
                type="text"
                required
                value={turmaDisciplina}
                onChange={(e) => setTurmaDisciplina(e.target.value)}
                placeholder="Ex.: História"
                className="w-full rounded-lg border border-[var(--es-border)] bg-[var(--es-surface)] px-3 py-2 text-sm text-[var(--es-text)]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-[var(--es-btn-green)] px-4 py-2 text-xs font-bold text-white hover:brightness-95 transition-all cursor-pointer"
          >
            Adicionar Turma (Local)
          </button>
        </form>
      </div>

      {/* Tabela de Turmas */}
      <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
          Turmas, docentes e participação agregada (dados demonstrativos)
        </h2>
        <div className="overflow-x-auto rounded-lg border border-[var(--es-border)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]">
                <th className="px-4 py-3 font-bold">Turma</th>
                <th className="px-4 py-3 font-bold">Etapa</th>
                <th className="px-4 py-3 font-bold">Docente</th>
                <th className="px-4 py-3 font-bold">Disciplina</th>
                <th className="px-4 py-3 font-bold">Participação agregada</th>
                <th className="px-4 py-3 font-bold">Ação</th>
              </tr>
            </thead>
            <tbody>
              {escola.turmas.map((turma) => (
                <tr key={turma.id} className="border-t border-[var(--es-border)]">
                  <td className="px-4 py-3 font-bold text-[var(--es-text)]">{turma.nome}</td>
                  <td className="px-4 py-3 text-[var(--es-muted)]">{turma.etapa}</td>
                  <td className="px-4 py-3 text-[var(--es-text)]">{turma.docente}</td>
                  <td className="px-4 py-3 text-[var(--es-muted)]">{turma.disciplina}</td>
                  <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[var(--es-green)]">
                    {turma.participacao}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onDeleteClass(turma.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] px-2.5 py-1 text-xs font-bold text-[var(--es-danger-text)] hover:bg-[#B83A3A] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remover</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
