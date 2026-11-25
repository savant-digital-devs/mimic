import { describe, expect, it } from 'vitest';
import { comandoParaReabrir } from './detalhes-do-aplicativo';

const LUGARES = { raiz: 'C:\\Users\\a\\AppData\\Local\\Programs\\Mimic', pastaDoAtalho: 'C:\\Users\\a\\Start Menu\\Programs', pastaDoWindows: 'C:\\Windows' };

describe('reabrir pela barra de tarefas (D-282)', () => {
  it('instalado pela atualização: abre o atalho, que segue a versão mais nova', () => {
    expect(comandoParaReabrir('C:\\Users\\a\\AppData\\Local\\Programs\\Mimic\\versoes\\0.18.0-alpha.3-8c266b3\\Mimic.exe', LUGARES)).toBe('"C:\\Windows\\explorer.exe" "C:\\Users\\a\\Start Menu\\Programs\\Mimic.lnk"');
  });
  it('aberto de outro lugar (zip extraído): o próprio executável', () => {
    expect(comandoParaReabrir('D:\\Downloads\\diario\\Mimic.exe', LUGARES)).toBe('"D:\\Downloads\\diario\\Mimic.exe"');
  });
});
