import type { ReactNode } from 'react';
import type { IdDoModulo } from './modulos';
import { TelaDeAgentes } from './TelaDeAgentes';
import { TelaDeAutomacoes } from './TelaDeAutomacoes';
import { TelaDeCodeReview } from './TelaDeCodeReview';
import { TelaDeConsumo } from './TelaDeConsumo';
import { TelaDeSkills } from './TelaDeSkills';
import { TelaDoBanco } from './TelaDoBanco';
import { TelaDoCloudWatch } from './TelaDoCloudWatch';

// Protótipo de interface (D-251, D-266): a tela cheia de cada módulo que não tem painel na barra lateral.
const TELAS: Partial<Record<IdDoModulo, () => ReactNode>> = {
  revisao: TelaDeCodeReview,
  agentes: TelaDeAgentes,
  automacoes: TelaDeAutomacoes,
  skills: TelaDeSkills,
  consumo: TelaDeConsumo,
  banco: TelaDoBanco,
  aws: TelaDoCloudWatch,
};

export function TelaDoModulo({ id }: { id: IdDoModulo }) {
  const Tela = TELAS[id];
  return Tela ? <Tela /> : null;
}
