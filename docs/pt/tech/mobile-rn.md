# 📱 Mobile React Native

## Stack
- Expo SDK 52
- TypeScript
- React Navigation 6
- Zustand/Jotai: Estado
- Tamagui: UI
- Reanimated 3: Animações

---

## O que os criadores fazem

`data/creations/` guarda o que está instalado, o que cada coisa pode e se corre ou não ([creators.md](../../tech/creators.md)). Nada de um criador se abre sem passar por `examine` ou `install` (`install.ts`), e nada se pergunta à pessoa sem ser por `grants.ts`, que responde a "isto pode fazer aquilo, aqui, agora".

- Uma versão para as pessoas precisa de `EXPO_PUBLIC_CREATION_KEYS`: as chaves públicas do servidor, em base64, separadas por vírgulas. Sem ela só correm os nossos jogos. Uma versão de desenvolvimento sem ela pergunta ao servidor com que fala.
- `modules/qr-scanner` lê um código com a câmara, no telemóvel e sem nenhum serviço: o leitor da Apple no iPhone, e CameraX com ZXing core (Apache-2.0) no Android. No browser, e sempre como saída, escreve-se o código.
- O que se abre a partir de um computador, ou pela equipa para rever, fica por cima do que está instalado só em memória (`Installed.over`), guarda à parte o que escreve e vai-se com a página.

## Filtros

O que é um filtro, e o que o desenha, está em [creators.md](../../tech/creators.md), secção 9. Na app:

- `data/lens/wardrobe.ts` conhece todos os filtros deste telemóvel: os que se fizeram nele, os nossos (`data/lens/house.ts`) e os da galeria. `ready(id)` deixa um pronto a desenhar.
- O que alguém escolheu é um `Wear` (`data/lens/look.ts`): o filtro, onde estão os controlos, e uma semente. Vai com a foto ou com o vídeo, e escreve-se no ficheiro uma só vez, ao enviar (`data/lens/bake.ts`). O que a câmara filmou já o tem. Quando não se consegue escrever, não se envia nada: uma foto sem o filtro com que foi vista seria outra foto.
- `components/lens/lens-strip.tsx` é a fila de filtros em todo o lado, `LensPhoto`, `LensStill` e `LensVideo` mostram o que fazem, e `LensCamera` é a única câmara da app.
- Numa chamada ou num direto o filtro está em `data/lens/on-air.ts`, e `TrackLens` põe-no na câmara ao lado da sala, porque ambos continuam quando se sai da página.
- Da primeira vez em cada versão da app, o módulo desenha uma imagem pequena, num ecrã e num vídeo, e olha para ela antes de lhe ser entregue a câmara. Onde isso falha, a câmara é a simples, e os filtros são só para fotos. Onde funciona mas a placa é lenta, está lá a câmara simples até se querer um filtro (`data/lens/who-draws.ts`). Sem filtro nenhum, a nossa não desenha nada a caminho do ecrã.
- O que se está a filmar tem um só dono, `Film.kt` e `ZwoLensFilm.mm`, que o acaba uma vez, peça quem pedir. Também o acaba sozinho, quando a câmara se fecha, a app sai do ecrã, o telemóvel está quase cheio ou o ficheiro não se consegue escrever. A câmara é avisada sempre, com o ficheiro se o houver, e nunca com silêncio.
- `data/lens/ledger.ts` é o livro de quem fechou a app. Tudo o que entrega à placa um filtro de outra pessoa escreve-o lá primeiro. Código novo que o faça passa também por `tryOn`.
- `app/filter/[id].tsx` faz um com o dedo. `data/lens/develop.ts` tem as contas duas vezes, para a placa e para a tabela que se guarda, e um teste garante que dizem o mesmo.
- No browser há filtros na câmara, nas fotos e nos diretos, e não nos vídeos.

## Chamadas

Uma chamada sobrevive ao seu ecrã. `data/active-call.ts` é a chamada, `components/call/call-runner.tsx` corre-a a partir do layout raiz (sala, sessão de áudio, keep-alive e as regras de ninguém atender e de todos saírem), e o ecrã da chamada e a barra verde são duas vistas dela. O ecrã chega à sala através do `RoomContext.Provider`.

- Voltar ou sair da app mantém a chamada. A barra volta a ela e pode terminá-la.
- No iPhone, sair da app a meio de uma chamada de vídeo deixa quem se está a ver numa janela pequena por cima das outras (`iosPIP` do `VideoTrack`, `data/call-window.ts`): uma das outras pessoas, e entre várias a que fala. Ao jogo de uma página diz-se que ponha o seu som por baixo do da chamada (`components/web-games/frame.tsx`).
- O Android mantém-na viva com o serviço em primeiro plano de `modules/call-keepalive`, que precisa da permissão do microfone, por isso esta é pedida antes de a chamada começar. O React Native para os temporizadores quando a app não está à frente, e o LiveKit responde ao servidor com eles: uma tarefa em segundo plano (`ZwoCall`), que dura o tempo da chamada, mantém-nos. O serviço segura também o processador e o Wi-Fi acordados.
- Também no Android, sair da app numa chamada de vídeo deixa uma janela pequena (`setCallWindow`, `plugins/with-call-window.js`). Aí é a app inteira que encolhe, e `components/call/call-window.tsx` tapa-a com a imagem.
- No iPhone, `modules/call-keepalive` diz que há uma chamada (`zwo.call.on`), e o `expo-video` e o `expo-audio` corrigidos não mexem na sessão de áudio enquanto dura.
- A câmara desliga-se ao sair do ecrã da chamada ou da app, e volta ao regressar. Uma câmara desligada pela pessoa fica desligada.
- Numa chamada de vídeo feita por mim, a câmara arranca sozinha enquanto toca (`data/ringing-preview.ts`), uma só vez, para me preparar; o ecrã mostra-a grande até a outra pessoa entrar e depois como imagem pequena. Se falhar, explica-se e a chamada segue só com áudio. Sair da sala pára a pista.
- O WebRTC só é carregado quando há uma chamada. A web mantém o seu próprio ecrã de chamada.
- Uma chamada com três ou mais pessoas, e qualquer chamada de grupo, usa `components/call/group-stage.tsx`: um cartão por pessoa, um anel em quem está a falar e toque para focar. A divisão do palco está em `data/call-grid.ts`. As chamadas a dois mantêm o seu layout.
- Uma chamada de vídeo pode partilhar o ecrã, apenas a partir de Android (o iPhone precisa de uma extensão de transmissão). Enquanto outra pessoa partilha, `components/call/shared-screen.tsx` mostra só esse ecrã, numa chamada a dois ou de grupo, sem câmaras (`data/screen-share.ts`). Quem partilha mantém a vista habitual, com a forma de parar, e não fica com a janela pequena ao sair da app, que as outras pessoas veriam por cima do ecrã.

### Encriptação das chamadas

Uma chamada a dois é cifrada com uma chave que os dois telemóveis derivam da sessão da conversa (`data/crypto/call-key`) e que o servidor nunca tem. O `components/call/call-room` cria com ela a `Room` do LiveKit. Tem de ser criada aí: o `LiveKitRoom` não tem propriedade para a encriptação e ignora-a sem dizer nada, por isso uma chave que lhe seja dada não protege nada.

Cifrar só funciona quando os dois lados têm a mesma chave, e um pode não ter: falta-lhe a sessão, reinstalou a app ou tem uma versão antiga. O `data/call-encryption` vigia isso. Cada lado envia uma prova da sua chave numa mensagem de dados (tópico `zwo.call-key`, um resumo que nada revela da chave) e vê se as faixas do outro lado vêm cifradas. Se algo não coincidir, os dois deixam de cifrar e os dois ecrãs mostram "A chamada não está cifrada ponta-a-ponta". O browser segue as mesmas regras. Chamadas de grupo e lives não têm chave e não são cifradas.

Para ver o que é mesmo enviado, pergunta-se ao LiveKit (`RoomService/ListParticipants`): cada faixa diz `encryption: GCM` ou nada.

Uma chamada e uma live usam o mesmo microfone. Enquanto o telemóvel está numa chamada (`useInCall` em `data/incoming-call`), a live deixa de enviar o microfone, a câmara e o ecrã (`data/live-call`), e ficam desligados quando a chamada acaba: é a pessoa que os volta a ligar.

### Lives

Uma live também sobrevive ao seu ecrã. `data/active-live.ts` é a live, `components/live/live-runner.tsx` corre-a a partir do layout raiz (entrada, sala, sinais de vida, o que uma chamada ou uma gravação silencia, um token novo depois de perder a rede), e `components/live/live-stage.tsx` e `components/live/mini-live.tsx` são duas vistas dela.

- Voltar, o gesto e a seta encolhem-na para uma janela pequena que se arrasta, por cima de qualquer ecrã. Tocar nela volta à live. O X sai, ou pergunta antes quando isso a terminaria para toda a gente.
- Uma live de cada vez. Abrir outra sai da que se está a ver; quem está a apresentar tem de terminar a sua primeiro.
- `data/capture-hold.ts`: um ecrã que grava ou filma avisa com `useHoldCapture('microphone' | 'camera', active)`. A live larga-o e retoma-o depois. Usar em qualquer ecrã novo que grave.
- `data/audio-mode.ts`: o modo de áudio muda-se com `setAppAudioMode`, nunca diretamente com o `expo-audio`. Durante uma chamada ou uma live só passa um pedido para gravar; qualquer outro cortaria o microfone num iPhone.
- As cores vêm de `data/live-look.ts`, por isso a live segue o tema. Ver o [design system](../../tech/design-system.md).

O browser mantém o seu próprio ecrã de live, sem a janela pequena.

### Uma chamada que toca com a app fechada (Android)

Uma chamada a tocar não pode esperar pelo JavaScript, que demora segundos a arrancar com a app fechada. Por isso o Android trata dela de forma nativa, em `modules/incoming-call`:

- O servidor envia o push da chamada **só com dados** (sem bloco `notification`), com prioridade alta, validade (TTL) de 45 s e uma chave de colapso por conversa. Com bloco de notificação o Android desenha-a ele próprio e a app nunca a vê; sem TTL uma chamada podia chegar horas depois e levar a pessoa para uma sala vazia. Quem está online recebe-o também, só nos dispositivos Android (job `NativeOnly`), porque a app pode estar em segundo plano com o socket ainda aberto; o telemóvel ignora-o se a app estiver no ecrã, onde o websocket já toca.
- O `CallMessagingService` fica à frente do `ExpoFirebaseMessagingService` do expo-notifications (prioridade 1 contra -1). Um push `call.incoming` passa a uma notificação `CallStyle` no seu canal `yo.call.incoming`: toque a repetir até atender ou passarem os 45 s, ecrã completo por cima do bloqueio (`IncomingCallActivity`, views simples, sem React), Atender e Recusar. Todos os outros pushes vão para o serviço do Expo como antes. O texto da notificação vem dos recursos do próprio módulo (PT/EN, na língua do telemóvel), porque o código nativo não tem acesso às traduções da app.
- Quando quem liga desiste, um push silencioso `call.ended` chega a `yo.notifications.message` (`data/background-tasks`), que para o toque.
- Atender abre `zwosocial://call/<chat>?mode=…&incoming=1`; o ecrã da chamada pára então o toque (`cancelRing`). Recusar arranca o `DeclineCallService`, que corre a tarefa JS sem ecrã `ZwoDeclineCall`: a sessão está no armazenamento seguro, que só o JS lê.
- A partir do Android 14 a pessoa pode desligar a permissão de ecrã completo; `canUseFullScreenCallScreen()` diz se está desligada, e a chamada passa a ser uma notificação flutuante com os mesmos botões. A Google Play concede-a por omissão a apps cujo propósito principal são chamadas e pede uma declaração na Play Console.
- Uma build de debug pode tocar a partir do `adb` sem push: `adb shell am broadcast -n app.yo.messenger/expo.modules.incomingcall.DebugRingReceiver --es chat_id c1 --es caller_name Ana --es mode voice`.

O `expo-notifications` está em `expo.autolinking.android.buildFromSource` no `package.json`: desde o SDK 54 vem como AAR pré-compilado, que não é um projeto Gradle, e o módulo precisa de `project(':expo-notifications')` para estender o serviço dele.

### Uma chamada que toca com a app fechada (iPhone)

O iPhone toca por CallKit com um push VoIP (#402), em `modules/voip-calls`. O pedido do token e a configuração do servidor estão em [api.md](./api.md).

- **Atender, recusar, desligar.** Atender chega ao JavaScript, que entra logo na chamada (`data/voip-calls`) e abre `/call/<chat>?mode=…&incoming=1` quando a app está na lista de conversas. Recusar avisa o servidor (`declineCall`). Desligar no ecrã do sistema uma chamada atendida sai dela (`hangup`). O que acontece antes de o JavaScript escutar espera no módulo nativo (`takePendingEvents`). Um toque que ninguém termina para sozinho aos 60 s, mais do que os 45 s de quem liga, para o push de "chamada terminada" ainda o encontrar.
- **Áudio.** É o sistema que liga e desliga o áudio de uma chamada CallKit (`didActivate`, `didDeactivate`), e o WebRTC é avisado das duas coisas pelo `RTCAudioSession` (`audio_on`, `audio_off`).
- **Telefone bloqueado.** Quase todo o keychain da app só se lê com o telefone desbloqueado. O que uma chamada precisa lê-se depois do primeiro desbloqueio: a sessão (`SESSION_STORAGE`; as antigas são mudadas no primeiro arranque) e as chaves de média das 50 conversas a dois mais recentes (`data/crypto/call-key-store`), que abrem as chamadas dessa conversa e não as mensagens. Com o telefone bloqueado só saem os pedidos da própria chamada (`whileLocked`). Quando uma chamada arranca a app num telefone bloqueado, o `RootLayout` monta só a chamada, e a app depois do desbloqueio: antes disso leria "sem sessão" e "sem bloqueio da app".
- **Fim.** Quando a chamada acaba ou não consegue ligar, o CallKit é avisado (`endCall`), com ou sem o ecrã dela aberto.

Verificado num iPhone com a build 23 (23 de dezembro de 2026), também com o telefone bloqueado: tocar, atender, voz e desligar. Falta verificar recusar. Para repetir num iPhone: abrir a app uma vez com a lista de conversas carregada, fechá-la, bloquear o telefone e ligar de outra conta; atender no ecrã bloqueado (som nos dois sentidos), desligar aí (quem ligou vê terminar), recusar (o registo diz recusada), deixar tocar até ao fim (para e não volta a tocar), desligar do lado de quem liga antes de atender (o toque para), e depois desbloquear e abrir a app (sessão iniciada e bloqueio da app ligado).

### Uma notificação tocada com a app fechada

O toque que arranca a app acontece antes de o JavaScript escutar e não é enviado outra vez, por isso o `listenForNotificationReplies` pergunta por ele (`getLastNotificationResponse`). O que ele abre espera pela lista de conversas (`data/app-entered`), porque chegar lá fecha qualquer ecrã aberto antes. Uma mensagem abre a sua conversa. Num iPhone, Responder e Marcar como lida com a app fechada não são garantidos: o iOS pode parar a app antes de serem tratados, e então são tratados na próxima abertura, ou nunca se o iOS a fechou.

### O ficheiro de entrada e as tarefas sem ecrã

O `main` do `package.json` é `index.js`, que importa `data/background-tasks` antes de `expo-router/entry`. O `TaskManager.defineTask` e o `AppRegistry.registerHeadlessTask` só funcionam no âmbito global do bundle: quando o Android arranca a app por causa de um push não há componente nenhum para correr um efeito. A tarefa de mensagens estava definida no efeito do layout raiz, por isso uma mensagem que chegasse com a app fechada não encontrava handler e não mostrava nada.

### Recarregar o dev client com LiveKit

O `@livekit/react-native` guarda o seu estado de áudio nativo num singleton que `LiveKitReactNative.setup(this)` cria, e a documentação dele pede essa chamada em `Application.onCreate`. O `plugins/with-livekit-setup.js` acrescenta-a quando o `android/` é gerado, por isso faz parte de cada prebuild.

Sem ela uma chamada funcionava, mas o primeiro Fast Refresh ou Reload no dev client desfazia o contexto React, o `invalidate` do módulo reconstruía o módulo de áudio e a app morria com `IllegalStateException: audioRecordSamplesDispatcher is not initialized` (#299). Não era só um incómodo de desenvolvimento: qualquer desmontagem do contexto React o provocava.

A correção está no código nativo, por isso precisa de nova build: `bunx expo prebuild --clean` e um dev client novo (ou `eas build`). Um dev client antigo continua a crashar ao recarregar até ser reconstruído; tocar em Reload recupera-o.

Atenção: `setup` passa o áudio das chamadas para o módulo de áudio do LiveKit, o que afeta todas as chamadas. Verificar numa chamada real (nos dois sentidos, altifalante e auricular, segundo plano) antes de publicar.

O que `setup` também faz, a verificar num dev build antes de publicar: troca as fábricas de codificador e descodificador de vídeo (simulcast), liga `enableMediaProjectionService` e cria o módulo de áudio em cada arranque do processo, incluindo os despertares por FCM sem chamada.

## Receber de outras apps

*Enviar para… › ZwoSocial* abre `/share`, a lista de *Reencaminhar* em forma de ecrã (`components/chat/forward-picker`, `screen`).

- **Android.** O `app.json` declara `SEND` e `SEND_MULTIPLE` para qualquer tipo, e o `modules/shared-files` (Kotlin) copia o que chega para `cache/shared-in`, porque os endereços que a outra app entrega deixam de funcionar ao fim de algum tempo. Só são lidos endereços fornecidos por outra app: um caminho, ou um endereço nosso, podia indicar um ficheiro privado desta app. Com a app já aberta, o ecrã aparece logo e indica que ainda está a receber.
- **iPhone.** Não há extensão de partilha, por isso o ZwoSocial não aparece na fila de ícones de apps. Aparece como *Abrir com* ou *Copiar para o ZwoSocial* num ficheiro (`CFBundleDocumentTypes`), e o ficheiro chega como endereço `file://` ao `app/+native-intent.tsx`. Ficheiros que chegam em três segundos são uma só partilha. Um pacote `.wastickers` continua a ir para as figurinhas. Várias fotografias de uma vez a partir da app Fotografias precisam da extensão, e a extensão precisa de um App Group, que este projeto não tem (`__tests__/app-config.test.ts`).
- **O store.** O `data/incoming-share` guarda o que está à espera. É o único que recebe o que chega: uma conversa exportada do WhatsApp passa para o `data/incoming-imports` e abre `/whatsapp-import`. O ecrã é uma rota, por isso o que está à frente da app (início de sessão, bloqueio) está também à frente dele. O que uma execução anterior deixou em `cache/shared-in` é apagado quando a app abre.
- **Enviar.** O `data/share-prepare` prepara cada ficheiro como o menu da própria conversa, uma fotografia sem o sítio onde foi tirada. O `data/share-send` põe-no na caixa de saída de cada conversa, e o `data/shared-upload` faz com que um só carregamento sirva todas: o mesmo ficheiro cifrado, com a chave selada para cada conversa.

Altera código nativo: precisa de uma build nova e não vai por OTA.
