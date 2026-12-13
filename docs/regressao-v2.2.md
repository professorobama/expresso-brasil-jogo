# Microetapa 22 — Plano de regressão integrada

Revisão base aprovada na microetapa 21: fae606fa67e6f74e8f9ec0ebc5dadf82a5376edd345f4e4b203bcd882b3aa127 (106/106 Chromium).
A matriz CI executa a mesma suíte de 112 cenários em Chromium, Firefox e WebKit (336 execuções previstas, não resultados). Playwright 1.51.1, Ubuntu 24.04, headless, locale pt-BR. Firefox não suporta a flag isMobile do Playwright: larguras e toque são testados, não a emulação completa de um celular. Nenhum teste de navegador é dispensado por engine. A suíte funcional usa relógio de animação simulado; esperas de API usam polling real. Fullscreen é testado quando disponível e com fallback.
 
## RNF e evidências
| RNF | Verificação / limite |
|---|---|
| 001 | HTML/CSS/JS, recursos servidos e verificação de sintaxe |
| 002 | Matriz de três engines; WebKit Linux não equivale a Safari/iOS físico |
| 003 | Sete telas, 320/375/390/768/1024/1280/1920 px; texto XL em extremos; testes prévios complementares |
| 004 | Modo econômico limita desenho a aproximadamente 30 FPS sem alterar física. Medição de desenho real durante 4s em cabine chuvosa, 1280x800, em cada modo. Metas 60/30; guardas CI >=50 e 25–35 FPS para tolerar variabilidade headless. Atingimento das metas em dispositivos de referência deve ser homologado fisicamente; não confundir guarda CI com meta. |
| 005 | Três contextos frios por engine, servidor local loopback, página carregada e navigationReady, até 3000 ms em cada. Não representa rede móvel nem Vercel. |
| 006 | Contraste de pares amostrados; auditoria visual completa e leitores de tela pendentes |
| 007 | Tab, Enter, setas, foco, diálogos; homologação humana pendente |
| 008 | Rótulos/alternativas textuais, indicadores e fallback sonoro |
| 009 | Nenhuma requisição externa da aplicação nas navegações testadas, nenhum formulário de cadastro ou campos pessoais. Voz fornecida pelo navegador pode depender do dispositivo; sem garantia de voz offline. |
| 010 | Saves antigos e válidos, migração, recuperação, persistência de viagens e preferências |
| 011 | Web Locks quando disponível; fallback de comparação otimista e evento storage. O fallback não oferece atomicidade entre duas escritas simultâneas; não é equivalente a um bloqueio exclusivo. |
| 012 | Módulos clássicos por responsabilidade, manifesto e documentação |
| 013 | Somente release/2.2; main preservada |
| 014 | Matriz verde e aprovação humana antes de merge |
| 015 | Alias estável de produção e candidato de rollback conferidos na Vercel; rollback real não executado para preservar produção |

## Execução
npm install --no-save --ignore-scripts playwright@1.51.1
npx playwright install --with-deps chromium firefox webkit
QA_BROWSER=chromium node tests/browser-qa.mjs
QA_BROWSER=firefox node tests/browser-qa.mjs
QA_BROWSER=webkit node tests/browser-qa.mjs

Métricas são publicadas em linhas METRIC JSON; resultados RESULT. Não declarar aprovação antes de consultar os logs reais.
Pendências da microetapa 23: dispositivos físicos, leitores de tela, áudio real, auditoria de contraste abrangente, rede real e desempenho em dispositivo de referência. Não alterar produção ou plano Vercel nesta etapa.

## Correção após execução 94
A execução 94 registrou Chromium 112/112, WebKit 112/112 e Firefox 109/112. As três falhas Firefox foram timeouts de contexto Web Audio ou ganho master, não falhas de física ou armazenamento. A ausência de saída sonora no runner headless é uma hipótese, não uma causa confirmada pelos logs. O CI passa a preparar uma saída virtual PulseAudio para todos os engines, sem desabilitar políticas de autoplay. O jogo solicita resume dentro do gesto antes da construção do grafo e aplica ganho zero diretamente ao silenciar; a suíte continua exigindo AudioContext running com relógio avançando e ganho real reduzido, e inclui diagnóstico em caso de falha. Mesmos 112 cenários por engine, nenhuma exclusão. A saída virtual não comprova qualidade sonora audível em dispositivo físico.
