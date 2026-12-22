export interface PersonOption { familyId: string; personId: string; name: string; familyName?: string }
export interface IdentificationIssue { familyId: string; name: string; familyName: string }
export interface Enrollment extends PersonOption {
  removed?: boolean;
  status: 'active' | 'withdrawn';
  periods: Array<{ startedAt: string; endedAt: string | null }>;
}
export interface FamilySummary {
  responsavel: string;
  situacaoFamiliar: string | null;
  escolaridade: string;
  necessidades: string[];
  rendaFamiliar: number | null;
  tipoMoradia: string | null;
  quantidadeComodos: number | null;
  possuiCadUnico: boolean | null;
  qualBeneficio: string;
  familiares: Array<{ nome: string; parentesco: string }>;
}
export interface PersonDetails {
  options: Array<{ id: string; name: string }>;
  person: PersonOption & { removed?: boolean };
  family: FamilySummary;
  history: Array<{ activities: Array<{ id: string; name: string }>; projectId: string; projectName: string; status: string;
    periods: Array<{ startedAt: string; endedAt: string | null }> }>;
}
