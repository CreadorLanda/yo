# 0004 — Assinatura Ed25519 da identidade para signed pre-keys

**Decidido:** 2026-12-25 · **Estado:** aceite · **Issue:** #760

A signed pre-key levava um MAC feito com o segredo X25519 da identidade.
O par não conseguia verificar esse MAC, por isso um servidor hostil podia
trocar a SPK e o iniciador mesmo assim derivava uma sessão.

## Decisão

Cada dispositivo tem duas chaves de longa duração:

- **Identidade X25519** — Diffie-Hellman, `ik` do envelope e número de
  segurança.
- **Identidade Ed25519** — assina a chave pública da signed pre-key.
  Publicada no mesmo campo `identity_key` como `X25519 || Ed25519` (64
  bytes). O servidor continua a guardar bytes opacos.

O iniciador verifica a assinatura antes do X3DH e recusa uma assinatura
vazia, truncada ou inválida.

O número de segurança usa a metade X25519 de cada pessoa, por ordem, e não
"a minha primeiro": as duas leem-no uma à outra, por isso tem de sair igual
nos dois telemóveis. Quem recebeu a primeira mensagem conhece da outra só a
metade que vem no envelope.

## Conviver com versões anteriores

- **App antiga → pessoa atualizada.** A app antiga lê `identity_key` como uma
  chave X25519 de 32 bytes: com 64 não consegue cifrar, e ao abrir a conversa
  deita fora a sessão porque a identidade "mudou". `GET …/keys` e
  `GET …/identity` devolvem por isso só a metade X25519, e a chave inteira a
  quem a pede com `?identity=signed` (esta app e os SDKs). O servidor tem de
  ser atualizado antes de a app sair.
- **App atualizada → pessoa na app antiga.** Uma conversa já com sessão
  continua. Uma nova é recusada até a outra pessoa atualizar e abrir a app, e
  a app diz isso mesmo (`peer_outdated`) em vez de "a encriptação falhou".
- **Sessões que já existem** conhecem só a metade X25519. A mesma metade é a
  mesma pessoa: a sessão fica, passa a guardar a identidade inteira, e daí em
  diante a metade de assinatura também conta para o aviso.

## Mensagens repetidas

A janela de contadores já abertos é por remetente e por chave raiz, porque os
contadores recomeçam com cada raiz, e fica na base de dados cifrada e não no
registo da sessão, que tem de caber nos 2048 bytes do porta-chaves. As chaves
de grupo que se vão buscar ao servidor não passam pela janela: podem ter sido
seladas muitas mensagens antes.

Esta chave Ed25519 serve só a identidade E2EE. As assinaturas de pacotes
da galeria / mods (#753) usam outra hierarquia e nunca devem reutilizar esta.

## Logout

O logout explícito (e a entrada de outra conta depois de uma sessão
terminada pelo servidor) limpa as chaves do dispositivo, as sessões
emparelhadas, a tabela `secrets`, o ficheiro da base de dados e a chave
SQLCipher, por esta ordem: uma chave nova por cima do ficheiro antigo não
abre nada. Uma sessão terminada pelo servidor mantém o material local para a
mesma pessoa poder voltar.
