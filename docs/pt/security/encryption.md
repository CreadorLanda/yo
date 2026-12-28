# 🔐 Encriptação

> Mensagens focadas em segurança significa **o servidor não consegue ler mensagens, mesmo se comprometido.** Três camadas — em trânsito, ponta-a-ponta, em repouso — funcionam juntas para que isto se sustente na prática, não só nos slides.

---

## Em trânsito

- Apenas TLS 1.3. TLS 1.2 desativado.
- Pinning de certificado nos clientes móveis (rotação via canal de atualização assinado).
- HSTS + Strict-Transport-Security com preload nas origens web.
- Tráfego interno entre API e workers da ponte usa mTLS.

---

## Ponta-a-ponta (X25519 / TweetNaCl próprio)

> **Isto não é o Signal Protocol.** Uma versão anterior deste documento dizia
> que era, e que o projeto usava `libsignal`. Nunca foi verdade — essa
> biblioteca não aparece em manifesto nenhum, nem no cliente nem no servidor. O
> que se segue descreve o que o código faz.

A cifra acontece no dispositivo com [TweetNaCl](https://tweetnacl.js.org/)
(`mobile/data/crypto/`). O servidor guarda o texto cifrado resultante e não
tem as chaves E2EE do cliente. Existe uma camada separada e opcional no
servidor, com `MESSAGE_KEY`, descrita em [Em repouso](#em-repouso); não é uma
chave E2EE.

### Chaves

| Tipo               | Duração                  | Para quê                                     |
|--------------------|--------------------------|----------------------------------------------|
| Identity key       | Longa, por dispositivo   | X25519 para o DH, mais uma chave Ed25519 que assina a SPK. Publicada como `identity_key` = X25519 \|\| Ed25519. Esta chave Ed25519 não é a da galeria (#753). |
| Signed pre-key     | Enviada por dispositivo  | Permite abrir sessão contigo offline. O iniciador recusa o handshake se a assinatura Ed25519 não verificar. |
| One-time pre-keys  | Em lote, uso único       | Consumidas ao abrir sessão                   |
| Chave de grupo     | Por grupo e época        | Distribuição em leque após troca emparelhada |

### Envelopes

Dois formatos, ambos `prefixo.cabeçalho.corpo` em base64url:

- `soc1.` — direto. Cabeçalho com `v`, `ik` (identidade do remetente), `n`
  (contador), mais campos de aperto de mão nas primeiras mensagens. Desde a
  #676 os clientes enviam `v: 2`: a chave da mensagem deriva da raiz, da chave
  de identidade de quem envia e de `n`, por isso cada sentido da conversa tem
  as suas chaves, e o corpo começa com um nonce aleatório de 24 bytes. A `v: 1`
  usava uma só chave e um nonce de contador nos dois sentidos, e as mensagens
  das duas pessoas com o mesmo contador partilhavam chave e nonce; continua a
  ser lida para o histórico antigo, mas nunca é enviada.
- `soc1g.` — grupo. Cabeçalho com `v`, `s` (UUID do remetente), `e` (época), `n`.

O servidor valida **apenas a forma** — nunca abre o corpo, nunca deriva chave,
nunca verifica MAC.

### Outro telemóvel, outras chaves

Quem instala a app de novo, ou inicia sessão num telemóvel novo, tem outras
chaves, a não ser que restaure uma cópia. O que for cifrado para as antigas não
abre para ninguém (#812).

- **O servidor repara.** Quando um telemóvel publica uma identidade que não tinha,
  os grupos da pessoa passam a uma época nova, e todos voltam a criar e a
  distribuir uma chave. As pessoas das suas conversas recebem `keys.changed`. Uma
  conta pode mudar a época dos seus grupos oito vezes por hora, e um bot em modo de
  privacidade não muda nenhuma.
- **Quem envia pergunta.** Antes de cifrar para alguém, a app confirma que essa
  pessoa ainda publica a identidade da sessão, no máximo uma vez a cada cinco
  minutos, e de novo depois de `keys.changed`. Se não publica, cria uma sessão
  nova, guarda as raízes antigas para ler o histórico, e a conversa avisa que as
  chaves mudaram.
- **Uma segunda chave fica ao lado da primeira.** Um membro pode ter duas chaves
  na mesma época. Cada uma só é aceite se abrir com a sessão a dois com esse
  membro.

As mensagens enviadas antes da mudança continuam fechadas no telemóvel novo, se não
houver cópia.

### Cópia das chaves com PIN

As chaves nunca saem de um telemóvel exceto de uma forma: uma cópia que a
pessoa faz em Definições › Privacidade › Cópia das chaves, para que um
telemóvel novo abra as mensagens antigas.

- **Duas metades a partir do PIN.** O telemóvel estica um PIN de 6 dígitos com
  scrypt (`scrypt:14:8:1`, um salt novo de 16 bytes) em 64 bytes. Os primeiros
  32 (`auth_key`) vão ao servidor para provar o PIN; os últimos 32 (`pin_key`)
  nunca saem do telemóvel.
- **Uma parte que só o servidor calcula.** O servidor responde a um `auth_key`
  certo com `server_key = HMAC-SHA256(KEY_BACKUP_SECRET, utilizador, nonce)`.
  `KEY_BACKUP_SECRET` está no ambiente do servidor, não na base de dados, por
  isso uma cópia da base de dados não tem a parte nem forma de testar um PIN.
- **O selo.** `HKDF-SHA256(pin_key ‖ server_key)` é a chave de uma secretbox
  sobre a identidade, a pre-key assinada, as one-time keys, todas as sessões
  diretas, todas as chaves de grupo e a chave de cada conversa importada. O
  servidor guarda só os bytes selados.
- **Tentativas contadas.** Três PINs errados não custam nada; a partir daí cada
  um espera mais (1 h, 6 h, 24 h, 3 d e depois 7 d). O décimo PIN errado
  seguido apaga a cópia. A espera é verificada antes do PIN, e a contagem é
  guardada na mesma transação que a verificação.
- **Repor** volta a fazer da identidade da cópia a deste telemóvel (os outros
  mantêm o número de segurança que conhecem) e guarda a identidade que o
  telemóvel novo criou ao entrar como *retirada*, usada só quando um handshake
  não abre de outra forma. As sessões repostas juntam-se às atuais como raízes
  antigas. As chaves de envio de grupo próprias saltam o contador um milhão à
  frente, para nenhum nonce ser usado duas vezes.
- **Contra o que não protege:** quem tiver a base de dados e o
  `KEY_BACKUP_SECRET` pode testar o milhão de PINs fora do servidor. Perder ou
  mudar o `KEY_BACKUP_SECRET` torna todas as cópias impossíveis de abrir.

### Conversas importadas do WhatsApp

É possível trazer uma conversa exportada do WhatsApp (#771). A exportação é lida
no telemóvel; o servidor recebe uma cópia selada, para que perder o telemóvel não
seja perder a conversa.

- **Uma chave por importação**, 32 bytes aleatórios, criada no telemóvel. Fica lá
  e só viaja dentro da [cópia das chaves com PIN](#cópia-das-chaves-com-pin). Sem
  essa cópia, a importação só abre neste telemóvel, e o ecrã de importação
  indica-o.
- **O texto** é repartido, comprimido e selado com XSalsa20-Poly1305. Cada parte
  leva o id da importação e o seu lugar: se o servidor trocar ou reordenar as
  partes, a cópia não abre. Quem está na conversa, o nome e as datas ficam num
  cabeçalho selado.
- **As fotografias, os áudios e os documentos** são cifrados um a um, como
  qualquer ficheiro de uma conversa, com uma chave própria que só está escrita nas
  partes seladas.
- **O que o servidor continua a ver:** que uma conta tem uma importação e quando
  foi feita, quantas partes e ficheiros tem, os tamanhos, e que ficheiros são seus.
- **Só quem importa a vê.** Mais ninguém na conversa recebe as mensagens
  importadas.
- **Uma resposta leva o que cita.** As outras pessoas não têm a mensagem, por isso
  as palavras (até 300 caracteres) ou o que ela era, e a conta que a escreveu,
  seguem dentro da resposta cifrada. Os nomes que quem importou usa no WhatsApp, e
  a fotografia ou o ficheiro, não seguem.

Antes de as mensagens importadas aparecerem numa conversa a dois, é perguntado à
outra pessoa se a conversa é dela. Num grupo, é pedida a autorização de um admin;
um admin que importa não pede a ninguém. O pedido é uma mensagem normal, cifrada
ponta a ponta (`import_request`), com até oito linhas da conversa, que num grupo
todos os membros podem ler; os nomes que quem importa usa no WhatsApp não vão nele. A resposta, sim ou não, fica
no servidor em claro, como um voto de sondagem sem o texto. A regra é cumprida
pela app de quem importa, e não pelo servidor, que não consegue ler uma importação
nem, por isso, saber para que serve: uma app modificada poderia mostrar ao seu
dono uma importação que ninguém confirmou. Mostrá-la-ia apenas ao seu dono.

### O que esta construção não te dá

Dito com todas as letras, porque a versão anterior desta página prometia as três:

- **Não há Double Ratchet.** Há um contador monotónico a que o código chama
  "simple ratchet". Ordena mensagens e deteta repetições. Não troca chave a
  cada mensagem.
- **Não há sigilo futuro** digno do nome. Comprometer a chave de longa duração
  de um dispositivo expõe as mensagens passadas que esse dispositivo ainda
  consegue decifrar.
- **Não há segurança pós-compromisso.** Não existe mecanismo que cure uma
  sessão depois de uma fuga de chave.

### Sem auditoria

Não houve revisão independente. A construção foi escrita para este projeto. Se
precisas das propriedades que o Signal dá, usa o Signal — isto é um messenger
honesto, não um equivalente.

Melhorar isto é [trabalho em aberto](https://github.com/CreadorLanda/yo/issues),
não um estado assente.

## Em repouso

### No servidor

- **Ficheiros de dados Postgres:** a encriptação de disco no host ou no fornecedor não foi verificada. Não assumas que está activa.
- **Tokens push:** `push_devices.token` é guardado em texto simples. A coluna antiga `devices.push_token_enc` não é usada pelo código de notificações.
- **Tokens de sessão:** os tokens de acesso e de atualização são guardados como hashes SHA-256 em `sessions.token_hash` e `sessions.refresh_hash`; os tokens bearer originais não ficam guardados nessas colunas.
- **Conteúdo das mensagens:** quando existe um `MESSAGE_KEY` válido de 32 bytes, o servidor acrescenta encriptação AES-256-GCM ao conteúdo. A chave é lida do ambiente do servidor; não está guardada em KMS ou Vault. Sem uma chave válida, o repositório guarda o conteúdo como o recebe. Esta camada no servidor é separada da encriptação ponta-a-ponta no cliente e não protege os dados contra o comprometimento do servidor.
- **Ficheiros de média:** o servidor não cifra uploads com chaves individuais por ficheiro. Ficheiros cifrados no cliente antes do upload continuam a ser texto cifrado; os restantes são guardados como recebidos.
- **Backups:** este repositório não configura backups automáticos nem um processo de cifragem de backups. Não assumas que existem backups cifrados.

### No dispositivo

- A SQLite é embrulhada por **SQLCipher** (AES-256-CBC, por página).
- A chave DB é gerada uma vez no primeiro arranque (256 bits), depois embrulhada pela keychain do SO:
  - iOS: Keychain com `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`.
  - Android: Keystore (StrongBox onde disponível), wrap AES-GCM.
  - macOS / Windows / Linux: Keychain / DPAPI / libsecret.
- O arranque da app desbloqueia o item da keychain (com porta biométrica opcional) e abre a DB.
- Schema detalhado e ciclo de vida em [local-storage.md](../tech/local-storage.md).

---

## Autenticação & sessões

- Baseada em número de telefone, com códigos one-time entregues por SMS.
- Códigos de 6 dígitos, rate-limited por telefone e por IP, expiram em 5 minutos, uso único.
- Sucesso: JWT access token (curto, e.g. 15 min) + refresh token opaco (rotacionado a cada uso, family-tracked para detetar roubo).
- Tokens de sessão guardados como hash no servidor (`SHA-256`); só o portador tem o original.
- Logout invalida toda a família de refresh.

---

## Pontes

Não há nenhuma, e não vai haver. Uma ponte tem de decifrar para traduzir, o que
põe um servidor em posição de ler mensagens — a única coisa que este documento
diz que nunca acontece.

A ponte do WhatsApp rejeitada e o raciocínio completo estão em
[decisions/0001](../../decisions/0001-no-whatsapp-bridge.md).

---

## Bots

Um bot é um participante com chaves de dispositivo próprias, não uma função do
servidor. Decifra na sua própria máquina; o servidor nunca o faz. No **modo
privado** — o predefinido — um bot só recebe comandos `/`, menções a ele,
respostas a ele e interações com os seus botões e formulários, enviados como
um envelope à parte só para ele; não consegue abrir as mensagens normais do
grupo. Ler o grupo inteiro é uma permissão à parte que um admin concede de
forma explícita, anunciada a todos os membros e visível enquanto durar, com
efeito a partir da época seguinte.

Quem corre um bot pode ler o que esse bot recebe. O raciocínio completo e o
modelo de ameaças estão em [decisions/0002](../../decisions/0002-bots-and-e2ee.md).

---

## Rotação de chaves

| Material                   | Rotação                            |
|----------------------------|------------------------------------|
| Identity key (dispositivo) | Vida do dispositivo                |
| Signed pre-key             | A cada 7 dias                      |
| One-time pre-keys          | Consumidas continuamente; cliente repõe quando baixo |
| Session keys               | Não rodam por mensagem — ver acima |
| Refresh tokens             | A cada uso                         |
| `MESSAGE_KEY` (camada de mensagens no servidor) | Não há rotação automática documentada; a rotação precisa de um plano de migração |
| Certificados TLS           | 90 dias (ACME automatizado)        |

---

## O que *não* está protegido

Dizemos em voz alta para ninguém ser apanhado de surpresa:

- **Metadados.** O servidor vê quem fala com quem e quando. Mitigações estilo sealed-sender estão no seguimento.
- **Quando é um evento de grupo.** O início, o fim, o fuso horário, a repetição, o lembrete e a resposta de cada pessoa vão às claras, para o servidor poder lembrar (#336). De que se trata o evento vai cifrado.
- **Chamadas de grupo com uma app antiga.** Uma chamada de grupo é cifrada de ponta a ponta: um telemóvel faz a chave e cada um dos outros recebe-a selada com a sessão de mensagens entre os dois (`data/call-group-key`). Quando alguém não a pode ter, porque a sua app é anterior a isto ou porque um iPhone bloqueado não consegue ler as sessões, todos seguem sem ela, o SFU pode aceder ao áudio e vídeo, e o ecrã da chamada avisa. A chave dura o tempo da chamada: quem sai conseguiria abrir uma gravação do que veio depois, embora já não receba nada.
- **Um dispositivo comprometido enquanto desbloqueado.** Quem tem o telefone desbloqueado pode ler tudo; SQLCipher não defende disso.
- **Dados em repouso no servidor.** Tokens push estão em texto simples. O `MESSAGE_KEY` do servidor é um segredo de ambiente, não uma chave gerida por KMS/Vault, e o servidor consegue ler dados protegidos apenas por ela. A encriptação de disco do host e os backups cifrados não foram verificados.
- **Média fora de uploads de chat cifrados.** O servidor guarda os bytes recebidos; só ficheiros cifrados no cliente antes do upload ficam ilegíveis para o servidor.

Não deduzas uma protecção que não esteja descrita aqui. Se o estado de um fluxo de dados não for claro, considera-o desprotegido até a implementação ser verificada.
