# 📜 Política de Privacidade

**ZwoSocial** · Em vigor desde 6 de dezembro de 2026

O ZwoSocial é uma app de mensagens. Esta política explica que dados a app e o servidor tratam, para quê, quem mais os recebe, quanto tempo ficam guardados e como os apagar.

## Responsável

Alexandre Landa é o responsável pelo ZwoSocial e pelos dados aqui descritos.
Contacto: **creadorlanda@gmail.com**

## O que recolhemos e porquê

| Dados | Porquê |
|---|---|
| **Número de telefone** | Criar a conta e entrar com um código de uso único. |
| **Email** (opcional) | Entrar ou recuperar a conta, se o adicionares. |
| **Perfil**: nome, username, foto, bio e os outros campos que preencheres | Mostrar quem és às pessoas com quem falas e, se o permitires, a quem te procurar. |
| **Mensagens e ficheiros que envias** | Entregá-los. As conversas privadas e de grupo são cifradas ponta a ponta no teu telemóvel: o servidor guarda e reencaminha texto cifrado que não consegue ler. |
| **Stories, publicações em canais e comentários** | Mostrá-los ao público que escolheres. Não são cifrados ponta a ponta. |
| **Chamadas** | Ligar áudio e vídeo através do nosso próprio servidor de média. As chamadas a dois são cifradas ponta a ponta; as de grupo ainda não, e o ecrã da chamada indica-o. |
| **Localização** | Só quando a decides partilhar numa conversa, como posição única ou em tempo real durante o tempo que escolheres. Vai dentro da mensagem cifrada. A app não lê a tua localização em nenhum outro momento. |
| **Informação do dispositivo**: plataforma, um identificador gerado para esta instalação e um token de notificações | Manter a sessão iniciada em cada dispositivo e enviar notificações. |
| **Metadados**: quem fala com quem, quando, tamanho e tipo das mensagens, e endereços IP nos registos do servidor | Entregar mensagens, prevenir abusos e corrigir erros. O servidor vê-os mesmo quando não consegue ler o conteúdo. |
| **Resultados dos jogos**: pontos, partidas e vitórias nos jogos de mesa | O ranking de cada jogo. Os teus amigos veem os teus; na app escolhes se toda a gente os vê, ou ninguém. |
| **Jogos, mods, temas e filtros feitos por outras pessoas** | Não guardamos nenhuma lista de quem usa o quê. Cada um tem um número de quantas pessoas lhe disseram que sim; para contares uma vez só, fica lembrado durante 30 dias um código que não diz quem és nem do que é. O que marcas como favorito, escondes ou denuncias fica com a tua conta. |
| **O teu boneco** | Como és nos jogos em 3D, tal como o fizeste, para os teus outros telemóveis o terem. O teu perfil não o mostra a mais ninguém. Um jogo só o vê se o pedir, e quem joga contigo vê-o lá. Escolhes em cada jogo: se não o mostrares, ou com outro nome, o jogo vê um que é só dele. |
| **Progresso nos jogos** | Até 64 KB por jogo, para outro telemóvel continuar daí. Está cifrado no servidor e escrito com códigos em vez do teu nome, mas não é cifrado ponta a ponta: o nosso servidor consegue abri-lo. |
| **Resultados nos quadros de um jogo** | Os teus melhores, com o teu nome. Vê-os quem está na conversa de onde jogaste. Quem já tem uma conversa a dois contigo também, jogues de onde jogares, e escolhes se em vez disso os vê toda a gente, ou ninguém. |
| **Testar para um criador** | Só se aceitares um convite para testar uma coisa. O criador vê o teu nome, a versão que tens, como correu (quantas vezes, quanto tempo, a que velocidade, em que tipo de telemóvel), os erros, e os comentários e imagens que enviares. Dizemos-te isto antes de aceitares, e sair acaba com ele. |
| **O que um mod partilha numa conversa** | Um voto ou uma lista que toda a gente da conversa vê. É cifrado ponta a ponta como as mensagens: o servidor vê quem escreveu e quando, e não o quê, nem de que mod é. |
| **Criar para os outros** | Se te tornares criador: o nome, o handle, a imagem e o texto que escolheres, que são públicos, tudo o que envias, o nome que dás a cada computador por onde entras, e o que escreves à nossa equipa, que fica até um ano depois de respondermos. Que conta está por trás de um criador não se diz a ninguém. |
| **Denúncias** | Quando denuncias uma conversa, as mensagens que escolheres são decifradas no teu telemóvel e enviadas como cópia à equipa de moderação, para as rever. |

Não vendemos os teus dados, não mostramos publicidade e não usamos SDKs de análise ou de publicidade. A app não lê a lista de contactos do telemóvel.

## Quem mais recebe dados

- **Google Firebase Cloud Messaging** entrega as notificações nos dispositivos Android. Uma notificação leva só o necessário para acordar a app; o conteúdo das mensagens continua cifrado.
- **OpenStreetMap** fornece os mapas mostrados com uma localização partilhada. O teu dispositivo pede os mapas diretamente, por isso o OpenStreetMap vê o teu endereço IP e a zona mostrada.
- **KLIPY** fornece a procura de GIF, só se a permitires. O teu dispositivo fala diretamente com ele: recebe as palavras que procuras, a tua língua e o teu endereço IP, e volta a ver o teu endereço IP quando aparece um GIF da procura. Nunca recebe o teu nome, a tua conta nem as tuas mensagens. *Definições → GIF do KLIPY* desliga-o.
- **Bots** que tu ou um admin de grupo adicionem a uma conversa recebem o que as permissões lhes dão, como descrito no ecrã de consentimento quando são adicionados. Os bots são geridos pelos seus programadores, que tratam esses dados segundo os seus próprios termos.
- **Composio** trata das apps ligadas, só se ligares uma (Definições → Apps ligadas). Faz o início de sessão nesse serviço (o GitHub, por exemplo) e guarda o acesso que ele dá; o nosso servidor guarda só um id da ligação, nunca o token. Quando um bot oficial a que deste permissão age por ti, o pedido e a resposta passam pelo Composio até ao serviço. Desligar, ou apagar a conta, revoga esse acesso.
- **Groq** escreve as descrições do bot do GitHub, só quando usas `/issue` ou `/pr` numa conversa com as descrições por IA ligadas. Recebe o texto desse comando, os nomes das etiquetas do repositório e, num pull request, os nomes dos ramos, os títulos dos commits e os nomes dos ficheiros. Nunca recebe o código, outras mensagens, o teu nome nem a tua conta. `/repo ai:off` desliga-as na conversa.
- **Sites com que um jogo ou um mod fala**: alguns precisam da rede, e então a página deles diz cada site e a app pergunta-te antes. Se disseres que sim, esses sites veem o teu endereço IP e o que o jogo ou o mod lhes enviar. São de quem o fez, e não nossos.
- **Os criadores** veem um número do que fizeram: quantas pessoas lhe disseram que sim. Só veem mais de quem aceitou testar, como se diz acima. Um erro numa coisa da galeria só vai para quem a fez quando tocas em *Enviar a quem o fez*, com o tipo de telemóvel e sem o teu nome.
- **As pré-visualizações de links** são obtidas pelo dispositivo de quem envia, não pelo nosso servidor.
- **Alojamento**: o servidor corre num servidor virtual alugado a um fornecedor de alojamento, que guarda os dados por nossa conta.

Só divulgamos dados às autoridades quando a lei o obriga, e só podemos divulgar o que temos, que nas conversas cifradas é texto cifrado e metadados.

## Quanto tempo guardamos

- **Mensagens**: até as apagares, até o temporizador de mensagens temporárias acabar, ou até a conta ser apagada.
- **Ficheiros nas conversas**: apagados do servidor quando todos os destinatários os receberam.
- **Stories**: até expirarem.
- **Cópias de denúncias**: apagadas ao fim de 90 dias.
- **Registos do servidor**: rodados e substituídos, normalmente em poucas semanas.
- **Sessões de login**: removidas 30 dias depois de terminarem ou de terminares sessão.
- **Códigos de verificação e de reposição** (e o email ou número para onde foram enviados): removidos um dia depois de expirarem ou serem usados.
- **Entradas do separador Atividade**: removidas ao fim de 90 dias.
- **Tokens de notificação**: removidos se a app não for aberta nesse telemóvel durante seis meses.
- **Pontos dos jogos** e resultados nos quadros: até apagares a conta, ou até saíres do grupo, no quadro desse grupo.
- **Progresso nos jogos**: até apagares a conta, ou ao fim de dois anos sem jogares.
- **Testes para criadores**: como correu, 90 dias; erros, 180 dias; comentários e imagens, um ano. Como correu contigo desaparece assim que sais do teste.
- **O que um mod partilha numa conversa**: 180 dias, e no máximo as últimas 2000 entradas.
- **O que um criador enviou**: até o retirar ou apagar a conta; os ficheiros das versões antigas são apagados mais cedo. Se desligámos uma coisa por fazer mal, o identificador dela fica na lista que os telemóveis usam para a parar. O que foi denunciado fica também, com o nome da criação, até um ano depois de respondermos.
- **A tua conta**: até a apagares.

## As tuas escolhas e direitos

- **Apagar a conta** na app: *Definições → Eliminar conta*. É imediato e permanente: a conta, as conversas, os canais e as criações que fizeste e as tuas chaves são apagados, e os bots com quem partilhavas conversas recebem um pedido para apagar o que têm sobre ti.
- **Aceder, corrigir ou exportar** os teus dados, ou opor-te à forma como são usados, escrevendo para creadorlanda@gmail.com. Respondemos em 30 dias.
- **As definições de privacidade** da app controlam confirmações de leitura, indicador de escrita, quem te pode encontrar, modo fantasma e notificações.
- Na UE ou no Reino Unido, podes também apresentar queixa à autoridade de proteção de dados.

## Fundamento legal (UE/Reino Unido)

Tratamos os teus dados para prestar o serviço que pediste (contrato), para o manter seguro e prevenir abusos (interesse legítimo), e para cumprir obrigações legais. Funcionalidades opcionais como a partilha de localização dependem da tua decisão de as usar.

## Segurança

As conversas privadas e as chamadas a dois são cifradas ponta a ponta, as ligações ao servidor usam TLS, e o conteúdo das mensagens é também cifrado em repouso no servidor. Nenhum sistema é perfeitamente seguro; os detalhes técnicos e os limites conhecidos estão em [encryption.md](encryption.md).

## Crianças

O ZwoSocial não se destina a menores de 13 anos, ou abaixo da idade mínima de consentimento digital no teu país.

## Alterações

Se esta política mudar, a nova versão é publicada aqui com uma nova data, e as mudanças importantes são anunciadas na app.
