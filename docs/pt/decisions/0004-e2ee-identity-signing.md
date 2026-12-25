# 0004 — Assinatura Ed25519 da identidade para signed pre-keys

**Decidido:** 2026-12-25 · **Estado:** aceite · **Issue:** #760

A signed pre-key levava um MAC feito com o segredo X25519 da identidade.
O par não conseguia verificar esse MAC, por isso um servidor hostil podia
trocar a SPK e o iniciador mesmo assim derivava uma sessão.

## Decisão

Cada dispositivo tem duas chaves de longa duração:

- **Identidade X25519** — Diffie-Hellman, `ik` do envelope, e entrada do
  número de segurança juntamente com a metade de assinatura.
- **Identidade Ed25519** — assina a chave pública da signed pre-key.
  Publicada no mesmo campo `identity_key` como `X25519 || Ed25519` (64
  bytes). O servidor continua a guardar bytes opacos.

O iniciador verifica a assinatura antes do X3DH e recusa uma assinatura
vazia, truncada ou inválida.

Esta chave Ed25519 serve só a identidade E2EE. As assinaturas de pacotes
da galeria / mods (#753) usam outra hierarquia e nunca devem reutilizar esta.

## Logout

O logout explícito (e a entrada de outra conta depois de uma sessão
terminada pelo servidor) limpa as chaves do dispositivo, as sessões
emparelhadas, a tabela `secrets` e a chave SQLCipher. Uma sessão terminada
pelo servidor mantém o material local para a mesma pessoa poder voltar.
