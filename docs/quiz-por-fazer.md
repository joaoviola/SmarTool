# Funis de Quiz — o que falta

Escrito a partir do que o dono pediu, nas palavras dele, para a sessão seguinte não ter de
adivinhar. A ordem é a do valor que ele lhes dá, não a da dificuldade.

O estado de hoje está no ramo `quiz-funnel`. Funciona: os 32 modelos, o construtor, publicar
em `/q/:endereço`, recolha de visitas e respostas, imagens no armazenamento, e os vídeos do
construtor de VSL disponíveis dentro do quiz.

---

## 1. O modelo do print, confirmado com os olhos

**"Um produto, pagas na entrega"** existe e cria 7 etapas — isso está verificado na base de
dados. O que **não** está verificado é o resultado renderizado contra o print que o dono
enviou: o cartão do produto, as vantagens com visto, a caixa `1 unidade / 15.000 Kz /
Pagamento na entrega`, o botão `Quero encomendar →` e os acordeões `Como pago?` e
`E se não gostar?`.

Abrir, comparar lado a lado, corrigir o que estiver diferente.

## 2. Mais modelos no mesmo estilo

O dono gostou especificamente deste: arrastar e soltar, pagamento na entrega, pensado para
quem não é programador. Quer o mesmo para outros segmentos.

Sugestões a confirmar com ele: eletrónica, roupa, cosmética, suplementos, acessórios,
calçado. Mesma estrutura, textos e imagens próprios de cada ramo.

## 3. APIs de conversão nas definições do quiz

**Estado visto a 22/12:** o painel aceita vários pixéis por canal e mostra a linha
*"API de conversões: A API precisa do servidor da tua ferramenta"* — mas essa linha é só
texto. **Não há campo para o token.** Também não há onde escolher os eventos a rastrear.

Falta, por pixel e não por canal:

- **Campo do token** da API de conversões, guardado no servidor e nunca no documento do quiz
- **Eventos a rastrear**, escolhidos pelo dono: PageView, ViewContent, Lead, AddToCart,
  InitiateCheckout, Purchase, CompleteRegistration, Schedule, Contact, Subscribe
- **Botão de teste**, que diz se o token chega à plataforma

**Tem de ser global.** O dono define uma vez e vale para **todos os quizzes**, todos os
fluxos. Não faz sentido repetir os mesmos pixéis em cada um — e repetir é onde se erra.

A aba VSL já tem a metade disto: `vsl-tracking.tsx` guarda vários pixéis por canal com um
nome por entrada e o nome da variável de ambiente do token (`META_CAPI_TOKEN_<id>`). Ver
antes de desenhar: o formato já existe e o dono já o conhece.

O painel de pixéis aceita vários pixéis de cada canal mas **não tem campo para a API de
conversão**. Tem de aceitar tantas quantas forem precisas, como já acontece com os pixéis.

- Um campo de token por pixel, não um por canal
- A acção de conversão tem de ser escolhida pelo dono, não presumida
- Os dados seguem em tempo real por quiz
- O token fica no servidor, nomeado por pixel, nunca no documento do quiz

Ver `references/tracking-analytics.md` do núcleo antes de desenhar isto.

## 4. Localidade na simulação

No editor, duas opções em vez de uma:

- **Automática** — o sistema lê a localidade de quem está a ver, na hora
- **Zonas personalizadas** — o dono escreve as suas

A lógica da cidade já existe no construtor de VSL (`useVisitorCity` em `vsl-stage.tsx`):
pergunta primeiro à ligação, usa o fuso horário como recurso. Reaproveitar, não reinventar.

## 5. Bandeiras e ícones de redes sociais, nativos

Na biblioteca de elementos, em 2D:

- **Bandeiras** dos países, a de cada país exacto
- **Ícones** das redes sociais, o de cada rede exacto

Regra: sempre que um modelo ou um bloco nomear um país ou uma rede social, tem de o
representar com o ícone certo, nativamente — nunca com um emoji genérico ou um texto.

O projecto já tem `simple-icons` e `@fortawesome/free-brands-svg-icons` instalados.

## 6. O código de confirmação, dito ao cliente antes de confirmar

**Antes** de carregar em "Confirmar encomenda", o cliente tem de ler um texto que lhe
explique o que é o código e para que serve. Nas palavras do dono:

> "Confirme, esse é o teu código para confirmar no acto da entrega após fazer o pagamento —
> por segurança, para que ninguém receba o teu produto por ti."

O porquê tem de estar lá. Um código sem explicação é um número que ninguém guarda.

**Curto.** Quanto mais curto, mais fácil de ditar na porta. 8 caracteres legíveis, sem
`0 O 1 I L`, foi o combinado — rever se dá para encurtar sem perder segurança.

## 7. O entregador, por dois caminhos

### a) Sem conta — o link

É o caminho principal. O entregador **não precisa de conta nenhuma**.

- Recebe um link e mais nada
- No link vê os dados da entrega
- Assina o nome dele, à mão, nesse momento
- Do cliente só precisa do **código**

### b) Com conta — acesso exclusivo a entregas

Um entregador pode ter conta na aplicação, com acesso **só** a isto: ver os pedidos que lhe
chegaram, com localização e ponto de referência, e marcar entregue ou não entregue com o
código do cliente.

O que ele não conseguir confirmar por lá, o dono confirma do lado da loja.

Isto liga-se à secção **Utilizadores** que já existe no `main`: é mais um papel, a seguir a
`admin` e `member`. Os limites por ferramenta já lá estão.

## 8. Várias lojas

O dono quer criar **quantas lojas forem precisas**, cada uma a vender os seus produtos. Por
decidir com ele: uma loja é um quiz, ou um grupo de quizzes com catálogo partilhado?

---

## Fases 3 a 6 do pedido original

Continuam por fazer e estão escritas no pedido dele. Resumidas:

- **3** — código por encomenda calculado com HMAC no servidor, chave aleatória por compra,
  o mesmo pedido devolve o mesmo código, regeneração que invalida o antigo, e o código fora
  de nove sítios: aba Encomendas, proforma da loja, guia de entrega, WhatsApp, CSV,
  webhooks, pixéis, links e registos do servidor.
- **4** — página pública do entregador, fora dos motores de pesquisa, com limite de cinco
  tentativas por 15 minutos por link e por IP, e a confirmação numa só operação na base para
  dois toques não contarem duas vezes.
- **5** — confirmação pela loja, anulação com histórico que não se apaga, e relatório de
  entregas com filtros, totais por entregador e exportação CSV.
- **6** — oito testes em navegador real, a correr até passarem.
