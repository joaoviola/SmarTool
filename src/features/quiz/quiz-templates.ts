import { registerTemplate } from "./core/shared/templates.js";

/**
 * Três pontos de partida que o núcleo não traz: afiliado, isca digital e produto digital.
 *
 * Os 32 de origem são de loja, serviço e importação — feitos para quem vende uma coisa que
 * se entrega. Estes três são de quem vende sem stock: um manda para o link de outra pessoa,
 * outro troca um material por um contacto, o terceiro vende um curso. Lógicas diferentes,
 * não três versões da mesma.
 *
 * Escritos aqui e não dentro do núcleo, pelo ponto de extensão `registerTemplate`, que lhes
 * entrega os mesmos ajudantes que os de origem usam. Uma versão nova da skill substitui a
 * pasta e estes ficam.
 *
 * Os textos são exemplos neutros para o dono reescrever: nada de depoimentos inventados,
 * nada de resultados prometidos, preços por preencher.
 */

/**
 * Os ajudantes que o núcleo empresta a quem constrói um ponto de partida.
 *
 * Tipos largos de propósito: são funções do núcleo, que é JavaScript simples, e descrever
 * cada assinatura aqui seria copiar para fora o que lá dentro pode mudar. O que importa é
 * que existem e como se chamam.
 */
type Build = (...args: unknown[]) => unknown;
type Kit = {
  /** O quiz em construção. */
  f: Record<string, unknown>;
  /** Escolhe a frase conforme o idioma. */
  w: (pt: string, en?: string) => string;
  /** Respostas desenhadas como cartões, não como linhas. */
  CARDS: Record<string, unknown>;
  /** Um bloco qualquer, pelo nome. */
  B: Build;
  /** Uma etapa: título, nota para o dono, e os blocos. */
  S: Build;
  /** Uma opção de resposta. */
  O: Build;
  /** Título, texto e imagem. */
  H: Build;
  P: Build;
  PIC: Build;
  /** Uma pergunta com as suas opções. */
  Q: Build;
  /** O botão que leva à etapa seguinte. */
  GO: Build;
  /** Uma lista de vantagens e um ecrã de espera. */
  LIST: Build;
  LOAD: Build;
  /** A cor do quiz, os perfis do resultado e os eventos que contam como conversão. */
  theme: Build;
  profiles: Build;
  count: Build;
  /** Fecha o quiz com as etapas pela ordem em que vão aparecer. */
  done: Build;
};

const meta = (
  id: string,
  cat: string,
  name: [string, string],
  about: [string, string],
  why: [string, string],
) => ({ id, cat, name, about, why });

let registered = false;

/** Corre uma vez, antes de a galeria ser desenhada. */
export function registerQuizTemplates(): void {
  if (registered) return;
  registered = true;

  // --------------------------------------------------------------- afiliado
  registerTemplate(
    meta(
      "affiliate",
      "sell",
      ["Recomendação de afiliado", "Affiliate recommendation"],
      [
        "Descobre o que a pessoa precisa e manda-a para o produto certo.",
        "Finds what someone needs and sends them to the right product.",
      ],
      [
        "Quem chega a um link de afiliado sem contexto compara preços e desaparece. Aqui chega com um motivo, e o motivo é a resposta que ela própria deu.",
        "People who land on a bare affiliate link compare prices and leave. Here they arrive with a reason, and the reason is their own answer.",
      ],
    ),
    (k: Kit) => {
      const { f, w, H, P, PIC, Q, O, GO, S, LOAD, LIST, CARDS, theme, profiles, count, done } = k;
      f["name"] = w("Qual é o certo para ti?", "Which one is right for you?");
      (f["settings"] as Record<string, unknown>)["description"] = w(
        "Três perguntas e dizemos qual recomendamos, e porquê.",
        "Three questions and we say which one we recommend, and why.",
      );
      theme("#6d28d9");
      profiles(
        [
          "starter",
          w("A começar", "Starting out"),
          w(
            "Ainda estás a montar as bases. O que te serve é o mais simples e o mais barato de manter.",
            "You are still laying the foundations. What suits you is the simplest and cheapest to keep.",
          ),
        ],
        [
          "growing",
          w("A crescer", "Growing"),
          w(
            "Já tens movimento e o que te trava é tempo. O que te serve é o que automatiza o que fazes à mão.",
            "You have traction and what holds you back is time. What suits you automates what you do by hand.",
          ),
        ],
        [
          "pro",
          w("Profissional", "Professional"),
          w(
            "O volume já paga ferramentas melhores. O que te serve é o que aguenta escala sem partir.",
            "Your volume already pays for better tools. What suits you holds up at scale.",
          ),
        ],
      );
      const start = S(
        w("Promessa", "Promise"),
        w(
          "Diz o que a pessoa leva daqui em menos de dez palavras.",
          "Say what people walk away with, in under ten words.",
        ),
        PIC("target"),
        H(w("Qual é o certo para ti?", "Which one is right for you?")),
        P(
          w(
            "Três perguntas. No fim dizemos qual recomendamos e porquê.",
            "Three questions. At the end we say which we recommend and why.",
          ),
        ),
        GO(w("Começar", "Start")),
      );
      const level = S(
        w("Onde estás", "Where you are"),
        w("A primeira pergunta decide o caminho todo.", "The first question decides the path."),
        Q(
          w("Em que ponto estás hoje?", "Where are you today?"),
          [
            O(w("Ainda não comecei", "Not started yet"), "plant", 1, "starter"),
            O(w("Já tenho alguns clientes", "I have some customers"), "growth", 2, "growing"),
            O(w("Vivo disto", "This is my living"), "trophy", 3, "pro"),
          ],
          { name: "level", ...CARDS },
        ),
      );
      const budget = S(
        w("Quanto podes pôr", "What you can spend"),
        w(
          "Perguntar o orçamento aqui evita recomendar o que a pessoa não vai comprar.",
          "Asking the budget here avoids recommending what nobody will buy.",
        ),
        Q(
          w("Quanto podes investir por mês?", "How much can you invest a month?"),
          [
            O(w("O mínimo possível", "As little as possible"), "coins", 1),
            O(w("Um valor certo, se valer a pena", "A fixed amount, if worth it"), "money", 2),
            O(w("O que for preciso", "Whatever it takes"), "wallet", 3),
          ],
          { name: "budget", ...CARDS },
        ),
      );
      const urgency = S(
        w("Para quando", "By when"),
        w(
          "A pressa muda a recomendação tanto como o dinheiro.",
          "Urgency changes the recommendation as much as money does.",
        ),
        Q(
          w("Para quando precisas de resultados?", "When do you need results?"),
          [
            O(w("Estou só a ver", "Just looking"), "idea", 1),
            O(w("Nos próximos meses", "In the coming months"), "calendar", 2),
            O(w("O mais depressa possível", "As soon as possible"), "clock", 3),
          ],
          { name: "urgency", ...CARDS },
        ),
      );
      // `LOAD` já devolve a etapa inteira, com a sua própria nota para o dono.
      const thinking = LOAD([
        w("A ler as tuas respostas", "Reading your answers"),
        w("A comparar as opções", "Comparing the options"),
        w("A escolher a recomendação", "Picking the recommendation"),
      ]);
      const result = S(
        w("A recomendação", "The recommendation"),
        w(
          "O link de afiliado vai no botão. Põe o teu antes de publicares.",
          "The affiliate link goes in the button. Put yours in before publishing.",
        ),
        H("{{profile}}"),
        P("{{profileText}}"),
        LIST(
          w("Porque é o que precisas agora", "Why this is what you need now"),
          w("O que inclui", "What it includes"),
          w("O que te poupa", "What it saves you"),
        ),
        GO(w("Ver a recomendação →", "See the recommendation →"), {
          event: "Lead",
        }),
      );
      count([["complete", "Lead", null]]);
      return done(start, level, budget, urgency, thinking, result);
    },
  );

  // --------------------------------------------------------------- isca digital
  registerTemplate(
    meta(
      "leadmagnet",
      "capture",
      ["Isca digital", "Lead magnet"],
      [
        "Troca um material útil pelo contacto, depois de perceber quem é a pessoa.",
        "Trades something useful for a contact, after learning who the person is.",
      ],
      [
        "Um formulário à porta pede antes de dar. Aqui a pessoa responde primeiro, percebe que o material é sobre ela, e só então deixa o contacto.",
        "A form at the door asks before it gives. Here people answer first, see the material is about them, and only then leave a contact.",
      ],
    ),
    (k: Kit) => {
      const { f, w, H, P, PIC, Q, O, GO, S, B, CARDS, theme, profiles, count, done } = k;
      f["name"] = w("Recebe o guia certo para ti", "Get the guide that fits you");
      (f["settings"] as Record<string, unknown>)["description"] = w(
        "Duas perguntas e enviamos o material que serve ao teu caso.",
        "Two questions and we send the material that fits your case.",
      );
      theme("#0b7a62");
      profiles(
        [
          "plan",
          w("Falta-te um plano", "You need a plan"),
          w(
            "Tens vontade e falta-te ordem. O guia começa pelo que fazer primeiro.",
            "You have the will and lack the order. The guide starts with what to do first.",
          ),
        ],
        [
          "tools",
          w("Faltam-te ferramentas", "You need tools"),
          w(
            "Sabes o que queres fazer e perdes tempo à mão. O guia é sobre o que automatizar.",
            "You know what to do and lose time doing it by hand. The guide is about what to automate.",
          ),
        ],
      );
      const start = S(
        w("A oferta", "The offer"),
        w(
          "Diz o que é o material e em quanto tempo se lê. Vale mais do que adjetivos.",
          "Say what the material is and how long it takes to read. That beats adjectives.",
        ),
        PIC("book"),
        H(w("Recebe o guia certo para ti", "Get the guide that fits you")),
        P(
          w(
            "Duas perguntas, e enviamos o que serve ao teu caso. Leva um minuto.",
            "Two questions, and we send what fits your case. One minute.",
          ),
        ),
        GO(w("Responder", "Answer")),
      );
      const goal = S(
        w("O objectivo", "The goal"),
        w(
          "Esta resposta decide qual dos materiais é enviado.",
          "This answer decides which material is sent.",
        ),
        Q(
          w("O que queres resolver primeiro?", "What do you want to solve first?"),
          [
            O(w("Não sei por onde começar", "I do not know where to start"), "compass", 1, "plan"),
            O(
              w("Perco tempo com tarefas repetidas", "I lose time on repeat work"),
              "tools",
              1,
              "tools",
            ),
          ],
          { name: "goal", ...CARDS },
        ),
      );
      const since = S(
        w("O contexto", "The context"),
        w("Serve para segmentar depois, no envio.", "Useful later, when you segment the sending."),
        Q(
          w("Há quanto tempo andas nisto?", "How long have you been at this?"),
          [
            O(w("Menos de um ano", "Under a year"), "plant"),
            O(w("Um a três anos", "One to three years"), "growth"),
            O(w("Mais de três anos", "Over three years"), "trophy"),
          ],
          { name: "time", ...CARDS },
        ),
      );
      const form = S(
        w("Para onde enviamos", "Where we send it"),
        w(
          "Pede só o que vais usar para enviar. Cada campo a mais perde gente.",
          "Ask only what you need to send it. Every extra field loses people.",
        ),
        H(w("Para onde enviamos?", "Where should we send it?")),
        P("{{profileText}}"),
        B("form"),
        GO(w("Quero o guia", "Send me the guide"), { event: "Lead" }),
      );
      const thanks = S(
        w("Entrega", "Delivery"),
        w(
          "Põe aqui o link do material, ou diz em quanto tempo chega ao e-mail.",
          "Put the link to the material here, or say how long until it arrives by e-mail.",
        ),
        PIC("gift"),
        H(w("Está a caminho", "It is on its way")),
        P(
          w(
            "Vê a tua caixa de entrada nos próximos minutos. Se não chegar, procura no spam.",
            "Check your inbox in the next few minutes. If it does not arrive, look in spam.",
          ),
        ),
      );
      count([
        ["lead", "Lead", null],
        ["complete", "CompleteRegistration", null],
      ]);
      return done(start, goal, since, form, thanks);
    },
  );

  // --------------------------------------------------------------- produto digital
  registerTemplate(
    meta(
      "digital",
      "sell",
      ["Produto digital", "Digital product"],
      [
        "Qualifica, mostra o vídeo e abre a oferta na hora certa.",
        "Qualifies, plays the video and opens the offer at the right moment.",
      ],
      [
        "O botão de compra só aparece depois do vídeo, e o preço só depois de a pessoa dizer o que procura. Quem chega à oferta já sabe porque está ali.",
        "The buy button appears only after the video, and the price only after people say what they are after. Whoever reaches the offer knows why they are there.",
      ],
    ),
    (k: Kit) => {
      const { f, w, H, P, Q, O, GO, S, B, LOAD, LIST, CARDS, theme, profiles, count, done } = k;
      f["name"] = w("O curso é para ti?", "Is this course for you?");
      (f["settings"] as Record<string, unknown>)["description"] = w(
        "Vê o vídeo e descobre se faz sentido para o teu caso.",
        "Watch the video and find out whether it fits your case.",
      );
      theme("#b3245c");
      profiles(
        [
          "ready",
          w("Pronto para avançar", "Ready to move"),
          w(
            "Já tentaste sozinho e sabes onde dói. É o momento certo para um método.",
            "You have tried alone and know where it hurts. This is the right moment for a method.",
          ),
        ],
        [
          "curious",
          w("A explorar", "Exploring"),
          w(
            "Ainda estás a ver se vale a pena. Começa pelo material gratuito e decide depois.",
            "You are still weighing it up. Start with the free material and decide later.",
          ),
        ],
      );
      const start = S(
        w("Vídeo de abertura", "Opening video"),
        w(
          "Põe o teu link do YouTube no bloco de vídeo e escolhe aos quantos segundos o botão aparece.",
          "Put your YouTube link in the video block and choose when the button appears.",
        ),
        H(w("O curso é para ti?", "Is this course for you?")),
        P(
          w(
            "Vê até ao fim e responde a duas perguntas.",
            "Watch to the end and answer two questions.",
          ),
        ),
        B("video", {
          gate: true,
          unlock: 60,
          waitText: w("O botão aparece durante o vídeo.", "The button appears during the video."),
        }),
        GO(w("Continuar", "Continue")),
      );
      const tried = S(
        w("O que já tentaste", "What you have tried"),
        w(
          "Separa quem está pronto de quem ainda anda a ver.",
          "Separates who is ready from who is still looking.",
        ),
        Q(
          w("Já tentaste resolver isto sozinho?", "Have you tried to solve this on your own?"),
          [
            O(w("Sim, e não consegui", "Yes, and it did not work"), "thinking", 2, "ready"),
            O(w("Ainda não tentei", "Not yet"), "idea", 1, "curious"),
          ],
          { name: "tried", ...CARDS },
        ),
      );
      const time = S(
        w("Tempo disponível", "Time available"),
        w(
          "Quem não tem tempo compra e não usa. Vale a pena saber.",
          "People with no time buy and never use it. Worth knowing.",
        ),
        Q(
          w("Quanto tempo tens por semana?", "How much time do you have each week?"),
          [
            O(w("Menos de duas horas", "Under two hours"), "clock", 1),
            O(w("Duas a cinco horas", "Two to five hours"), "watch", 2),
            O(w("Mais de cinco horas", "Over five hours"), "dumbbell", 3),
          ],
          { name: "time", ...CARDS },
        ),
      );
      // `LOAD` já devolve a etapa inteira, com a sua própria nota para o dono.
      const checking = LOAD([
        w("A ver o que respondeste", "Looking at your answers"),
        w("A ver se faz sentido para ti", "Checking whether it fits you"),
        w("A preparar a oferta", "Preparing the offer"),
      ]);
      const offer = S(
        w("A oferta", "The offer"),
        w(
          "Preenche o preço e o link de pagamento antes de publicares.",
          "Fill in the price and the payment link before publishing.",
        ),
        H("{{profile}}"),
        P("{{profileText}}"),
        B("price", {
          ribbon: w("Inscrições abertas", "Enrolment open"),
          title: w("Acesso completo", "Full access"),
          note: w("Pagamento único", "One-off payment"),
        }),
        LIST(
          w("O que vais conseguir fazer", "What you will be able to do"),
          w("Quanto tempo leva", "How long it takes"),
          w("O que está incluído", "What is included"),
        ),
        B("faq"),
        GO(w("Quero entrar →", "I want in →"), { event: "InitiateCheckout" }),
      );
      count([
        ["click", "InitiateCheckout", null],
        ["complete", "ViewContent", null],
      ]);
      return done(start, tried, time, checking, offer);
    },
  );
}
