# CI — construir a app Android

As construções correm nas máquinas do GitHub com `eas build --local`, por isso nada fica na fila dos
servidores do Expo. A fila gratuita do EAS já demorou duas horas; isto demora
quinze a vinte e cinco minutos, e os minutos são grátis porque o
repositório é público.

Construir numa máquina de desenvolvimento é a alternativa óbvia e não estava
disponível: uma construção Android precisa de cerca de 14 GB de disco, e a máquina onde isto
foi montado tinha 1,3 GB.

## Preparar, uma só vez

O workflow precisa de um segredo. Vai buscar as credenciais de assinatura que o Expo já
tem, para que a keystore nunca tenha de viver neste repositório:

1. **expo.dev → Account Settings → Access Tokens → Create Token**
2. **GitHub → Settings → Secrets and variables → Actions → New repository secret**
   - Nome: `EXPO_TOKEN`
   - Valor: o token

Sem ele o workflow pára no passo da construção com uma mensagem a dizê-lo,
em vez de falhar num sítio confuso vinte minutos depois.

## Correr

**À mão** — Actions → *Build Android* → *Run workflow*. Escolhe:

| Campo | O que é |
|---|---|
| `profile` | `preview` para testar, `production` para lançar |
| `format` | `apk` para instalar num telemóvel, `aab` para a Play Store |

**Sozinho** — em cada push para `main` que toque em `mobile/`. Mudar um README
não gasta vinte minutos de máquina.

O binário fica anexado à execução como artefacto, durante 14 dias.

## APK ou AAB

Não são a mesma coisa. Um **AAB não se instala num telemóvel**: é
um formato para enviar à Play Store, e é a Google que faz dele os APKs de cada aparelho. Para
dar uma construção a alguém para experimentar, queres um APK.

## O que verifica antes de construir

Correm primeiro o `expo-doctor`, o `tsc --noEmit` e os testes. Cada um deles já
apanhou alguma coisa que teria feito falhar a construção bem depois da
parte lenta: uma dependência em falta, módulos nativos repetidos, dois lockfiles.

## Filtros

`filters.yml` corre quando mudam o módulo dos filtros ou as suas receitas
(`mobile/modules/zwo-lens`, `mobile/data/lens`): o núcleo do desenho em Mesa ao lado de CanvasKit e de
React Native Skia, os testes do próprio módulo num emulador Android, e os mesmos testes em Metal num
simulador de iPhone.

## Quando não é preciso construir

Quase nenhuma mudança precisa. O JavaScript chega às apps instaladas pelo ar
com o EAS Update. Só é precisa uma construção nova para mudanças nativas: juntar um
módulo nativo, ou mudar configuração como o `google-services.json`.

## Atualizações pelo ar

**Actions → *EAS Update* → *Run workflow***, com:

| Campo | O que é |
|---|---|
| `channel` | `preview` para construções de teste, `production` para a da Play Store |
| `message` | O que mudou; sem isto, a mensagem do último commit |

As apps instaladas procuram uma atualização quando abrem, descarregam-na em
segundo plano e correm-na na abertura seguinte.

- **Publica só a partir da CI.** O `eas update` leva consigo os valores `EXPO_PUBLIC_*` que
  encontrar, e o `mobile/.env` de um portátil aponta para um endereço da rede local. O workflow
  tira-os do perfil de construção do EAS com o mesmo nome do canal.
- **A versão do runtime é uma impressão digital do projeto nativo**
  (`runtimeVersion.policy: fingerprint` em `app.json`). Uma atualização só chega a
  binários construídos com o mesmo código nativo. Se uma mudança toca em código nativo,
  a atualização espera por uma construção nova em vez de fechar as mais antigas. O resumo
  da execução mostra para que runtime publicou.
