// Importado primeiro por main.tsx: os imports são avaliados na ordem, então este módulo roda antes do xterm e do React.
// Assim todo <style> criado em tempo de execução leva o nonce, mesmo que uma versão futura da biblioteca crie estilo ao carregar.
import { aplicarNonceNosEstilos } from './nonce-de-estilos';

aplicarNonceNosEstilos();
