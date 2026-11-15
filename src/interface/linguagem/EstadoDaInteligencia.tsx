import { useEffect, useRef, useState } from 'react';
import type { EstadoDoServidor, ServidorDeLinguagem } from '../../compartilhado/linguagem/contrato';
import {
  estadoComMotivo,
  estadoDaInteligencia,
  NOMES_DOS_ESTADOS_DO_SERVIDOR,
  NOMES_DOS_MOTIVOS_DE_INDISPONIVEL,
  reiniciarServidor,
  SERVIDORES_DO_ARQUIVO,
  servidorEmErro,
} from '../../compartilhado/textos';
import { Menu } from '../comum/Menu';
import { gerenteDeLinguagem } from './fonte-da-linguagem';
import './inteligencia.css';

const textoDoEstado = (servidor: ServidorDeLinguagem): string =>
  estadoComMotivo(NOMES_DOS_ESTADOS_DO_SERVIDOR[servidor.estado], servidor.motivo === null ? null : NOMES_DOS_MOTIVOS_DE_INDISPONIVEL[servidor.motivo]);

interface Propriedades {
  projetoId: string;
  linguagem: string;
  servidores: readonly ServidorDeLinguagem[];
  /** O pior estado dos servidores do arquivo, quando é um que a barra mostra; `null` some o item (e o anúncio continua). */
  estado: EstadoDoServidor | null;
}

/**
 * R-15.6: o estado da inteligência do arquivo na barra de status, ao lado da linguagem, só fora de "pronto". Cada estado tem
 * forma própria além do texto (`inteligencia.css`). Clicar abre a lista dos servidores do arquivo, com o estado, o motivo e
 * "Reiniciar". A mudança para erro é anunciada ao leitor de tela pela região `aria-live`, que fica sempre no DOM.
 */
export function EstadoDaInteligencia({ projetoId, linguagem, servidores, estado }: Propriedades) {
  const botao = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const [anuncio, setAnuncio] = useState('');
  const anterior = useRef<EstadoDoServidor | null>(estado);

  useEffect(() => {
    if (estado === 'erro' && anterior.current !== 'erro') {
      const emErro = servidores.find((s) => s.estado === 'erro');
      setAnuncio(servidorEmErro(emErro?.nome ?? linguagem));
    } else if (estado !== 'erro') setAnuncio('');
    anterior.current = estado;
  }, [estado, servidores, linguagem]);

  const texto = estado === null ? '' : textoDoEstado(servidores.find((s) => s.estado === estado) ?? servidores[0]!);
  return (
    <>
      {estado !== null && (
        <button
          ref={botao}
          type="button"
          className="barra-de-status__item estado-da-inteligencia"
          data-item="estado-da-inteligencia"
          data-estado={estado}
          aria-haspopup="menu"
          aria-expanded={aberto}
          aria-label={estadoDaInteligencia(linguagem, texto)}
          onClick={() => setAberto((valor) => !valor)}
        >
          <span className="estado-da-inteligencia__marca" aria-hidden="true" />
          {texto}
        </button>
      )}
      {aberto && estado !== null && botao.current && (
        <Menu
          rotulo={SERVIDORES_DO_ARQUIVO}
          itens={servidores.map((servidor) => ({ id: servidor.id, rotulo: reiniciarServidor(servidor.nome, textoDoEstado(servidor)) }))}
          ancora={botao.current}
          aoEscolher={(id) => {
            setAberto(false);
            gerenteDeLinguagem().reiniciar(projetoId, id);
          }}
          aoFechar={() => setAberto(false)}
        />
      )}
      <span className="estado-da-inteligencia__anuncio" aria-live="assertive" data-parte="anuncio-da-inteligencia">
        {anuncio}
      </span>
    </>
  );
}
