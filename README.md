# OurPlace v0.1

Rede social fechada inspirada nas redes clássicas. HTML/CSS/JS, Node.js Netlify Functions, PostgreSQL e SMTP. Branch dev para testes; main para produção.

## Configuração inicial

1. Crie PostgreSQL (Netlify Database ou serviço externo com URL PostgreSQL e TLS). Use bancos distintos para dev e produção.
2. Copie .env.example para .env local (nunca faça commit). Configure DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD (nova senha forte), APP_URL e SMTP_HOST/PORT/USER/PASS/MAIL_FROM (remetente autorizado).
3. Node 22: npm install. Inicialize cada banco com `node --env-file=.env scripts/init.mjs`. O administrador Tiago Custódio é criado uma vez; repetir não altera senha. Remova ADMIN_PASSWORD do ambiente após inicializar.
4. Teste com `npm run dev`. Configure CONTEXT=dev local se necessário para cookies HTTP; em hospedagem use HTTPS.
5. Importe o repositório no Netlify, branch de produção main, publish public e functions netlify/functions (netlify.toml). Ative branch deploy dev. Configure as variáveis no painel, separadas por contexto; APP_URL deve apontar para o domínio correspondente. ADMIN_PASSWORD não é necessário no runtime. Não use dados reais no preview.
6. Valide antes de merge para main. Login do administrador sempre exige código por e-mail; membros podem solicitar código no login. Sem SMTP funcional, convites, recuperação e login admin não funcionam.

## Decisões
Rede privada: perfis e conteúdo visíveis apenas para membros autenticados; e-mail nunca público. Cadastro somente por convite, validade de 7 dias, 3 convites iniciais por membro, 7 comunidades; administrador ilimitado e pode ampliar cotas. Inicialmente somente maiores de 18 anos devido às avaliações de atratividade; campos pessoais opcionais. Fotos JPEG/PNG/WebP compactadas no cliente e armazenadas no PostgreSQL no MVP; migrar para objeto/Blobs se crescer. Uma nota por pessoa/categoria, editável, sem autoavaliação. Primeiros nove amigos/comunidades pela associação mais recente; fundador não pode abandonar comunidade sem transferência de moderação (a implementar). Datas em horário de Brasília no frontend.

## Validação pendente
Executar npm run check, instalar dependências, rodar migração e testar com dois usuários e SMTP real: login, convite, reset, troca de e-mail/senha, perfil, recados, amizade, avaliações, depoimentos, comunidades, banimento, fórum e paginação. Revisar segurança e privacidade antes de abrir a terceiros. MVP não possui auditoria, denúncia, exportação/exclusão de conta, recuperação de cotas expiradas ou limpeza automática de tokens/sessões. Não publicar dados sensíveis sem consentimento.

## Atualização v0.2 (notificações e perfil)
Pare o servidor, faça git pull origin dev e execute `node --env-file=.env scripts/init.mjs` antes de reiniciar. O schema é idempotente: acrescenta seen_at aos recados, amizades e depoimentos sem apagar dados. Registros antigos ainda não marcados podem aparecer como novos na primeira visita. Só amigos aceitos podem avaliar; notas antigas de não amigos são preservadas, mas excluídas da média até existir amizade aceita. Notificações são verificadas na navegação, retorno de foco e a cada minuto enquanto a aba está visível. Abrir solicitações marca os itens exibidos como vistos sem aceitar/rejeitar; abrir os próprios recados marca a página exibida como lida. Não há notificações push.

## Atualização: diretório de pessoas e comunidades moderadas
Execute novamente o init antes de iniciar. Comunidades existentes continuam abertas com fórum visível; novas podem exigir aprovação e esconder o fórum de não membros. O moderador pode remover membros (permite nova solicitação) ou banir (impede retorno); aprovação e recusa disponíveis na própria comunidade. O contador de recados usa seen_at e ignora recados próprios; recados históricos sem estado de leitura podem aparecer como novos até serem abertos ou marcados como lidos. A tela distingue explicitamente total de novos. As onze frases de login são sorteadas a cada carregamento completo. Ainda não há notificação global para solicitações de comunidades.

## Atualização v0.3
Rode init novamente antes de iniciar. Novos módulos: pesquisa, privacidade amigos-only, visitas recíprocas opt-in, aniversários a partir do campo textual, destaque por número de membros, edição e desbanimento de comunidades, solicitações de entrada, enquetes (2–5 opções, voto único, data de fechamento), álbum de 9 fotos, suspensão temporária e denúncias. A Cadeia bloqueia rotas autenticadas exceto me/logout e libera automaticamente ao expirar; três denunciantes distintos em 30 dias suspendem por 30 dias, administrador protegido. Motivos não públicos, registro administrativo em SQL. Antes de produção, revisar risco de denúncias coordenadas e estabelecer recurso/revisão humana. Não há alteração de senha durante suspensão; contato administrativo externo necessário. Fotos continuam compactadas no PostgreSQL. Pesquisa limitada a 200 resultados. Visitas registradas apenas se ambos optarem. Testes integrados pendentes.

## Página inicial e enquetes compactas
Início é a rota padrão após login, cadastro e verificação. Meu perfil continua separado; a rota discover permanece como atalho compatível. Painel usa consultas limitadas, atividades dos últimos 14 dias, sem feed infinito. Sugestões por amigos em comum; aniversários de amigos; destaques por número de membros; não há contador de respostas não lidas (mostra quantidade de itens recentes, não de respostas novas). Enquetes: listagem de metadados sem alternativas/resultados, formulário separado, detalhe com votação e regras de visibilidade existentes. Diretório mostra quantidade de membros e situação pessoal; ingresso somente na página da comunidade. Sem migração de banco nesta atualização.
