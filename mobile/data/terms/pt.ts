import type { TermsText } from './model';

/** Os Termos de Utilização. Depois de os alterar, corra `bun scripts/terms.mjs`. */
export const pt: TermsText = {
  title: 'Termos de Utilização',
  intro:
    'Estes termos são o acordo entre quem usa o ZwoSocial e quem o presta. Aplicam-se à aplicação, ao servidor e a tudo o que neles se publica. A Política de Privacidade explica que dados são tratados e faz parte deste acordo.',
  sections: [
    {
      title: 'Quem presta o serviço',
      body: [
        'O ZwoSocial é prestado pela pessoa indicada como responsável na Política de Privacidade. O contacto que lá consta serve também para qualquer assunto sobre estes termos.',
      ],
    },
    {
      title: 'Quem pode usar',
      body: [
        'É necessário ter 13 anos ou a idade mínima de consentimento digital do seu país, se for superior. Quem não tem idade para celebrar um contrato no seu país precisa da autorização de quem o representa legalmente.',
        'Algumas funções, como jogar com pessoas que não conhece, exigem 18 anos e pedem essa confirmação.',
      ],
    },
    {
      title: 'A sua conta',
      body: [
        'A conta é pessoal e está ligada a um número de telefone que lhe pertence.',
        [
          'Indique informações verdadeiras e não se faça passar por outra pessoa ou entidade.',
          'Não partilhe os códigos de verificação, o PIN da conta nem o código de bloqueio. O ZwoSocial nunca os pede por mensagem.',
          'Se suspeitar de um acesso indevido, termine as sessões desconhecidas em Definições.',
        ],
        'O que é feito a partir da sua conta é da sua responsabilidade, salvo se tiver sido usada sem autorização e sem culpa sua.',
      ],
    },
    {
      title: 'O que não é permitido',
      body: [
        'Ao usar o ZwoSocial, compromete-se a não:',
        [
          'ameaçar, assediar, humilhar ou incitar ao ódio ou à violência;',
          'criar, pedir ou partilhar conteúdo sexual que envolva menores, em qualquer forma;',
          'divulgar imagens íntimas ou dados pessoais de outra pessoa sem o seu consentimento;',
          'burlar, enganar, usurpar identidades ou enviar mensagens em massa que ninguém pediu;',
          'promover ou vender bens e serviços ilegais;',
          'violar direitos de autor, marcas ou outros direitos de terceiros;',
          'distribuir programas maliciosos, atacar o serviço, contornar os seus limites ou recolher dados de outras pessoas de forma automática;',
          'usar meios desleais nos jogos ou nos seus rankings.',
        ],
        'Os bots são permitidos através da plataforma própria e das regras que ela publica.',
      ],
    },
    {
      title: 'O seu conteúdo',
      body: [
        'O que escreve, envia e publica continua a ser seu. Deve ter o direito de o partilhar.',
        'Para que o serviço funcione, autoriza o ZwoSocial a guardar, transmitir, adaptar (por exemplo, reduzir uma imagem) e mostrar esse conteúdo às pessoas que escolher. Esta autorização é gratuita, serve apenas para prestar o serviço e termina quando apaga o conteúdo ou a conta, exceto nas cópias que outras pessoas já receberam.',
      ],
    },
    {
      title: 'Conversas cifradas e cópias',
      body: [
        'As conversas privadas e de grupo são cifradas de ponta a ponta: o servidor não consegue ler as mensagens. Por essa razão, também não as consegue recuperar. Se perder o telemóvel e não tiver a cópia de segurança protegida pelo PIN, ou se esquecer o PIN, esse histórico fica perdido.',
        'Os stories, os canais, os comentários, as lives e as chamadas de grupo não têm cifra de ponta a ponta. A Política de Privacidade indica o que é cifrado e o que não é.',
      ],
    },
    {
      title: 'Denúncias e medidas',
      body: [
        'Pode denunciar pessoas, conversas e publicações na aplicação. Ao denunciar uma conversa, as mensagens que escolher são enviadas como cópia a quem faz a moderação.',
        'Perante uma violação destes termos ou da lei, o conteúdo pode ser removido e a conta pode ser limitada, suspensa ou encerrada, conforme a gravidade. Se considerar que uma medida é injusta, pode pedir que seja revista através do contacto da Política de Privacidade.',
      ],
    },
    {
      title: 'Bots, aplicações ligadas e outros serviços',
      body: [
        'Os bots de terceiros, as contas de outros serviços que decidir ligar e os links que abrir são geridos por outras entidades, com os seus próprios termos. O que cada bot ou ligação pode fazer é mostrado antes de dar autorização, que pode retirar a qualquer momento.',
      ],
    },
    {
      title: 'O serviço',
      body: [
        'O ZwoSocial procura estar sempre disponível, mas pode ter falhas, interrupções para manutenção ou funções que mudam ou deixam de existir. Se uma função tiver custo, o preço é apresentado antes de qualquer pagamento.',
        'O ZwoSocial não substitui a rede telefónica e não permite chamadas para números de emergência.',
      ],
    },
    {
      title: 'Código aberto',
      body: [
        'O código do ZwoSocial é publicado sob a licença AGPL-3.0. Estes termos regem o serviço e não limitam os direitos que essa licença concede sobre o código.',
      ],
    },
    {
      title: 'Responsabilidade',
      body: [
        'O serviço é prestado tal como está. Na medida em que a lei o permita, não há responsabilidade por danos indiretos, por conteúdo publicado por outras pessoas nem por falhas de serviços de terceiros.',
        'Nada nestes termos exclui a responsabilidade que a lei não permite excluir, nem os direitos que a lei garante a quem consome.',
      ],
    },
    {
      title: 'Terminar',
      body: [
        'Pode deixar de usar o ZwoSocial quando quiser e eliminar a conta em Definições. A eliminação é imediata e permanente.',
      ],
    },
    {
      title: 'Alterações a estes termos',
      body: [
        'Se estes termos mudarem de forma relevante, a nova versão é apresentada na aplicação e é necessário aceitá-la para continuar. A data no início indica a versão em vigor.',
      ],
    },
    {
      title: 'Lei aplicável',
      body: [
        'Estes termos regem-se pela lei da República de Angola, sem prejuízo das regras de proteção de quem consome que sejam obrigatórias no país onde reside.',
      ],
    },
  ],
};
