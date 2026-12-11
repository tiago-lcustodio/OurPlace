// Ordered release ledger. Historical entries are editorial aliases, never mailed again.
export const releases=[
 {version:'0.6.0',kind:'major',historical:true,day:'2026-12-06T22:43:00-03:00',title:'Lançamento inicial',changes:['Primeiro lançamento privado do OurPlace.']},
 {version:'0.7.0',kind:'major',historical:true,day:'2026-12-07T22:00:00-03:00',title:'Imagens, segurança e convites',changes:['Imagens em recados e fóruns e melhoria das fotografias.','Edição e exclusão de mensagens, privacidade e segurança.','Monitoramento operacional e convites administrativos em lote.']},
 {version:'0.7.1',kind:'minor',historical:true,day:'2026-12-08T09:00:00-03:00',title:'Refinamentos institucionais',changes:['Orientações sobre convites, Conselho, Diretoria e selos.','Gerenciamento do Arquivo Histórico, Diário Oficial e Central de Ajuda.']},
 {version:'0.7.2',kind:'minor',title:'Versionamento e Diário Oficial',changes:['Nova política de versionamento baseada em migrações estruturais.','Notas automáticas de atualização e índice cronológico unificado.','Notificações por e-mail reservadas às versões maiores, com melhorias acumuladas.']}
 ,{version:'0.7.3',kind:'minor',title:'Novas frases e boas-vindas',changes:['Repertório de 200 combinações de frases na Home e no login, distribuídas em oito categorias.','50 recepções personalizadas pelo nome do membro, escolhidas aleatoriamente.']}
 ,{version:'0.8.0',kind:'major',title:'Integrações culturais — Last.fm',changes:['Central de integrações no perfil e nas configurações.','Vinculação autenticada e opcional ao Last.fm, com controle de visibilidade e desvinculação.','Minha Vitrola com músicas recentes e artistas favoritos do último mês.']}
 ,{version:'0.8.1',kind:'minor',title:'Correção da autorização Last.fm',changes:['Correção do tratamento dos tokens e parâmetros de retorno do Last.fm.']}
 ,{version:'0.9.0',kind:'major',title:'Uma nova Vitrola',changes:['Novo visual musical com discos ilustrativos originais e destaque para a faixa em reprodução.','Atualização de músicas recentes a cada minuto com a página visível, atualização manual e horário da consulta.','Estatísticas de artistas, álbuns e faixas em seis períodos, com links para o Last.fm.','Cache compartilhado e temporário respeitando cabeçalhos HTTP e privacidade.']}
 ,{version:'0.9.1',kind:'minor',title:'Ajuste visual da Vitrola',changes:['Ajuste do espaçamento acima do título Minha biblioteca musical.']}
 ,{version:'0.10.0',kind:'major',title:'Robustez e integração musical experimental',changes:['Proteção global das consultas Last.fm, orçamento diário, controle de concorrência e pausa automática diante de falhas.','Monitoramento e controles administrativos da integração.','Preparação experimental de Vitrolas no ar e Sintonia, com cache válido, privacidade e ativação condicionada.']}
 ,{version:'0.10.1',kind:'minor',title:'Privacidade das Vitrolas no ar',changes:['Explicação detalhada do consentimento musical e da privacidade na Home.','Ativação administrativa independente da Home experimental, exclusivamente com cache válido e consentimento individual.','Identificação da fonte, perfil Last.fm e horário da última consulta. Sintonia permanece condicionada à autorização do ambiente.']}
 ,{version:'0.10.2',kind:'minor',title:'Diagnóstico do cache musical',changes:['Contadores administrativos dos motivos de rejeição do cache Last.fm, separados entre músicas recentes e estatísticas.','Política de cache, limites, privacidade e consultas externas preservados.']}
 ,{version:'0.10.3',kind:'minor',title:'Validação de cabeçalhos do Last.fm',changes:['Diagnóstico separado de validade ausente, inválida e expirada nas respostas musicais.','Validação conservadora de diretivas HTTP e preparação de cache heurístico, desativado por padrão.','Proteções de privacidade, limites e consultas externas mantidas.']}
 ,{version:'0.10.4',kind:'minor',title:'Vitrolas da semana',changes:['Links para Vitrolas disponíveis sem consultas externas no carregamento da Home.','Revelação voluntária de artistas dos últimos sete dias, com limite de três membros por consulta e intervalo de 60 segundos.','Novo consentimento semanal independente e monitoramento administrativo, sem armazenamento persistente dos rankings da Home.']}
 ,{version:'0.10.5',kind:'minor',title:'Uma Vitrola da semana mais bonita',changes:['Ranking semanal de até cinco artistas com número de reproduções mediante consentimento atualizado.','Discos ilustrativos, cartões e apresentação visual padronizados com Minha Vitrola.','Limites de consultas e ausência de armazenamento persistente dos rankings preservados.']}
 ,{version:'0.10.6',kind:'minor',title:'Consentimento musical simplificado',changes:['Modalidade única de compartilhamento semanal: até cinco artistas com número de reproduções.','Autorizações anteriores limitadas a três nomes deixam de habilitar rankings; autorizações completas permanecem válidas.','Links das Vitrolas, privacidade e limites de consultas preservados.']}
 ,{version:'0.10.7',kind:'minor',title:'Vitrolas lado a lado',changes:['Cartões de rankings semanais em carrossel horizontal responsivo, com rolagem por toque, mouse ou teclado.','Largura compacta mesmo com uma única Vitrola; limites e consentimento musical preservados.']}
 ,{version:'0.10.8',kind:'minor',title:'Robustez dos filtros musicais',changes:['Estados claros de carregamento, ausência de participantes, erro e intervalo de segurança no botão de revelação.','Sincronização do intervalo de 60 segundos com o servidor e proteção contra respostas atrasadas ao alternar filtros.','Possibilidade de repetir a listagem local após falha, sem recarregar a Home.']}
 ,{version:'0.10.9',kind:'minor',title:'Memórias do OurPlace',changes:['Data de criação e história das comunidades; fundações nas atividades recentes dos amigos.','Arquivo Histórico com marcos coletivos, incluindo os primeiros sete membros, sem identificação individual.','Minha trajetória privada com datas disponíveis de ingresso, amizades, comunidades e Vitrola.']}
 ,{version:'0.10.10',kind:'minor',title:'Memórias ilustradas e navegação administrativa',changes:['Linhas do tempo pessoais, comunitárias e institucionais com ícones, fotografias disponíveis e datas legíveis.','Edição dos acontecimentos manuais diretamente no Arquivo Histórico, sem duplicação da listagem administrativa.','Área administrativa destacada e separada do menu comum.']}
 ,{version:'0.10.11',kind:'minor',title:'Reconstrução das datas históricas',changes:['Recuperação das datas dos marcos antigos com base nos registros de ingresso, amizades e comunidades ainda existentes.','Identificação transparente das datas reconstruídas; preservação das datas de constatação e dos marcos automáticos.']}
 ,{version:'0.10.12',kind:'minor',title:'Nossa memória coletiva',changes:['Arquivo Histórico dedicado à história social; notas de versões permanecem no Diário Oficial.','Novos marcos coletivos de Vitrolas, eventos, primeiras amizades e comunidades e aniversários anuais.','Reconstrução retrospectiva dos novos marcos sem identificação de membros.']}
 ,{version:'0.10.13',kind:'minor',title:'Os primeiros passos',changes:['Novos marcos coletivos de dois e cinco membros, com reconstrução retrospectiva das datas quando possível.','Preservação do marco de sete membros e de todos os demais patamares, sem identificação individual.']}
 ,{version:'0.10.14',kind:'minor',title:'Cada memória, uma pequena história',changes:['Frases breves e criativas para os marcos coletivos, pessoais e comunitários, específicas para cada patamar de crescimento.','Mensagens comemorativas separadas das datas, descrições originais e informações de reconstrução histórica.']}
 ,{version:'0.10.15',kind:'minor',title:'Onde tudo começou',changes:['A fundação do OurPlace permanece na base do Arquivo Histórico, antes dos demais acontecimentos, inclusive os registrados no mesmo dia.']}
];
export const release=releases.at(-1);
export function releaseTitle(r){return 'OurPlace v'+r.version+' — '+r.title}
export function releaseBody(r){return r.changes.map(s=>'• '+s).join('\n')+'\n\nAdministração'}
export function emailBody(r,ledger=releases){
 const i=ledger.findIndex(x=>x.version===r.version);
 if(i<0||r.kind!=='major')throw Error('Versão maior desconhecida');
 let j=i-1;while(j>=0&&ledger[j].kind!=='major')j--;
 const prior=ledger.slice(j+1,i);
 return 'Novidades desta versão\n\n'+r.changes.map(s=>'• '+s).join('\n')+(prior.length?'\n\nMelhorias desde '+(j>=0?'a v'+ledger[j].version:'o lançamento')+'\n\n'+prior.map(x=>'v'+x.version+' — '+x.title+'\n'+x.changes.map(s=>'• '+s).join('\n')).join('\n\n'):'')+'\n\nAdministração'
}
export function editorialAlias(body){
 // Only identify the known historical update titles; never change unrelated posts.
 const lines=String(body).split(/\r?\n/), first=lines[0].trim();
 if(/^OurPlace v0\.6\.1\s*[—–-]\s*Refinamentos institucionais e melhorias de usabilidade$/i.test(first))lines[0]=first.replace('v0.6.1','v0.7.1');
 else if(/^OurPlace v0\.6\.1\s*[—–-]/i.test(first))lines[0]=first.replace('v0.6.1','v0.7.0');
 else if(/^OurPlace v0\.6(?=\s*[—–-])/i.test(first))lines[0]=first.replace('v0.6','v0.6.0');
 return lines.join('\n')
}
export function historicalVersion(body){const m=editorialAlias(body).split(/\r?\n/)[0].match(/^OurPlace v(0\.6\.0|0\.7\.0|0\.7\.1)\s*[—–-]/i);return m?.[1]||null}
