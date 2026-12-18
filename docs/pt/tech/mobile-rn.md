# 📱 Mobile React Native

## Stack
- Expo SDK 52
- TypeScript
- React Navigation 6
- Zustand/Jotai: Estado
- Tamagui: UI
- Reanimated 3: Animações

---

## Chamadas

Uma chamada sobrevive ao seu ecrã. `data/active-call.ts` é a chamada, `components/call/call-runner.tsx` corre-a a partir do layout raiz (sala, sessão de áudio, keep-alive e as regras de ninguém atender e de todos saírem), e o ecrã da chamada e a barra verde são duas vistas dela. O ecrã chega à sala através do `RoomContext.Provider`.

- Voltar ou sair da app mantém a chamada. A barra volta a ela e pode terminá-la.
- O Android mantém-na viva com o serviço em primeiro plano de `modules/call-keepalive`, que precisa da permissão do microfone, por isso esta é pedida antes de a chamada começar.
- A câmara desliga-se ao sair do ecrã da chamada ou da app, e volta ao regressar. Uma câmara desligada pela pessoa fica desligada.
- Numa chamada de vídeo feita por mim, a câmara arranca sozinha enquanto toca (`data/ringing-preview.ts`), uma só vez, para me preparar; o ecrã mostra-a grande até a outra pessoa entrar e depois como imagem pequena. Se falhar, explica-se e a chamada segue só com áudio. Sair da sala pára a pista.
- O WebRTC só é carregado quando há uma chamada. A web mantém o seu próprio ecrã de chamada.
- Uma chamada com três ou mais pessoas, e qualquer chamada de grupo, usa `components/call/group-stage.tsx`: um cartão por pessoa, um anel em quem está a falar e toque para focar. A divisão do palco está em `data/call-grid.ts`. As chamadas a dois mantêm o seu layout.

### Uma chamada que toca com a app fechada (Android)

Uma chamada a tocar não pode esperar pelo JavaScript, que demora segundos a arrancar com a app fechada. Por isso o Android trata dela de forma nativa, em `modules/incoming-call`:

- O servidor envia o push da chamada **só com dados** (sem bloco `notification`), com prioridade alta, validade (TTL) de 45 s e uma chave de colapso por conversa. Com bloco de notificação o Android desenha-a ele próprio e a app nunca a vê; sem TTL uma chamada podia chegar horas depois e levar a pessoa para uma sala vazia. Quem está online recebe-o também, só nos dispositivos Android (job `NativeOnly`), porque a app pode estar em segundo plano com o socket ainda aberto; o telemóvel ignora-o se a app estiver no ecrã, onde o websocket já toca.
- O `CallMessagingService` fica à frente do `ExpoFirebaseMessagingService` do expo-notifications (prioridade 1 contra -1). Um push `call.incoming` passa a uma notificação `CallStyle` no seu canal `yo.call.incoming`: toque a repetir até atender ou passarem os 45 s, ecrã completo por cima do bloqueio (`IncomingCallActivity`, views simples, sem React), Atender e Recusar. Todos os outros pushes vão para o serviço do Expo como antes. O texto da notificação vem dos recursos do próprio módulo (PT/EN, na língua do telemóvel), porque o código nativo não tem acesso às traduções da app.
- Atender abre `zwosocial://call/<chat>?mode=…&incoming=1`; o ecrã da chamada pára então o toque (`cancelRing`). Recusar arranca o `DeclineCallService`, que corre a tarefa JS sem ecrã `ZwoDeclineCall`: a sessão está no armazenamento seguro, que só o JS lê.
- A partir do Android 14 a pessoa pode desligar a permissão de ecrã completo; `canUseFullScreenCallScreen()` diz se está desligada, e a chamada passa a ser uma notificação flutuante com os mesmos botões. A Google Play concede-a por omissão a apps cujo propósito principal são chamadas e pede uma declaração na Play Console.
- Uma build de debug pode tocar a partir do `adb` sem push: `adb shell am broadcast -n app.yo.messenger/expo.modules.incomingcall.DebugRingReceiver --es chat_id c1 --es caller_name Ana --es mode voice`.

O `expo-notifications` está em `expo.autolinking.android.buildFromSource` no `package.json`: desde o SDK 54 vem como AAR pré-compilado, que não é um projeto Gradle, e o módulo precisa de `project(':expo-notifications')` para estender o serviço dele.

O iOS passa pelo Expo e mostra uma notificação normal (com o mesmo TTL de 45 s); CallKit e PushKit são outro trabalho.

### O ficheiro de entrada e as tarefas sem ecrã

O `main` do `package.json` é `index.js`, que importa `data/background-tasks` antes de `expo-router/entry`. O `TaskManager.defineTask` e o `AppRegistry.registerHeadlessTask` só funcionam no âmbito global do bundle: quando o Android arranca a app por causa de um push não há componente nenhum para correr um efeito. A tarefa de mensagens estava definida no efeito do layout raiz, por isso uma mensagem que chegasse com a app fechada não encontrava handler e não mostrava nada.

### Recarregar o dev client com LiveKit

O `@livekit/react-native` guarda o seu estado de áudio nativo num singleton que `LiveKitReactNative.setup(this)` cria, e a documentação dele pede essa chamada em `Application.onCreate`. O `plugins/with-livekit-setup.js` acrescenta-a quando o `android/` é gerado, por isso faz parte de cada prebuild.

Sem ela uma chamada funcionava, mas o primeiro Fast Refresh ou Reload no dev client desfazia o contexto React, o `invalidate` do módulo reconstruía o módulo de áudio e a app morria com `IllegalStateException: audioRecordSamplesDispatcher is not initialized` (#299). Não era só um incómodo de desenvolvimento: qualquer desmontagem do contexto React o provocava.

A correção está no código nativo, por isso precisa de nova build: `bunx expo prebuild --clean` e um dev client novo (ou `eas build`). Um dev client antigo continua a crashar ao recarregar até ser reconstruído; tocar em Reload recupera-o.

Atenção: `setup` passa o áudio das chamadas para o módulo de áudio do LiveKit, o que afeta todas as chamadas. Verificar numa chamada real (nos dois sentidos, altifalante e auricular, segundo plano) antes de publicar.

O que `setup` também faz, a verificar num dev build antes de publicar: troca as fábricas de codificador e descodificador de vídeo (simulcast), liga `enableMediaProjectionService` e cria o módulo de áudio em cada arranque do processo, incluindo os despertares por FCM sem chamada.
