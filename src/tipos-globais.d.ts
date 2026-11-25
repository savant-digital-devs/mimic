/** Constante de build: verdadeira só no artefato de teste (ponte de teste e substitutos). */
declare const __MIMIC_TESTE__: boolean;
/** Constante de build: verdadeira só em `npm run dev` (electron-vite serve); nenhum build a tem. */
declare const __MIMIC_DEV__: boolean;
/** Constante de build (D-278): o commit do git de que o build saiu, ou vazio. */
declare const __MIMIC_COMMIT__: string;
/** Folhas de estilo importadas pela interface (o bundler as extrai para arquivos). */
declare module '*.css';
