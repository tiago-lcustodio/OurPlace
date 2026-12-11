// Editorial text only: deterministic, no tracking or persistent personal information.
export const milestonePhrases={
  "members": {
    "2": "O fundador ganha companhia.",
    "5": "Já dá para reunir a turma.",
    "7": "Sete pessoas, um cantinho em comum.",
    "10": "A primeira dezena de histórias.",
    "25": "A vizinhança começa a crescer.",
    "50": "Já somos uma pequena vila.",
    "100": "Cem pessoas, muitas histórias para contar.",
    "250": "Cada vez mais janelas acesas.",
    "500": "Uma cidade de pequenos encontros.",
    "1000": "Mil pessoas, um lugar para chamar de nosso."
  },
  "friendships": {
    "1": "A primeira ponte entre dois perfis.",
    "10": "Dez laços que nasceram por aqui.",
    "50": "A rede ganha fios de amizade.",
    "100": "Cem encontros que viraram conexão.",
    "250": "As pontes vão se multiplicando.",
    "500": "Quinhentos laços entre histórias diferentes.",
    "1000": "Mil amizades costuram nossa história."
  },
  "communities": {
    "1": "A primeira roda de conversa se abre.",
    "5": "Cinco cantinhos para ideias diferentes.",
    "10": "Dez portas abertas à conversa.",
    "25": "Nossa pequena cidade ganha novos bairros.",
    "50": "Cinquenta lugares para encontrar a sua turma.",
    "100": "Cem espaços para compartilhar interesses.",
    "250": "Um mapa cheio de cantinhos.",
    "500": "Quinhentas formas de estar junto."
  },
  "community": {
    "5": "Já temos uma roda de conversa.",
    "10": "A turma ganhou novos rostos.",
    "20": "Mais vozes, mais histórias.",
    "50": "Cinquenta pessoas em torno de um interesse.",
    "100": "Uma centena de vizinhos neste cantinho.",
    "200": "A conversa atravessa novas portas.",
    "500": "Quinhentas histórias sob o mesmo teto.",
    "1000": "Mil pessoas compartilham este espaço."
  },
  "vitrolas": {
    "1": "A primeira agulha toca o disco.",
    "5": "Cinco vitrolas dão ritmo à vizinhança.",
    "10": "Dez cantinhos com trilha sonora própria.",
    "20": "A cidade começa a ganhar sua própria sonoridade.",
    "50": "Cinquenta vitrolas, incontáveis descobertas.",
    "100": "Cem trilhas sonoras para uma mesma cidade."
  },
  "events": {
    "1": "O primeiro encontro entra no calendário.",
    "5": "Cinco ocasiões para estar junto.",
    "10": "Dez datas para guardar na memória.",
    "25": "O calendário ganha histórias.",
    "50": "Cinquenta convites para compartilhar momentos."
  }
};
const eventPhrases={
  "ingress": "Uma nova história começa neste cantinho.",
  "friend": "Mais uma ponte entre duas histórias.",
  "created": "Uma ideia ganhou endereço próprio.",
  "joined": "Você encontrou mais um cantinho para chamar de seu.",
  "vitrola": "A sua história ganhou trilha sonora.",
  "foundation": "Toda comunidade começa com uma ideia.",
  "personalAnniversary": "Um ano de histórias que são só suas.",
  "communityAnniversary": "Um ano de conversas sob o mesmo teto.",
  "anniversary": "Mais um capítulo da nossa pequena cidade.",
  "manual": "Uma página a mais na memória coletiva.",
  "release": "Mais um capítulo da plataforma."
};
export function historyPhrase(kind,threshold,title=''){
 if(kind==='manual'&&/^(o nascimento|fundação) do ourplace$/i.test(String(title).trim()))return 'Tudo começou com um pequeno cantinho na internet.';
 return (Object.hasOwn(milestonePhrases,kind)&&Object.hasOwn(milestonePhrases[kind],threshold)?milestonePhrases[kind][threshold]:null)||(Object.hasOwn(eventPhrases,kind)?eventPhrases[kind]:null)||'Mais uma lembrança para guardar.';
}
