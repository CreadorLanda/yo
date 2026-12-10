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
- O WebRTC só é carregado quando há uma chamada. A web mantém o seu próprio ecrã de chamada.
- Uma chamada com três ou mais pessoas, e qualquer chamada de grupo, usa `components/call/group-stage.tsx`: um cartão por pessoa, um anel em quem está a falar e toque para focar. A divisão do palco está em `data/call-grid.ts`. As chamadas a dois mantêm o seu layout.

### Recarregar o dev client com LiveKit

O `@livekit/react-native` guarda o seu estado de áudio nativo num singleton que `LiveKitReactNative.setup(this)` cria, e a documentação dele pede essa chamada em `Application.onCreate`. O `plugins/with-livekit-setup.js` acrescenta-a quando o `android/` é gerado, por isso faz parte de cada prebuild.

Sem ela uma chamada funcionava, mas o primeiro Fast Refresh ou Reload no dev client desfazia o contexto React, o `invalidate` do módulo reconstruía o módulo de áudio e a app morria com `IllegalStateException: audioRecordSamplesDispatcher is not initialized` (#299). Não era só um incómodo de desenvolvimento: qualquer desmontagem do contexto React o provocava.

A correção está no código nativo, por isso precisa de nova build: `bunx expo prebuild --clean` e um dev client novo (ou `eas build`). Um dev client antigo continua a crashar ao recarregar até ser reconstruído; tocar em Reload recupera-o.

Atenção: `setup` passa o áudio das chamadas para o módulo de áudio do LiveKit, o que afeta todas as chamadas. Verificar numa chamada real (nos dois sentidos, altifalante e auricular, segundo plano) antes de publicar.

O que `setup` também faz, a verificar num dev build antes de publicar: troca as fábricas de codificador e descodificador de vídeo (simulcast), liga `enableMediaProjectionService` e cria o módulo de áudio em cada arranque do processo, incluindo os despertares por FCM sem chamada.
