# 🖥️ Telas do ZwoSocial

> Visão geral completa de todas as telas do app ZwoSocial.

---

## 🎯 Lista de Telas

| Tela | Status | Prioridade |
|------|--------|----------|
| Termos de Utilização | ✅ Feito | - |
| Login | ✅ Feito | - |
| Cadastro | ✅ Feito | - |
| Chats (Início) | ✅ Feito | - |
| Mensagens | ✅ Feito | - |
| Story Viewer | ✅ Feito | - |
| Comunidades | 🚧 Em Progresso | Alta |
| Perfil | 🔄 Para Fazer | Alta |
| Configurações | 🔄 Para Fazer | Alta |
| Ligações | 🔄 Para Fazer | Média |
| Notificações | 🔄 Para Fazer | Baixa |

---

## Termos de Utilização ✅

Antes do registo e de qualquer outra coisa na app (`components/terms/terms-gate.tsx`).

### Elementos
- Logo, título e quatro pontos em resumo: privacidade, regras, dados e idade mínima
- Termos de Utilização, completos dentro da app; Política de Privacidade, no navegador da app
- Uma caixa para marcar e só depois "Aceitar e continuar"
- "Não aceito": explica que não é possível continuar; com conta, propõe terminar a sessão ou eliminá-la

### Comportamento
- Fica por cima do navegador de ecrãs, como o bloqueio da app, por isso nenhum link ou notificação o contorna. O que ia abrir está lá depois de aceitar
- O bloqueio da app abre primeiro. Uma chamada a entrar toca por cima, e os termos voltam quando se sai do ecrã da chamada
- O pedido aparece também a quem já tem conta. Uma nova versão volta a pedi-lo a todas as pessoas
- Terminar a sessão esquece a resposta, para que a próxima pessoa a registar-se no telemóvel responda por si. Uma sessão que acabou por si não a esquece
- Os termos continuam disponíveis em Definições → Sobre

---

## Tela de Login ✅

### Elementos
- Logo
- Input de telefone
- Input de senha
- Botão "Esqueci a Senha"
- Botão Login
- Link "Criar Conta"

---

## Tela de Cadastro ✅

### Elementos
- Verificação de telefone (OTP)
- Escolha de foto
- Input de nome
- Input de username (opcional)
- Botão Continuar

---

## Boas-vindas e novidades ✅

Uma folha de cartões que se abre por cima da lista de conversas. Cada um tem um desenho próprio, um título, duas ou três linhas e, em alguns, um botão que leva ao que explica.

- **Boas-vindas**: para uma conta com menos de 7 dias. O que há na app, a privacidade, os stories, os jogos, o PIN da conta.
- **Novidades**: para todos os outros, só os cartões que ainda não viram, no máximo cinco.
- Cada conta vê um cartão uma vez por aparelho, e é fechar a folha que conta como visto. As duas voltam a abrir-se em *Definições › Ajuda*.
- Nunca por cima do bloqueio da app, de uma chamada a tocar, de uma pergunta ou de outra folha, nem quando a app foi aberta para ir a outro sítio.

Para anunciar algo, ver `mobile/data/intro-cards.ts` e [design-system.md, 5.8](../tech/design-system.md).

---

## Tela de Chats (Início) ✅

### Elementos
- AppBar com logo
- Stories ring (topo)
  - Seu story
  - Stories de contatos
- Barra de busca
- Lista de chats
- FAB: Novo Chat

---

## Tela de Mensagens ✅

### Elementos
- Header com avatar, nome, status
- Lista de mensagens
- Campo de input
- Botões de mídia e emoji

---

## Tela de Comunidades 🚧

### Elementos
- Lista de comunidades
- Busca
- FAB Criar comunidade

---

## Tela de Perfil 🔄

### Elementos
- Avatar grande
- Nome de display
- Username (@username)
- Bio
- Abas: Mídia, Stories, Notas

---

## Tela de Configurações 🔄

### Seções
- Conta
- Privacidade
  - Quem me pode adicionar a grupos: todos, os meus contactos ou só por convite
- Notificações
  - Notificações específicas: em cada categoria, todas, apenas das pessoas, grupos, canais ou jogos escolhidos, ou nenhuma
- Tema
- Armazenamento
- Ajuda
- Sobre

---

## Dandara AI (Funcionalidades)

### Recursos do Dandara

1. **Resumo de Mensagens**
   - Resume histórico do grupo
   
2. **Respostas Inteligentes**
   - Respostas geradas por IA
   
3. **Humor em Grupo**
   - Entra no grupo com permissão
   - Adiciona humor para manter grupo vivo
   
4. **Assistente de Voz**
   - Comandos de voz
   
5. **Assistente Pessoal**
   - Responde perguntas
   - Envia mensagens
   - Agenda lembretes
   
6. **Mini Jogos**
   - Dados
   - Pedra-Papel-Tesoura
   - Trivia
   - Quiz
