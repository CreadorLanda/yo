# Criadores (#753 e #754): plano e estado

**Objetivo, nas palavras do Hélio:** "faça as duas issues por completo, com precisão, num nível de qualidade espetacular" e "Para o criador quero o mesmo nível que os criadores do Roblox têm, mesmo nível ou algo melhor em facilidade e qualidade!"

**Como se constrói:** os contratos (formatos, rotas, mensagens, limites) estão em [`docs/tech/creators.md`](../../../tech/creators.md). Quem mudar um contrato muda-o lá primeiro. As razões estão na [decisão 0003](../../../decisions/0003-code-by-creators.md).

**Para continuar noutro dia:** vê a tabela do estado, pega na primeira parte por fazer e lê a secção dela.

## 1. A fasquia

O que o Roblox dá hoje a quem cria, e a nossa resposta. Factos do Roblox lidos na documentação e no fórum deles a 25 de dezembro de 2026.

| Roblox | Zwo |
|---|---|
| Instalar o Studio, só Windows e Mac | `npx zwo`, em qualquer computador, com o editor que a pessoa já usa |
| Até 8 clientes simulados, cada um noutra janela | Até 8 telemóveis na mesma página, a jogar entre si |
| Simulador de rede (atraso, variação, perdas) e de aparelhos | Os dois, mais temas, letra grande, língua e movimento reduzido |
| Consola e desempenho | Os dois, no Studio e no telemóvel |
| Publicar: verificação de idade ou de identidade, questionário, e taxa ou mínimos para chegar aos menores de 16 | Uma conta Zwo e um manifesto. Sem taxa |
| Histórico de versões | `zwo publish <versão>` volta a uma antiga na hora |
| Betas por convite | `zwo beta` e uma ligação |
| Servidor MCP e assistente | `zwo mcp`, com qualquer agente, mais um guia e skills |
| Editor 3D com peças, terreno e luz | O mesmo no Studio, com peças redondas nossas, dois telemóveis ao lado a jogar no mundo enquanto se faz, e o editor a dizer o que ninguém alcança |
| Criar no telemóvel (Build) | Temas e filtros, da ideia à galeria, sem computador |
| Os dados de quem joga são do Roblox | Quem cria vê um número. Só os testadores, que aceitam, mostram mais |

## 2. Estado

| Parte | O que entrega | Estado |
|---|---|---|
| A. Servidor | contas, computadores, envio por ficheiro, verificação, revisão, selo, lista do que está desligado, galeria, testadores, páginas públicas, o que um criador diz à equipa | feito |
| B. SDK de jogos | `@zwosocial/games`, addon Godot 4, pacote Unity, modelos | feito, revisto e corrigido |
| C. Linha de comandos e Studio | `zwo`, telemóveis simulados, MCP | feito, revisto e corrigido |
| D. App: galeria e modo de programador | galeria, páginas, permissões, idade, QR, consola, "Em teste", revisão | feito, revisto e corrigido |
| E. Salas | mesas de jogos web, jogadas cifradas, quem vê, voltar, quadros, um jogo nosso a dois, versões em teste | feito, revisto e corrigido |
| F. Mods | motor fechado, `@zwosocial/mod`, ecrãs, mensagens, comandos, Canvas, três mods nossos | feito, revisto duas vezes e corrigido |
| G. Filtros e temas | uma só receita para foto, vídeo e live; temas publicados a sério | temas feitos; filtros feitos e revistos, correções a acabar |
| H. Jogos 3D | `@zwosocial/world`: peças, pessoas, física, amigos no mesmo mundo; editor de mundos no Studio | feito, revisto e corrigido; regras sem código e mundos por onde começar |
| I. Kalandula | um jogo 3D nosso, feito com o kit | feito, em revisão |
| J. O teu boneco | cada pessoa faz o seu uma vez, e é o mesmo em todos os jogos 3D | feito e revisto, correções em curso |
| K. Documentação | portal em pt e en, guia para agentes, skills | feito |
| L. Prova | a app inteira num Android e num iPhone simulados, de ponta a ponta | em curso: o Android já vai da conta nova ao mod instalado |

## 3. O que se decidiu pelo caminho

- **O motor dos mods corre dentro de uma caixa.** O QuickJS é compilado para WebAssembly e desse para C. Um erro no motor não sai dos 32 MB dele, por isso um mod nunca fecha a app. Medido nesta máquina, com 200 peças a chocar: 2,6 ms por imagem, contra 1,3 ms sem caixa. Cada ciclo do motor olha para um travão, por isso pára-se seja o que for, também o que o limite de tempo do QuickJS não apanhava (`join`, `reverse`, `splice`).
- **Os pacotes vão ficheiro a ficheiro, pelo hash.** Uma versão nova só envia o que mudou: conta em redes caras.
- **O telemóvel de quem cria recebe os testes pelo nosso servidor**, e não pela rede da casa: funciona em dados móveis, e as regras de rede do Android e do iPhone não se abrem.
- **Quem usa não é contado às escondidas.** O número sobe quando a pessoa diz que sim, e não se guarda quem foi (`CONTRIBUTING.md` proíbe métricas, mesmo anónimas).
- **A idade** é a que a pessoa declara, fica no telemóvel, e esconde o que a passa (regra 4.7.5 da Apple).

## 4. O que não se consegue fazer daqui

- Ver num telemóvel de verdade. A CI dá Android e iPhone simulados.
- Abrir um projeto Unity e exportá-lo: pede uma licença.
- Escolher quem revê, o domínio dos jogos e as chaves da assinatura de produção.
- Publicar no npm, na Asset Library do Godot e nas lojas.
