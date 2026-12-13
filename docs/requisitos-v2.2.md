# Expresso Brasil 2.2 — Requisitos aprovados

Escopo aprovado na microetapa 10. Microetapa 11: arquitetura, sem novas funcionalidades. Produção 2.1 preservada.

## Requisitos funcionais (60)

### Menu principal
- RF-001 [Alta]: Tela inicial com identidade própria
- RF-002 [Alta]: Continuar viagem salva
- RF-003 [Alta]: Navegação entre áreas
- RF-004 [Alta]: Resumo de nível, dinheiro e frota
- RF-005 [Média]: Saudação personalizada e mascote

### Painel de direção
- RF-006 [Alta]: Velocímetro digital e analógico
- RF-007 [Alta]: Indicadores de combustível, energia e progresso
- RF-008 [Alta]: Controles de direção ampliados
- RF-009 [Alta]: Pausa e retomada da simulação
- RF-010 [Alta]: Indicadores de portas, chuva, pedágio e direção

### Cabine do motorista
- RF-011 [Alta]: Volante e painel redesenhados
- RF-012 [Alta]: Retrovisores com trânsito simplificado
- RF-013 [Média]: Animações dos indicadores
- RF-014 [Média]: Limpador visual aprimorado
- RF-015 [Alta]: Alternância de cabine e visão externa

### Rodovias e cenários
- RF-016 [Alta]: Variações urbanas, rurais e serranas
- RF-017 [Alta]: Dia, noite e chuva aprimorados
- RF-018 [Alta]: Placas e sinalização
- RF-019 [Média]: Representação de veículos do trânsito
- RF-020 [Média]: Árvores, pontes e prédios

### Rodoviárias
- RF-021 [Alta]: Redesenho dos terminais
- RF-022 [Média]: Passageiros aguardando
- RF-023 [Alta]: Animação de embarque e desembarque
- RF-024 [Média]: Painel de destino e plataforma
- RF-025 [Alta]: Sequência visual de chegada

### Garagem interativa
- RF-026 [Alta]: Exposição dos seis modelos
- RF-027 [Alta]: Ficha técnica
- RF-028 [Alta]: Prévia de pintura sem cobrança
- RF-029 [Alta]: Assentos e andares visuais
- RF-030 [Alta]: Disponibilidade, nível e ocupação

### Sistema de áudio
- RF-031 [Alta]: Som de motor e aceleração
- RF-032 [Alta]: Buzina, freio e portas aprimorados
- RF-033 [Média]: Chuva e ambiente
- RF-034 [Alta]: Narração em português brasileiro
- RF-035 [Alta]: Volumes separados de efeitos e narração

### Tutorial interativo
- RF-036 [Alta]: Tutorial inicial opcional
- RF-037 [Alta]: Destacar controle necessário
- RF-038 [Alta]: Validar ações
- RF-039 [Alta]: Repetir, ignorar ou abandonar
- RF-040 [Média]: Certificado virtual

### Acessibilidade
- RF-041 [Alta]: Alto contraste
- RF-042 [Alta]: Três tamanhos de texto
- RF-043 [Alta]: Controles simplificados
- RF-044 [Alta]: Teclado e leitores de tela
- RF-045 [Alta]: Movimentos reduzidos

### Conquistas
- RF-046 [Média]: Galeria visual
- RF-047 [Média]: Medalhas por objetivos
- RF-048 [Alta]: Barra de nível e XP
- RF-049 [Média]: Celebração de chegada
- RF-050 [Alta]: Próximo objetivo

### Administração visual
- RF-051 [Alta]: Redesenhar painel administrativo
- RF-052 [Média]: Gráficos de receitas e despesas
- RF-053 [Média]: Cartões de motoristas
- RF-054 [Alta]: Acompanhamento de viagens automáticas
- RF-055 [Alta]: Informações das filiais

### Configurações
- RF-056 [Alta]: Central de preferências
- RF-057 [Média]: Tela cheia quando suportada
- RF-058 [Alta]: Persistência das preferências
- RF-059 [Alta]: Estado de salvamento e sessão ativa
- RF-060 [Alta]: Restaurar preferências sem apagar progresso

## Requisitos não funcionais (15)
- RNF-001: Manter HTML5, CSS3 e JavaScript
- RNF-002: Testar Chromium, Firefox e WebKit
- RNF-003: Validar larguras de 320 a 1920 px
- RNF-004: Meta de 60 FPS em dispositivos de referência e 30 FPS no modo econômico
- RNF-005: Meta de carregamento de até 3 s em condição de teste definida
- RNF-006: Contraste de texto normal 4,5:1 e grande 3:1
- RNF-007: Teclado, foco visível e ausência de armadilhas
- RNF-008: Informação importante em texto, além de cor, áudio e Canvas
- RNF-009: Nenhuma coleta de dados pessoais adicionais
- RNF-010: Preservar e migrar dados válidos 2.1
- RNF-011: Manter proteção de gravações desatualizadas
- RNF-012: Separar responsabilidades e documentar
- RNF-013: Desenvolvimento em branch separada
- RNF-014: Aprovar testes obrigatórios antes de publicar
- RNF-015: Preservar URL e possibilidade de rollback

## Critérios transversais
- Acesso às áreas principais com até dois toques a partir do menu.
- Pausa congela deslocamento, combustível e energia do jogador; funcionários continuam pelo relógio da empresa. Sair da direção pausa e salva.
- Animações puláveis e não alteram contagens de passageiros. Tutorial isolado da empresa.
- Áudio opcional, texto sempre disponível, sem microfone, sem serviços pagos; narração pt-BR se disponível.
- WCAG 2.2 AA como meta, não certificação; controles principais 64 px de altura, secundários 48 × 48 px, texto 16–20 px.
- Sem mudanças nas regras financeiras, sem dinheiro real, anúncios, cadastro, backend ou coleta adicional.
- Preferências separadas do progresso. Manter chaves de armazenamento v1/v2 e bloqueio de sessão.

## Plano de testes
Preservar as 68 verificações anteriores (40 de lógica, 28 Chromium, com sobreposição de cenários). Planejar 42 novos cenários: navegação 5, tutorial 5, direção 5, áudio 4, acessibilidade 8, responsividade 4, renderização 4, preferências 4, desempenho 3. Meta 110 verificações, sem confundir com resultados executados. Exigir ausência de defeitos críticos/altos, regressões aprovadas, migração, testes de teclado/leitor de tela, validação visual/sonora humana, dispositivos e aprovação explícita para merge.

## Arquitetura atual — microetapa 11
HTML, CSS e dez scripts clássicos separados em ordem explícita. Ainda há estado global compartilhado; não são módulos ES independentes. A extração preserva o código original; a decomposição semântica ocorrerá incrementalmente com os requisitos. core.js: catálogo/utilidades; storage.js: leitura, validação e sessão; state.js: estado da viagem e salvamento; company.js: operações de filial; audio.js: efeito sonoro; company-ui.js: finanças e interface administrativa; ui.js: garagem e rotas; game.js: ações e regras; renderer.js: Canvas; bootstrap.js: loop e inicialização. base.css: CSS original. Sem alterar título 2.1 nesta etapa, para indicar que novas funcionalidades ainda não foram implementadas.

## Execução e CI
Abrir index.html por servidor estático local (Live Server, ou python -m http.server 8000). Testes: npm install --no-save --ignore-scripts playwright@1.51.1; npx playwright install chromium; node tests/browser-qa.mjs. O manifesto tests/qa-files.txt deve incluir cada arquivo de execução/teste novo para o CI baixar a revisão exata. GitHub Actions e Vercel preview são processos paralelos; main não deve ser alterada antes da aprovação. 

## Próximas microetapas
12 Design System/menu; 13 painel/cabine; 14 rodovias/rodoviárias; 15 garagem; 16 áudio; 17 tutorial; 18 acessibilidade; 19 conquistas; 20 administração; 21 configurações; 22 regressão; 23 homologação; 24 publicação. V2.3 novas regras empresariais; v2.4 PWA; v3.0 3D.
