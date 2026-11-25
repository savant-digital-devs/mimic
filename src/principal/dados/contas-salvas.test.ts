import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { conteudoDoJwt, criarArquivoDasContas, lerLogin, planoDoChatGpt, planoDoClaude } from './contas-salvas';

vi.mock('../log/log', () => ({ registrar: () => undefined }));

const jwt = (conteudo: object) => `x.${Buffer.from(JSON.stringify(conteudo)).toString('base64url')}.y`;

describe('planos', () => {
  it('Claude pelo tipo e pela faixa; ChatGPT pelo nome', () => {
    expect(planoDoClaude('max', 'default_claude_max_5x')).toBe('Max 5x');
    expect(planoDoClaude('max', 'default_claude_max_20x')).toBe('Max 20x');
    expect(planoDoClaude('pro', 'default_claude_pro')).toBe('Pro');
    expect(planoDoClaude(null, null)).toBeNull();
    expect(planoDoChatGpt('plus')).toBe('Plus');
  });
  it('lê o conteúdo de um JWT e recusa lixo', () => {
    expect(conteudoDoJwt(jwt({ email: 'a@b' }))).toEqual({ email: 'a@b' });
    expect(conteudoDoJwt('sem-pontos')).toBeNull();
    expect(conteudoDoJwt('a.%%%.b')).toBeNull();
  });
});

describe('lerLogin', () => {
  it('Claude: token e plano da credencial, e-mail do perfil', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'mimic-contas-'));
    writeFileSync(join(pasta, '.credentials.json'), JSON.stringify({ claudeAiOauth: { accessToken: 'tok', expiresAt: 123, subscriptionType: 'max', rateLimitTier: 'default_claude_max_5x' } }));
    writeFileSync(join(pasta, '.claude.json'), JSON.stringify({ oauthAccount: { emailAddress: 'eu@exemplo.dev' }, projects: {} }));
    expect(await lerLogin('claude', pasta, null)).toEqual({ token: 'tok', contaDoProvedor: null, expiraEm: 123, email: 'eu@exemplo.dev', plano: 'Max 5x' });
  });
  it('Codex: token, conta, e-mail e plano do auth.json', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'mimic-contas-'));
    const idToken = jwt({ email: 'eu@exemplo.dev', 'https://api.openai.com/auth': { chatgpt_plan_type: 'pro', chatgpt_account_id: 'acc-2' } });
    writeFileSync(join(pasta, 'auth.json'), JSON.stringify({ OPENAI_API_KEY: null, tokens: { access_token: jwt({ exp: 2_000 }), id_token: idToken, account_id: 'acc-1' } }));
    expect(await lerLogin('codex', pasta, null)).toMatchObject({ contaDoProvedor: 'acc-1', expiraEm: 2_000_000, email: 'eu@exemplo.dev', plano: 'Pro' });
  });
  it('sem arquivo, ou arquivo estragado, não há login', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'mimic-contas-'));
    expect(await lerLogin('claude', pasta, null)).toBeNull();
    writeFileSync(join(pasta, 'auth.json'), '{estragado');
    expect(await lerLogin('codex', pasta, null)).toBeNull();
  });
});

describe('arquivo das contas', () => {
  it('grava e lê; descarta entradas inválidas e ativas que apontam para conta que não existe', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'mimic-contas-'));
    const arquivo = criarArquivoDasContas(pasta);
    expect(arquivo.ler()).toEqual({ contas: [], ativas: {} });
    arquivo.gravar({ contas: [{ id: 'claude-1', provedor: 'claude', apelido: 'A', propria: true }], ativas: { claude: 'claude-1' } });
    expect(arquivo.ler()).toEqual({ contas: [{ id: 'claude-1', provedor: 'claude', apelido: 'A', propria: true }], ativas: { claude: 'claude-1' } });
    writeFileSync(join(pasta, 'contas.json'), JSON.stringify({ contas: [{ id: '../x', provedor: 'claude', apelido: 'A', propria: true }, { id: 'grok-1', provedor: 'grok', apelido: 'G', propria: true }], ativas: { claude: 'sumiu' } }));
    expect(arquivo.ler()).toEqual({ contas: [], ativas: {} });
  });
});
