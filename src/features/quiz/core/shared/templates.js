// Original starting points by category. Texts are neutral examples that the user rewrites: prices are placeholders,
// WhatsApp numbers are empty on purpose (publishing asks for them) and there are no invented testimonials or results.
import { newFunnel, newStep, newBlock, migrate } from "./schema.js";
import {
  uid,
  newState,
  goTo,
  resolveNext,
  visibleBlocks,
  computeVars,
  isChoice,
  isNumber,
} from "./engine.js";
import { SHOP_TEMPLATES, shopTemplate } from "./shop-templates.js";
import { cartOf, makeOrder, orderNumber, splitList } from "./shop.js";
import { autoLayout, progress } from "./flow.js";

export const CATEGORY_ORDER = [
  "sell",
  "shop",
  "service",
  "import",
  "capture",
  "community",
  "feedback",
  "blank",
];
const T = (id, cat, name, about, why) => ({ id, cat, name, about, why });
export const TEMPLATES = [
  ...SHOP_TEMPLATES.filter((x) => x.cat === "shop"),
  T(
    "diagnosis",
    "sell",
    ["Diagnóstico de vendas", "Sales diagnosis"],
    [
      "Descobre o travão do negócio e oferece uma sessão.",
      "Finds what holds a business back and offers a session.",
    ],
    [
      "A pessoa recebe um diagnóstico com as palavras dela antes de ver o preço. A oferta parece a continuação da conversa.",
      "People get a diagnosis in their own words before seeing a price. The offer feels like the next line of the chat.",
    ],
  ),
  T(
    "course",
    "sell",
    ["Vender um curso", "Sell a course"],
    [
      "Género, objetivo e tempo livre levam ao plano certo.",
      "Gender, goal and free time lead to the right plan.",
    ],
    [
      "As primeiras escolhas têm imagem e respondem-se num segundo. Quem começa tende a continuar.",
      "The first choices have pictures and take one second. People who start tend to go on.",
    ],
  ),
  T(
    "vsl",
    "sell",
    ["Vídeo de vendas com quiz", "Sales video with quiz"],
    [
      "Três perguntas antes da VSL e botão que aparece na hora certa.",
      "Three questions before the video, and a button that appears on time.",
    ],
    [
      "As perguntas criam interesse no vídeo. O botão só aparece depois de a proposta ser explicada.",
      "The questions build interest in the video. The button shows only after the offer was explained.",
    ],
  ),
  T(
    "recommend",
    "shop",
    ["Recomendar o produto certo", "Recommend the right product"],
    ["Pontos decidem entre dois produtos.", "Points decide between two products."],
    [
      "Escolher por alguém reduz a dúvida. Uma só recomendação vende melhor do que uma lista longa.",
      "Choosing for someone removes doubt. One recommendation beats a long list.",
    ],
  ),
  T(
    "beauty",
    "shop",
    ["Rotina de beleza", "Beauty routine"],
    ["Tipo de pele e objetivo levam a um conjunto.", "Skin type and goal lead to a set."],
    [
      "O conjunto nasce das respostas, por isso o cliente percebe porque precisa de cada produto.",
      "The set comes from the answers, so customers see why they need each product.",
    ],
  ),
  T(
    "fashion",
    "shop",
    ["Descobre o teu estilo", "Find your style"],
    ["Perfil de estilo com sugestões e conversa.", "Style profile with suggestions and a chat."],
    [
      "Resultados sobre a própria pessoa são os que mais se partilham.",
      "Results about oneself are the ones people share.",
    ],
  ),
  T(
    "estate",
    "service",
    ["Encontrar imóvel", "Find a property"],
    ["Comprar ou arrendar, zona, orçamento e contacto.", "Buy or rent, area, budget and contact."],
    [
      "O agente recebe o pedido completo e já sabe o que mostrar na primeira conversa.",
      "The agent gets the full request and knows what to show in the first chat.",
    ],
  ),
  ...SHOP_TEMPLATES.filter((x) => x.cat === "service"),
  T(
    "quote",
    "service",
    ["Pedido de orçamento", "Request a quote"],
    ["Estimativa calculada a partir das respostas.", "An estimate worked out from the answers."],
    [
      "Um valor de partida afasta curiosos e traz pessoas com intenção real.",
      "A starting price filters the curious and brings people who mean it.",
    ],
  ),
  T(
    "booking",
    "service",
    ["Marcar atendimento", "Book an appointment"],
    [
      "Serviço, dia preferido e marcação por WhatsApp.",
      "Service, preferred day and booking by WhatsApp.",
    ],
    [
      "A mensagem chega escrita com o serviço e o horário. Basta confirmar.",
      "The message arrives with the service and time already written. You just confirm.",
    ],
  ),
  T(
    "import",
    "import",
    ["O que deves importar?", "What should you import?"],
    [
      "Capital, experiência e nicho dão um perfil de importador.",
      "Capital, experience and niche give an importer profile.",
    ],
    [
      "Quem quer importar tem medo de errar. Um plano por perfil baixa esse medo e abre a porta à mentoria.",
      "New importers fear mistakes. A plan per profile lowers that fear and opens the door to mentoring.",
    ],
  ),
  T(
    "shopper",
    "import",
    ["Pedido de compra no exterior", "Personal shopping request"],
    ["País, tipo de produto, quantidade e link.", "Country, product type, quantity and link."],
    [
      "Recolhe tudo o que precisas para dar preço, sem dez mensagens de ida e volta.",
      "Collects all you need to quote, without ten messages back and forth.",
    ],
  ),
  T(
    "bridge",
    "capture",
    ["Convite para grupo", "Group invitation"],
    ["Uma página, uma promessa, um botão.", "One page, one promise, one button."],
    [
      "Sem menus nem distrações, só há uma coisa a fazer.",
      "No menus or distractions: there is one thing to do.",
    ],
  ),
  T(
    "event",
    "capture",
    ["Inscrição em evento", "Event sign-up"],
    ["Interesse, forma de participar e inscrição.", "Interest, way to join and sign-up."],
    [
      "Perguntar o que a pessoa quer ouvir aumenta a presença e ajuda a preparar o conteúdo.",
      "Asking what people want to hear raises attendance and helps you prepare.",
    ],
  ),
  T(
    "coupon",
    "capture",
    ["Cupão por resposta", "Coupon for an answer"],
    ["Duas perguntas rápidas em troca de um cupão.", "Two quick questions for a coupon."],
    [
      "A troca é clara: a pessoa dá uma resposta e recebe algo já.",
      "The trade is clear: people give an answer and get something now.",
    ],
  ),
  T(
    "ministry",
    "community",
    ["Encontra o teu lugar na igreja", "Find your place in church"],
    [
      "Dons e disponibilidade levam a uma área de serviço.",
      "Gifts and free time lead to an area of service.",
    ],
    [
      "Muita gente quer ajudar e não sabe onde. O quiz dá um primeiro passo e um nome a quem ligar.",
      "Many want to help and do not know where. The quiz gives a first step and someone to call.",
    ],
  ),
  T(
    "satisfaction",
    "feedback",
    ["Satisfação do cliente", "Customer satisfaction"],
    [
      "Quem gostou recomenda, quem não gostou fala contigo.",
      "Happy people recommend, unhappy ones talk to you.",
    ],
    [
      "Ouvir primeiro quem ficou insatisfeito resolve o problema em privado e salva o cliente.",
      "Hearing unhappy customers first solves the problem in private and keeps them.",
    ],
  ),
  T(
    "vslquiz",
    "sell",
    ["VSL que abre o quiz", "Video first, then the quiz"],
    [
      "Começa com o vídeo. O botão surge no tempo que marcares e leva às perguntas.",
      "Starts with the video. The button shows at the time you set and leads to the questions.",
    ],
    [
      "O vídeo cria a ligação, o quiz personaliza e a oferta fecha. Quem espera pelo botão já ouviu o essencial.",
      "The video builds the bond, the quiz makes it personal and the offer closes. Whoever waits for the button has heard the main point.",
    ],
  ),
  T(
    "creator",
    "sell",
    ["Crescer nas redes sociais", "Grow on social media"],
    [
      "Para quem vende gestão de redes, mentoria ou conteúdo.",
      "For people selling social media services, mentoring or content.",
    ],
    [
      "Cada pergunta mostra um número que falta melhorar. O pedido de ajuda surge como passo lógico.",
      "Each question shows a number to improve. Asking for help becomes the logical step.",
    ],
  ),
  T(
    "ebook",
    "sell",
    ["Vender um e-book", "Sell an e-book"],
    [
      "Teste de preparação com nível e livro como resposta.",
      "A readiness test with a level, and the book as the answer.",
    ],
    [
      "O nível dá uma imagem do ponto de partida. O livro aparece como caminho para subir.",
      "The level gives a picture of the starting point. The book is the way up.",
    ],
  ),
  T(
    "rights",
    "service",
    ["Tenho direito?", "Am I entitled?"],
    [
      "Contacto primeiro e perguntas de sim ou não para advogados e consultores.",
      "Contact first, then yes or no questions, for lawyers and advisers.",
    ],
    [
      "Pede o contacto no início porque quem procura ajuda séria quer ser ouvido. As respostas chegam organizadas ao escritório.",
      "It asks for the contact first because people with a real case want to be heard. The office gets organised answers.",
    ],
  ),
  T(
    "retire",
    "service",
    ["Simulador de reforma", "Retirement check"],
    [
      "Idade em imagens, anos de trabalho e documentos.",
      "Age in pictures, years of work and documents.",
    ],
    [
      "Divide um assunto pesado em passos pequenos. Uma nota curta explica porque cada pergunta conta.",
      "Splits a heavy subject into small steps. A short note explains why each question matters.",
    ],
  ),
  T(
    "reading",
    "community",
    ["Plano de leitura da Bíblia", "Bible reading plan"],
    [
      "Uma história curta, três perguntas e um plano.",
      "A short story, three questions and a plan.",
    ],
    [
      "A pessoa reconhece-se na história antes de responder. O texto aparece linha a linha, como uma conversa.",
      "People see themselves in the story before answering. The text appears line by line, like a chat.",
    ],
  ),
  T(
    "blank",
    "blank",
    ["Começar do zero", "Start from scratch"],
    ["Uma etapa vazia para montares à tua maneira.", "One empty step to build your way."],
    [
      "Bom para quando já tens as perguntas escritas.",
      "Good when your questions are already written.",
    ],
  ),
];
// --- Extension point, added by this host. Lets the app add its own starting points with
// the same helpers the built-in ones use. Keep EXTRA, registerTemplate and the dispatch
// inside fromTemplate if a newer version of the skill replaces this folder.
const EXTRA = new Map();
export function registerTemplate(meta, build) {
  if (TEMPLATES.some((x) => x.id === meta.id)) return;
  TEMPLATES.push(meta);
  EXTRA.set(meta.id, build);
}
// --- end of extension point ---
export const templateName = (id, lang) =>
  TEMPLATES.find((x) => x.id === id).name[lang === "pt" ? 0 : 1];

export function fromTemplate(id, t) {
  const pt = t.lang === "pt",
    w = (a, b = a) => (pt ? a : b),
    f = newFunnel(t, templateName(id, t.lang));
  if (id === "blank") return autoLayout(f);
  const B = (type, props = {}, more = {}) => {
    const b = newBlock(type, t);
    Object.assign(b.props, props);
    return Object.assign(b, more);
  };
  const S = (title, note, ...blocks) => Object.assign(newStep(t, title, blocks), { note });
  const O = (label, art = "", points = 0, profile = "", more = {}) => ({
    id: uid("o"),
    label,
    value: "",
    emoji: "",
    image: art && "art:" + art,
    points,
    profile,
    target: null,
    ...more,
  });
  const H = (text, size = "l") => B("heading", { text, size }),
    P = (text, align = "center", size = "m") => B("text", { text, align, size }),
    PIC = (art, alt = "") => B("image", { src: "art:" + art, alt });
  const Q = (question, options, more = {}) =>
      B("choice", { question, options, marker: false, ...more }),
    CARDS = { layout: "cards" },
    GRID = { layout: "grid" };
  const GO = (text, more = {}) => B("button", { ...(text ? { text } : {}), ...more }),
    WA = (text, message, event = "Contact") =>
      GO(text, {
        event,
        effect: "pulse",
        look: "relief",
        target: { type: "whatsapp", phone: "", message },
      }),
    LINK = (text, event) =>
      GO(text, {
        event,
        effect: "pulse",
        look: "relief",
        target: { type: "url", url: "", newTab: false, sidParam: "" },
      });
  const VSL = (unlock, waitText = "") =>
      B("video", { gate: true, unlock, waitText, autoplay: true }),
    FX = (block, effect) => {
      block.props.effect = effect;
      return block;
    },
    YESNO = (question, name, points = 10) =>
      Q(
        question,
        [
          O(w("Sim", "Yes"), "thumbs", points),
          O(w("Não", "No"), "neutral", 0),
          O(w("Não tenho a certeza", "Not sure"), "thinking", points / 2),
        ],
        { name },
      );
  const LIST = (...x) => B("benefits", { items: x.map((text) => ({ id: uid("i"), text })) });
  const LOAD = (items, more = {}) =>
    S(
      w("Análise", "Analysis"),
      w(
        "Dá peso ao resultado. Entre 4 e 6 segundos chega.",
        "Gives weight to the result. 4 to 6 seconds is enough.",
      ),
      B("loading", {
        ...(items ? { items: items.map((text) => ({ id: uid("i"), text })) } : {}),
        ...more,
      }),
    );
  const FORM = (title, sub, button) =>
    S(
      w("Contacto", "Contact"),
      w(
        "Pede só o que vais usar. Cada campo a mais afasta pessoas.",
        "Ask only for what you will use. Every extra field loses people.",
      ),
      H(title),
      P(sub),
      B("form"),
      GO(button),
    );
  const to = (s) => ({ type: "step", id: s.id }),
    when = (key, op, value, s) => ({
      id: uid("r"),
      rule: { match: "all", when: [{ var: key, op, value: String(value) }] },
      target: to(s),
    });
  const theme = (primary, more = {}) => Object.assign(f.theme, { primary, ...more });
  const profiles = (...l) => {
    f.profiles = l.map(([pid, name, text]) => ({ id: pid, name, text }));
  };
  const count = (list) => {
    f.settings.events = list.map(([m, event, s]) => ({
      id: uid("e"),
      when: m,
      stepId: s?.id || "",
      event,
      value: "",
      currency: "",
    }));
  };
  const done = (...steps) => {
    f.settings.title = f.name;
    f.steps = steps;
    f.startId = steps[0].id;
    steps.at(-1).last = true;
    return autoLayout(f);
  };
  const noteStart = w(
      "Promessa clara e tempo estimado. É a página que decide se a pessoa começa.",
      "A clear promise and the time it takes. This page decides if people start.",
    ),
    noteEasy = w(
      "Primeira pergunta fácil, com imagem. Serve para criar o hábito de tocar.",
      "An easy first question, with pictures. It builds the habit of tapping.",
    ),
    noteOffer = w(
      "Repete o que a pessoa respondeu e mostra um só próximo passo.",
      "Repeat what the person answered and show a single next step.",
    );
  const gender = (more = {}) =>
    Q(
      w("Como te identificas?", "How do you identify?"),
      [
        O(w("Homem", "Man"), "man-30", 0, "", more.m),
        O(w("Mulher", "Woman"), "woman-30", 0, "", more.w),
      ],
      { name: "gender", ...CARDS },
    );
  const age = (g = "woman") =>
    Q(
      w("Qual é a tua idade?", "How old are you?"),
      [
        ["18–29", 20],
        ["30–39", 30],
        ["40–59", 40],
        ["60+", 60],
      ].map(([l, n]) => O(l, `${g}-${n}`)),
      { name: "age", ...CARDS },
    );

  // Extension point, added by this host: the app's own starting points, same helpers.
  const extra = EXTRA.get(id);
  if (extra)
    return extra({
      f,
      w,
      B,
      S,
      O,
      H,
      P,
      PIC,
      Q,
      GO,
      WA,
      LIST,
      LOAD,
      FX,
      CARDS,
      YESNO,
      theme,
      to,
      when,
      count,
      profiles,
      done,
    });
  if (SHOP_TEMPLATES.some((x) => x.id === id))
    return shopTemplate(id, {
      f,
      w,
      B,
      S,
      O,
      H,
      P,
      PIC,
      Q,
      GO,
      WA,
      LIST,
      LOAD,
      FX,
      CARDS,
      theme,
      to,
      count,
      done,
      YESNO,
    });
  switch (id) {
    case "diagnosis": {
      f.name = w("O que trava as tuas vendas?", "What is holding your sales back?");
      f.settings.description = w(
        "Responde a quatro perguntas e descobre onde estás a perder clientes.",
        "Answer four questions and find out where you lose customers.",
      );
      profiles(
        [
          "attract",
          w("Falta de público", "Not enough audience"),
          w(
            "Tens uma boa oferta, mas pouca gente a vê. O primeiro passo é trazer visitas certas todos os dias.",
            "Your offer is good but few people see it. The first step is bringing the right visitors every day.",
          ),
        ],
        [
          "convert",
          w("Conversas que não fecham", "Chats that do not close"),
          w(
            "As pessoas chegam e perguntam, mas não compram. O primeiro passo é melhorar a oferta e a resposta.",
            "People arrive and ask, but do not buy. The first step is a better offer and better replies.",
          ),
        ],
        [
          "repeat",
          w("Clientes que não voltam", "Customers who do not return"),
          w(
            "Vendes uma vez e recomeças do zero. O primeiro passo é ter um plano para vender de novo a quem já comprou.",
            "You sell once and start again from zero. The first step is a plan to sell again to past buyers.",
          ),
        ],
      );
      const kind = S(
        w("Tipo de negócio", "Kind of business"),
        noteEasy,
        Q(
          w("O que vendes?", "What do you sell?"),
          [
            O(w("Produtos", "Products"), "box"),
            O(w("Serviços", "Services"), "tools"),
            O(w("Cursos", "Courses"), "diploma"),
            O(w("Ainda nada", "Nothing yet"), "plant"),
          ],
          { name: "business", ...CARDS },
        ),
      );
      const beginner = S(
        w("Quem está a começar", "Just starting"),
        w(
          "Caminho só para quem ainda não vende. Assim ninguém se sente no sítio errado.",
          "A path only for people who do not sell yet, so nobody feels out of place.",
        ),
        PIC("rocket"),
        H(w("Boa altura para começar bem", "A good time to start well")),
        B("alert", {
          tone: "success",
          text: w(
            "Quem escolhe o público **antes** do produto evita muito dinheiro parado em stock.",
            "Choosing the audience **before** the product avoids money stuck in stock.",
          ),
        }),
        GO(),
      );
      const pain = S(
        w("Maior dificuldade", "Biggest difficulty"),
        w(
          "Escreve as respostas como o cliente fala, não como tu explicas.",
          "Write answers the way customers talk, not the way you explain.",
        ),
        Q(
          w("Qual destas frases é mais tua?", "Which of these sounds most like you?"),
          [
            O(
              w("Quase ninguém vê o que publico", "Hardly anyone sees my posts"),
              "megaphone",
              10,
              "attract",
            ),
            O(
              w("Perguntam o preço e desaparecem", "They ask the price and vanish"),
              "chat",
              20,
              "convert",
            ),
            O(
              w("Compram uma vez e não voltam", "They buy once and never return"),
              "bag",
              30,
              "repeat",
            ),
          ],
          { name: "pain" },
        ),
      );
      const tried = S(
        w("O que já tentaste", "What you tried"),
        w(
          "Mostra que conheces o caminho e afina o perfil.",
          "Shows you know the road, and refines the profile.",
        ),
        Q(
          w("O que já experimentaste?", "What have you tried?"),
          [
            O(w("Anúncios pagos", "Paid ads"), "target", 10, "convert"),
            O(w("Publicar todos os dias", "Posting every day"), "phone", 5, "attract"),
            O(w("Listas de WhatsApp", "WhatsApp lists"), "mail", 10, "repeat"),
            O(w("Nada disto", "None of these"), "thinking"),
          ],
          {
            help: w("Podes escolher mais do que uma", "You can choose more than one"),
            name: "tried",
            multiple: true,
            marker: true,
          },
        ),
        GO(),
      );
      const result = S(
        w("Resultado e oferta", "Result and offer"),
        noteOffer,
        H(
          w(
            "{{name|Olá}}, o teu travão é: **{{profile|por definir}}**",
            "{{name|Hello}}, what holds you back: **{{profile|to be defined}}**",
          ),
        ),
        B("chart", {
          left: w("A começar", "Starting"),
          right: w("A vender todos os dias", "Selling every day"),
        }),
        P("{{profileText}}", "left"),
        B("price", {
          title: w("Sessão de plano de vendas", "Sales plan session"),
          price: "25.000",
          note: w("45 minutos por videochamada", "45 minutes by video call"),
        }),
        WA(
          w("Quero o meu plano", "I want my plan"),
          w(
            'Olá! Fiz o diagnóstico e deu "{{profile}}". Quero saber mais.',
            'Hi! My diagnosis was "{{profile}}". I want to know more.',
          ),
        ),
      );
      kind.blocks[0].props.options[3].target = to(beginner);
      kind.next = to(pain);
      beginner.next = to(pain);
      return done(
        S(
          w("Boas-vindas", "Welcome"),
          noteStart,
          H(
            w("O que está a **travar as tuas vendas?**", "What is **holding your sales back?**"),
            "xl",
          ),
          P(
            w(
              "Responde a quatro perguntas rápidas e recebe um diagnóstico feito para o teu negócio.",
              "Answer four quick questions and get a diagnosis made for your business.",
            ),
          ),
          PIC("growth"),
          GO(w("Começar o diagnóstico", "Start the diagnosis")),
          P(w("Demora menos de 1 minuto", "Takes under 1 minute"), "center", "s"),
        ),
        kind,
        beginner,
        pain,
        tried,
        LOAD(),
        FORM(
          w("O teu diagnóstico está pronto", "Your diagnosis is ready"),
          w("Para onde enviamos o plano completo?", "Where should we send the full plan?"),
          w("Ver o meu resultado", "See my result"),
        ),
        result,
      );
    }
    case "course": {
      theme("#6d28d9");
      const womenAge = S(
          w("Idade (mulher)", "Age (woman)"),
          w(
            "As pessoas veem-se nas imagens. Podes trocar o tom de pele na biblioteca.",
            "People see themselves in the pictures. You can change the skin tone in the library.",
          ),
          age("woman"),
        ),
        menAge = S(w("Idade (homem)", "Age (man)"), "", age("man"));
      const g = S(
        w("Género", "Gender"),
        w(
          "Cada resposta leva a imagens diferentes na etapa seguinte.",
          "Each answer leads to different pictures in the next step.",
        ),
        H(w("Qual é o melhor plano de estudo para ti?", "Which study plan suits you best?")),
        gender({ m: { target: to(menAge) }, w: { target: to(womenAge) } }),
      );
      const goal = S(
        w("Objetivo", "Goal"),
        w(
          "O objetivo escolhido volta a aparecer na oferta.",
          "The chosen goal shows again in the offer.",
        ),
        Q(
          w("O que queres conseguir?", "What do you want to achieve?"),
          [
            O(w("Ganhar uma renda extra", "Earn extra income"), "coins"),
            O(w("Mudar de profissão", "Change career"), "suitcase"),
            O(w("Crescer no trabalho", "Grow at work"), "trophy"),
          ],
          { name: "goal" },
        ),
      );
      womenAge.next = to(goal);
      menAge.next = to(goal);
      return done(
        g,
        womenAge,
        menAge,
        goal,
        S(
          w("Tempo", "Time"),
          w(
            'Adaptar o plano ao tempo da pessoa responde à objeção "não tenho tempo".',
            'Fitting the plan to their time answers "I have no time".',
          ),
          Q(
            w("Quanto tempo tens por dia?", "How much time do you have a day?"),
            [
              O(w("15 minutos", "15 minutes"), "clock"),
              O(w("30 minutos", "30 minutes"), "coffee"),
              O(w("1 hora ou mais", "1 hour or more"), "calendar"),
            ],
            { name: "time" },
          ),
        ),
        LOAD(
          [
            w("A organizar as aulas", "Arranging the lessons"),
            w("A ajustar ao teu tempo", "Fitting your time"),
            w("A montar o teu plano", "Building your plan"),
          ],
          { style: "ring", check: "brand" },
        ),
        S(
          w("Plano e oferta", "Plan and offer"),
          noteOffer,
          H(w("O teu plano: **{{time}} por dia**", "Your plan: **{{time}} a day**")),
          P(w("Feito para quem quer: {{goal}}.", "Made for people who want to: {{goal}}.")),
          PIC("work-student"),
          LIST(
            w("Aulas curtas, do zero", "Short lessons, from zero"),
            w("Exercícios com correção", "Exercises with feedback"),
            w("Certificado no fim", "Certificate at the end"),
          ),
          B("price", { title: w("Nome do teu curso", "Your course name"), price: "35.000" }),
          LINK(w("Começar agora", "Start now"), "InitiateCheckout"),
          B("faq", {
            items: [
              {
                id: uid("i"),
                q: w("Preciso de experiência?", "Do I need experience?"),
                a: w("Não. Começamos do início.", "No. We start from the beginning."),
              },
              {
                id: uid("i"),
                q: w("Durante quanto tempo tenho acesso?", "How long do I have access?"),
                a: w("Escreve aqui a tua condição real.", "Write your real condition here."),
              },
            ],
          }),
        ),
      );
    }
    case "vsl": {
      theme("#c2261c");
      return done(
        S(
          w("Situação", "Situation"),
          noteEasy,
          H(w("Antes do vídeo, responde a 3 perguntas", "Before the video, answer 3 questions")),
          Q(
            w("Como te sentes com os teus resultados?", "How do you feel about your results?"),
            [
              O(w("Nada satisfeito", "Not happy"), "sad"),
              O(w("Mais ou menos", "So-so"), "neutral"),
              O(w("Bem, mas quero mais", "Good, but I want more"), "happy"),
            ],
            { name: "feeling" },
          ),
        ),
        S(
          w("Tentativas", "Attempts"),
          w(
            "Quem já tentou precisa de saber porque desta vez é diferente. Fala disso no vídeo.",
            "People who tried before need to know why this time is different. Cover it in the video.",
          ),
          Q(
            w("Já tentaste resolver isto antes?", "Have you tried to solve this before?"),
            [
              O(w("Sim, várias vezes", "Yes, many times"), "tools"),
              O(w("Uma vez", "Once"), "thinking"),
              O(w("Ainda não", "Not yet"), "plant"),
            ],
            { name: "tried" },
          ),
        ),
        S(
          w("Compromisso", "Commitment"),
          w(
            "Um pequeno sim antes do vídeo ajuda a pessoa a ver até ao fim.",
            "A small yes before the video helps people watch to the end.",
          ),
          Q(
            w(
              "Tens 5 minutos para ver a explicação?",
              "Do you have 5 minutes to watch the explanation?",
            ),
            [
              O(w("Sim, quero ver", "Yes, show me"), "thumbs"),
              O(w("Prefiro ver já o resumo", "I would rather read the summary"), "book"),
            ],
            { name: "ready" },
          ),
        ),
        S(
          w("Vídeo e botão", "Video and button"),
          w(
            "Cola o link da tua VSL e escreve o minuto e o segundo em que o botão aparece.",
            "Paste your video link and type the minute and second when the button appears.",
          ),
          H(w("Vê com som ligado", "Watch with sound on")),
          VSL(
            300,
            w(
              "O próximo passo aparece durante o vídeo.",
              "The next step appears during the video.",
            ),
          ),
          LINK(w("Quero aproveitar", "I want this"), "InitiateCheckout"),
        ),
      );
    }
    case "vslquiz": {
      theme("#12a150", {
        bg: "#0b0d10",
        text: "#f4f6f8",
        surface: "#171b21",
        onPrimary: "#ffffff",
        cards: "relief",
        motion: "zoom",
      });
      return done(
        S(
          w("Vídeo de abertura", "Opening video"),
          w(
            "Cola o link do vídeo. O botão surge ao minuto e segundo que escreveres. Quem já viu não espera outra vez.",
            "Paste the video link. The button shows at the minute and second you type. Returning visitors do not wait again.",
          ),
          FX(
            H(
              w(
                "A promessa principal do teu produto, em ==verde:uma frase==",
                "Your product’s main promise in ==green:one sentence==",
              ),
            ),
            "marker",
          ),
          P(
            w(
              "Vê até ao fim e responde a três perguntas.",
              "Watch to the end and answer three questions.",
            ),
          ),
          VSL(90, w("O botão aparece durante o vídeo.", "The button appears during the video.")),
          GO(w("Quero o meu plano", "I want my plan"), {
            look: "relief",
            effect: "pulse",
            size: "l",
            arrow: true,
          }),
        ),
        S(
          w("Nome", "Name"),
          w(
            "Pedir só o nome é leve e permite falar com a pessoa pelo nome.",
            "Asking only the name is light, and lets you address people by it.",
          ),
          H(w("Como te chamas?", "What is your name?")),
          B("form", {
            consentText: "",
            consentRequired: false,
            fields: [
              {
                id: uid("f"),
                kind: "text",
                name: "name",
                label: w("Nome", "Name"),
                required: true,
              },
            ],
          }),
          GO(),
        ),
        S(
          w("Objetivo", "Goal"),
          "",
          Q(
            w(
              "{{name}}, o que queres resolver primeiro?",
              "{{name}}, what do you want to solve first?",
            ),
            [
              O(w("Objetivo 1", "Goal 1"), "target"),
              O(w("Objetivo 2", "Goal 2"), "growth"),
              O(w("Objetivo 3", "Goal 3"), "heart"),
            ],
            { name: "goal" },
          ),
        ),
        S(
          w("Obstáculo", "Obstacle"),
          "",
          Q(
            w("O que te tem impedido?", "What has been in the way?"),
            [
              O(w("Falta de tempo", "No time"), "clock"),
              O(w("Não sei por onde começar", "I do not know where to start"), "thinking"),
              O(w("Já tentei e desisti", "I tried and gave up"), "sad"),
            ],
            { name: "obstacle" },
          ),
        ),
        LOAD(null, { style: "ring" }),
        S(
          w("Oferta", "Offer"),
          noteOffer,
          H(w("{{name}}, este é o teu caminho", "{{name}}, this is your way")),
          P(w("Para {{goal}}, mesmo com: {{obstacle}}.", "For {{goal}}, even with: {{obstacle}}.")),
          LIST(
            w("O que recebes 1", "What you get 1"),
            w("O que recebes 2", "What you get 2"),
            w("O que recebes 3", "What you get 3"),
          ),
          B("price", { title: w("Nome do produto", "Product name"), price: "30.000" }),
          LINK(w("Quero começar", "I want to start"), "InitiateCheckout"),
        ),
      );
    }
    case "creator":
      return (
        theme("#c026d3", { cards: "shadow", motion: "side" }),
        done(
          S(
            w("Profissão", "Profession"),
            noteEasy,
            PIC("work-support"),
            Q(
              w("O que fazes?", "What do you do?"),
              [
                O(w("Presto serviços", "I provide services"), "tools"),
                O(w("Vendo produtos", "I sell products"), "bag"),
                O(w("Crio conteúdo", "I create content"), "camera"),
              ],
              { name: "role" },
            ),
          ),
          S(
            w("Rede principal", "Main network"),
            w(
              "As imagens das redes estão na biblioteca. Podes trocar pelos ícones oficiais de cada marca.",
              "The network pictures are in the library. You can swap them for each brand’s official icon.",
            ),
            Q(
              w("Onde tens mais seguidores?", "Where do you have most followers?"),
              [
                O("Instagram", "net-instagram"),
                O("TikTok", "net-tiktok"),
                O("Facebook", "net-facebook"),
                O("YouTube", "net-youtube"),
              ],
              { name: "network", ...GRID },
            ),
          ),
          S(
            w("Clientes", "Customers"),
            w(
              "Uma pergunta com números deixa a diferença à vista.",
              "A question with numbers makes the gap visible.",
            ),
            Q(
              w(
                "Quantos clientes chegam por lá, por mês?",
                "How many customers come from there each month?",
              ),
              [
                O(w("Nenhum", "None"), "sad", 5),
                O(w("1 a 3", "1 to 3"), "neutral", 15),
                O(w("4 a 10", "4 to 10"), "happy", 30),
                O(w("Mais de 10", "Over 10"), "trophy", 40),
              ],
              { name: "customers" },
            ),
          ),
          S(
            w("Crescimento", "Growth"),
            "",
            Q(
              w("O teu perfil cresce com frequência?", "Does your profile grow often?"),
              [
                O(w("Quase nada", "Hardly"), "neutral", 5),
                O(w("Devagar", "Slowly"), "plant", 15),
                O(w("Todas as semanas", "Every week"), "growth", 30),
              ],
              { name: "growth" },
            ),
          ),
          LOAD(),
          FORM(
            w("O teu diagnóstico está pronto", "Your diagnosis is ready"),
            w("Diz-nos para onde enviar.", "Tell us where to send it."),
            w("Ver resultado", "See result"),
          ),
          S(
            w("Resultado", "Result"),
            noteOffer,
            H(
              w(
                "{{name}}, o teu perfil está em **{{scorePercent}}%**",
                "{{name}}, your profile is at **{{scorePercent}}%**",
              ),
            ),
            B("level", {
              title: w("Capacidade de atrair clientes", "Ability to attract customers"),
              low: w("A começar", "Starting"),
              high: w("A vender", "Selling"),
            }),
            P(w("Trabalhamos primeiro no {{network}}.", "We work on {{network}} first.")),
            WA(
              w("Quero crescer", "I want to grow"),
              w(
                "Olá! {{role}}, uso {{network}} e chegam {{customers}} clientes por mês. Quero crescer.",
                "Hi! {{role}}, I use {{network}} and get {{customers}} customers a month. I want to grow.",
              ),
            ),
            B("social", {
              title: w("Segue o nosso trabalho", "Follow our work"),
              items: ["instagram", "youtube"].map((network) => ({
                id: uid("i"),
                network,
                link: "",
                badge: "",
              })),
            }),
          ),
        )
      );
    case "ebook":
      return (
        theme("#0f8f6b", { font: "serif" }),
        done(
          S(
            w("Primeira resposta", "First answer"),
            w(
              "A primeira pergunta já está na capa. Quem responde já começou.",
              "The first question is on the cover. Whoever answers has already started.",
            ),
            PIC("couple"),
            H(
              w(
                "Estás preparada para um relacionamento saudável?",
                "Are you ready for a healthy relationship?",
              ),
            ),
            P(w("Descobre o teu nível em 1 minuto.", "Find your level in 1 minute.")),
            Q(
              "",
              [
                O(w("Totalmente preparada", "Fully ready"), "happy", 30),
                O(w("Quase lá", "Almost there"), "thumbs", 20),
                O(w("Preciso de refletir", "I need to think"), "thinking", 10),
                O(w("Não sei", "I do not know"), "neutral", 5),
              ],
              { name: "ready" },
            ),
          ),
          S(
            w("Hábito", "Habit"),
            "",
            Q(
              w(
                "Com que frequência oras pela tua vida amorosa?",
                "How often do you pray about your love life?",
              ),
              [
                O(w("Todos os dias", "Every day"), "sun", 30),
                O(w("Às vezes", "Sometimes"), "calendar", 15),
                O(w("Quase nunca", "Hardly ever"), "moon", 5),
              ],
              { name: "habit" },
            ),
          ),
          S(
            w("Desejo", "Wish"),
            "",
            Q(
              w("O que mais procuras agora?", "What do you most want now?"),
              [
                O(w("Paz para esperar", "Peace to wait"), "heart"),
                O(w("Clareza para escolher", "Clarity to choose"), "bulb"),
                O(w("Curar o passado", "Heal the past"), "plant"),
              ],
              { name: "wish" },
            ),
          ),
          LOAD(
            [
              w("A ler as tuas respostas", "Reading your answers"),
              w("A medir o teu nível", "Measuring your level"),
              w("A escolher por onde começar", "Choosing where to start"),
            ],
            { check: "brand" },
          ),
          S(
            w("Nível e livro", "Level and book"),
            w(
              "Troca a ilustração pela capa do teu e-book.",
              "Swap the drawing for your book cover.",
            ),
            B("level", {
              title: w("O teu nível de preparação", "Your readiness"),
              low: w("A começar", "Starting"),
              high: w("Preparada", "Ready"),
            }),
            H(w("O teu próximo passo: {{wish}}", "Your next step: {{wish}}")),
            PIC("book"),
            LIST(
              w("Uma leitura curta por dia", "One short reading a day"),
              w("Espaço para escrever", "Room to write"),
              w("Lês no telemóvel ou imprimes", "Read on your phone or print it"),
            ),
            B("price", { title: w("Nome do teu e-book", "Your e-book name"), price: "5.000" }),
            LINK(w("Quero o e-book", "I want the e-book"), "InitiateCheckout"),
          ),
        )
      );
    case "rights":
      return (
        theme("#1f6f4a", { cards: "shadow" }),
        done(
          S(
            w("Contacto e início", "Contact and start"),
            w(
              "Descreve a situação de quem procuras ajudar. Usa o marcador só na parte principal.",
              "Describe the situation of the people you help. Use the marker only on the main part.",
            ),
            FX(
              H(
                w(
                  "Passaste por isto e ==amarelo:não sabes se tens direito==?",
                  "Has this happened and ==yellow:you are not sure you are entitled==?",
                ),
                "xl",
              ),
              "marker",
            ),
            P(
              w(
                "Responde a 4 perguntas e percebe se vale a pena falar com um especialista.",
                "Answer 4 questions and see if it is worth talking to a specialist.",
              ),
            ),
            B("form"),
            GO(w("Começar", "Start"), { arrow: true }),
          ),
          S(
            w("Situação", "Situation"),
            w(
              "Os pontos do sim dizem quanto cada resposta pesa. Ajusta-os ao teu caso.",
              "The points for yes say how much each answer weighs. Adjust them.",
            ),
            YESNO(
              w("Escreve aqui a primeira condição", "Write the first condition here"),
              "condition1",
              30,
            ),
          ),
          S(
            w("Tempo", "Time"),
            "",
            YESNO(w("Aconteceu nos últimos anos?", "Did it happen in recent years?"), "recent", 30),
          ),
          S(
            w("Documentos", "Documents"),
            "",
            YESNO(
              w(
                "Tens algum documento ou mensagem que o prove?",
                "Do you have any document or message that proves it?",
              ),
              "proof",
              20,
            ),
          ),
          S(
            w("Apoio", "Support"),
            "",
            YESNO(
              w("Já falaste com alguém sobre isto?", "Have you talked to anyone about it?"),
              "advice",
              10,
            ),
          ),
          LOAD([
            w("A rever as tuas respostas", "Reviewing your answers"),
            w("A comparar com os critérios", "Comparing with the criteria"),
            w("A preparar o resumo", "Preparing the summary"),
          ]),
          S(
            w("Resumo", "Summary"),
            w(
              "Nunca prometas um resultado. Diz que é uma primeira indicação.",
              "Never promise an outcome. Say it is a first indication.",
            ),
            Object.assign(
              H(
                w(
                  "{{name}}, há sinais de que vale a pena analisar",
                  "{{name}}, there are signs it is worth a look",
                ),
              ),
              { showIf: { match: "all", when: [{ var: "score", op: "gte", value: "45" }] } },
            ),
            Object.assign(
              H(w("{{name}}, faltam elementos para concluir", "{{name}}, more details are needed")),
              { showIf: { match: "all", when: [{ var: "score", op: "lt", value: "45" }] } },
            ),
            B("alert", {
              tone: "info",
              text: w(
                "Isto é uma primeira indicação e não substitui a análise de um profissional.",
                "This is a first indication and does not replace professional advice.",
              ),
            }),
            PIC("work-businesswoman"),
            WA(
              w("Falar com um especialista", "Talk to a specialist"),
              w(
                "Olá, sou {{name}}. Fiz o teste e quero que analisem o meu caso.",
                "Hi, I am {{name}}. I took the test and want my case reviewed.",
              ),
            ),
          ),
        )
      );
    case "retire":
      return (
        theme("#8c1d2c", { font: "serif", bar: "top", logoAlign: "left", cards: "shadow" }),
        done(
          S(
            w("Início", "Start"),
            noteStart,
            P(w("Leva menos de 2 minutos", "Takes under 2 minutes"), "center", "s"),
            H(
              w(
                "Já pensaste **quando te podes reformar?**",
                "Have you thought about **when you can retire?**",
              ),
              "xl",
            ),
            P(
              w(
                "Responde a algumas perguntas e prepara a conversa com um especialista.",
                "Answer a few questions and prepare your talk with a specialist.",
              ),
            ),
            PIC("man-60"),
            GO(w("Vamos começar", "Let us start"), { arrow: true, look: "relief" }),
          ),
          S(
            w("Idade", "Age"),
            w(
              "A nota explica porque perguntas. Isso dá confiança em temas sensíveis.",
              "The note explains why you ask. That builds trust on sensitive subjects.",
            ),
            B("alert", {
              tone: "warning",
              text: w(
                "A idade é uma das informações que definem as regras do teu caso.",
                "Age is one of the facts that set the rules for your case.",
              ),
            }),
            Q(
              w("Qual é a tua idade?", "How old are you?"),
              [
                O(w("Menos de 40", "Under 40"), "woman-30"),
                O("40–49", "man-40"),
                O("50–59", "woman-40"),
                O(w("60 ou mais", "60 or over"), "man-60"),
              ],
              { name: "age", ...CARDS },
            ),
          ),
          S(
            w("Anos de trabalho", "Years of work"),
            "",
            B("slider", {
              question: w("Quantos anos descontaste?", "How many years have you contributed?"),
              min: 0,
              max: 45,
              step: 1,
              start: 15,
              unit: w("anos", "years"),
              name: "years",
              required: true,
            }),
            GO(),
          ),
          S(
            w("Percurso", "Career"),
            "",
            Q(
              w("Como trabalhaste a maior parte do tempo?", "How did you work most of the time?"),
              [
                O(w("Por conta de outrem", "Employed"), "work-businessman"),
                O(w("Por conta própria", "Self-employed"), "work-seller"),
                O(w("Os dois", "Both"), "thumbs"),
              ],
              { name: "career" },
            ),
          ),
          S(
            w("Documentos", "Documents"),
            "",
            YESNO(
              w("Tens o teu histórico de descontos?", "Do you have your contribution record?"),
              "record",
            ),
          ),
          LOAD(),
          FORM(
            w("O teu resumo está pronto", "Your summary is ready"),
            w(
              "Um especialista explica-te os próximos passos.",
              "A specialist will explain the next steps.",
            ),
            w("Ver o meu resumo", "See my summary"),
          ),
          S(
            w("Resumo", "Summary"),
            w(
              "Mostra os dados e não uma conclusão legal. As regras mudam por país.",
              "Show the facts, not a legal conclusion. Rules differ by country.",
            ),
            H(w("{{name}}, eis o teu ponto de partida", "{{name}}, here is your starting point")),
            B("metrics", {
              items: [
                { id: uid("i"), label: w("Idade", "Age"), value: "{{age}}" },
                {
                  id: uid("i"),
                  label: w("Anos de descontos", "Years contributed"),
                  value: "{{years}}",
                },
              ],
            }),
            B("alert", {
              tone: "info",
              text: w(
                "As regras dependem do país e do teu histórico. Confirma sempre com um profissional.",
                "Rules depend on the country and your record. Always confirm with a professional.",
              ),
            }),
            WA(
              w("Falar com um especialista", "Talk to a specialist"),
              w(
                "Olá, sou {{name}}, {{age}} anos, {{years}} anos de descontos. Quero perceber a minha reforma.",
                "Hi, I am {{name}}, age {{age}}, {{years}} years contributed. I want to understand my retirement.",
              ),
              "Schedule",
            ),
          ),
        )
      );
    case "reading":
      return (
        theme("#7a4b1e", { bg: "#fffdf8", font: "serif", motion: "fade" }),
        done(
          S(
            w("Convite", "Invitation"),
            noteStart,
            PIC("bible"),
            H(
              w(
                "E se lesses a Bíblia como **uma só história?**",
                "What if you read the Bible as **one story?**",
              ),
              "xl",
            ),
            P(w("Um plano ao teu ritmo.", "A plan at your pace.")),
            GO(w("Começar", "Start"), { effect: "pulse" }),
          ),
          S(
            w("História", "Story"),
            w(
              'Efeito "Linha a linha". Cada mudança de linha no texto é uma frase que aparece.',
              'The "Line by line" effect. Each new line of the text is a sentence that appears.',
            ),
            H(w("Conheces isto?", "Sound familiar?")),
            FX(
              P(
                w(
                  "Começaste a ler com vontade.\nNos primeiros dias correu bem.\nDepois vieram os nomes difíceis e as listas.\nPerdeste o fio da história.\n**E paraste.**",
                  "You started reading with energy.\nThe first days went well.\nThen came hard names and lists.\nYou lost the thread.\n**And you stopped.**",
                ),
                "left",
                "l",
              ),
              "lines",
            ),
            Object.assign(GO(w("Sim, quero continuar", "Yes, go on"), { look: "relief" }), {
              delay: 3,
            }),
          ),
          S(
            w("Experiência", "Experience"),
            "",
            Q(
              w("Já leste a Bíblia toda?", "Have you read the whole Bible?"),
              [
                O(w("Sim", "Yes"), "trophy"),
                O(w("Comecei e parei", "Started and stopped"), "book"),
                O(w("Ainda não", "Not yet"), "plant"),
              ],
              { name: "read" },
            ),
          ),
          S(
            w("Tempo", "Time"),
            "",
            Q(
              w("Quanto tempo tens por dia?", "How much time do you have a day?"),
              [
                O(w("10 minutos", "10 minutes"), "clock"),
                O(w("20 minutos", "20 minutes"), "coffee"),
                O(w("30 minutos", "30 minutes"), "sun"),
              ],
              { name: "time" },
            ),
          ),
          S(
            w("Com quem", "With whom"),
            "",
            Q(
              w("Preferes ler…", "Would you rather read…"),
              [
                O(w("Só", "Alone"), "woman-3"),
                O(w("Em família", "With family"), "family"),
                O(w("Em grupo", "In a group"), "friends"),
              ],
              { name: "company", ...CARDS },
            ),
          ),
          LOAD(
            [
              w("A dividir as leituras", "Splitting the readings"),
              w("A ajustar ao teu tempo", "Fitting your time"),
              w("A preparar o plano", "Preparing the plan"),
            ],
            { style: "ring", check: "brand" },
          ),
          S(
            w("Plano", "Plan"),
            noteOffer,
            H(w("O teu plano: **{{time}} por dia**", "Your plan: **{{time}} a day**")),
            LIST(
              w("Leituras por ordem dos acontecimentos", "Readings in the order of events"),
              w("Uma pergunta para pensar em cada dia", "One question to think about each day"),
              w("Guia para ler {{company}}", "A guide for reading {{company}}"),
            ),
            WA(
              w("Quero o plano", "I want the plan"),
              w(
                "Paz! Quero o plano de leitura de {{time}} por dia, {{company}}.",
                "Peace! I want the {{time}} a day reading plan, {{company}}.",
              ),
            ),
          ),
        )
      );
    case "recommend": {
      const a = S(
          w("Resultado A", "Result A"),
          noteOffer,
          PIC("plant"),
          H(
            w(
              "O ideal para ti é o **Plano Essencial**",
              "The best fit for you is the **Essential Plan**",
            ),
          ),
          B("price", { title: w("Plano Essencial", "Essential Plan"), price: "15.000" }),
          WA(
            w("Quero este", "I want this one"),
            w(
              "Olá! Fiz o quiz e quero o Plano Essencial.",
              "Hi! I took the quiz and want the Essential Plan.",
            ),
            "InitiateCheckout",
          ),
        ),
        b = S(
          w("Resultado B", "Result B"),
          noteOffer,
          PIC("rocket"),
          H(
            w(
              "O ideal para ti é o **Plano Completo**",
              "The best fit for you is the **Complete Plan**",
            ),
          ),
          B("price", { title: w("Plano Completo", "Complete Plan"), price: "45.000" }),
          WA(
            w("Quero este", "I want this one"),
            w(
              "Olá! Fiz o quiz e quero o Plano Completo.",
              "Hi! I took the quiz and want the Complete Plan.",
            ),
            "InitiateCheckout",
          ),
        );
      const load = LOAD();
      load.note = w(
        "Aqui está a regra: 25 pontos ou mais vai para o Resultado B, senão para o A.",
        "The rule is here: 25 points or more goes to Result B, otherwise A.",
      );
      load.routes = [when("score", "gte", 25, b)];
      load.next = to(a);
      a.last = true;
      return done(
        S(
          w("Objetivo", "Goal"),
          noteEasy,
          Q(
            w("O que procuras?", "What are you looking for?"),
            [O(w("Começar", "To start"), "plant", 5), O(w("Crescer", "To grow"), "growth", 20)],
            { name: "goal", ...CARDS },
          ),
        ),
        S(
          w("Experiência", "Experience"),
          w(
            "Cada resposta vale pontos. Vê-os ao abrir a resposta.",
            "Each answer is worth points. Open an answer to see them.",
          ),
          Q(
            w("Há quanto tempo fazes isto?", "How long have you done this?"),
            [
              O(w("Ainda não comecei", "Not started yet"), "thinking", 0),
              O(w("Menos de um ano", "Under a year"), "clock", 10),
              O(w("Mais de um ano", "Over a year"), "trophy", 20),
            ],
            { name: "experience" },
          ),
        ),
        load,
        a,
        b,
      );
    }
    case "beauty": {
      theme("#b83280", { bg: "#fff8fb", radius: 20, font: "rounded" });
      profiles(
        [
          "hydrate",
          w("Hidratação", "Hydration"),
          w(
            "A tua rotina começa por repor água na pele, de manhã e à noite.",
            "Your routine starts by putting water back into the skin, morning and night.",
          ),
        ],
        [
          "balance",
          w("Equilíbrio", "Balance"),
          w(
            "A tua rotina começa por limpar bem sem secar a pele.",
            "Your routine starts with cleaning well without drying the skin.",
          ),
        ],
      );
      return done(
        S(
          w("Boas-vindas", "Welcome"),
          noteStart,
          PIC("lipstick"),
          H(
            w("Qual é a rotina certa para a tua pele?", "What is the right routine for your skin?"),
            "xl",
          ),
          P(
            w(
              "Três perguntas e montamos o teu conjunto.",
              "Three questions and we build your set.",
            ),
          ),
          GO(w("Descobrir", "Find out")),
        ),
        S(
          w("Tipo de pele", "Skin type"),
          noteEasy,
          Q(
            w("Ao fim do dia, a tua pele fica…", "By the end of the day your skin is…"),
            [
              O(w("Seca", "Dry"), "sun", 10, "hydrate"),
              O(w("Oleosa", "Oily"), "bottle", 10, "balance"),
              O(w("Mista", "Mixed"), "moon", 5, "balance"),
              O(w("Normal"), "happy", 5, "hydrate"),
            ],
            { name: "skin", ...CARDS },
          ),
        ),
        S(w("Idade", "Age"), "", age("woman")),
        S(
          w("Rotina atual", "Current routine"),
          w(
            "Mostra quanto trabalho a pessoa aceita ter. Adapta o conjunto a isso.",
            "Shows how much effort people accept. Fit the set to it.",
          ),
          Q(
            w("Quantos passos tem a tua rotina?", "How many steps are in your routine?"),
            [
              O(w("Nenhum", "None"), "clock"),
              O(w("1 ou 2", "1 or 2"), "bottle"),
              O(w("3 ou mais", "3 or more"), "star"),
            ],
            { name: "routine" },
          ),
        ),
        LOAD(null, { check: "brand" }),
        S(
          w("Conjunto recomendado", "Recommended set"),
          noteOffer,
          H(w("O teu foco: **{{profile|Hidratação}}**", "Your focus: **{{profile|Hydration}}**")),
          P("{{profileText}}"),
          PIC("bottle"),
          LIST(
            w("Produto 1 e para que serve", "Product 1 and what it does"),
            w("Produto 2 e para que serve", "Product 2 and what it does"),
            w("Produto 3 e para que serve", "Product 3 and what it does"),
          ),
          B("price", { title: w("Conjunto {{profile}}", "{{profile}} set"), price: "28.000" }),
          WA(
            w("Quero o meu conjunto", "I want my set"),
            w(
              "Olá! O quiz recomendou o conjunto {{profile}} para pele {{skin}}.",
              "Hi! The quiz recommended the {{profile}} set for {{skin}} skin.",
            ),
            "AddToCart",
          ),
        ),
      );
    }
    case "fashion": {
      theme("#111827", { radius: 4, font: "serif" });
      profiles(
        [
          "classic",
          w("Clássico", "Classic"),
          w(
            "Linhas simples e peças que duram anos.",
            "Simple lines and pieces that last for years.",
          ),
        ],
        [
          "bold",
          w("Arrojado", "Bold"),
          w(
            "Cor, volume e uma peça que chama a atenção.",
            "Colour, volume and one piece that stands out.",
          ),
        ],
        [
          "relaxed",
          w("Descontraído", "Relaxed"),
          w("Conforto primeiro, sem perder o cuidado.", "Comfort first, still put together."),
        ],
      );
      return done(
        S(
          w("Quem és", "Who you are"),
          noteEasy,
          H(w("Qual é o teu estilo?", "What is your style?"), "xl"),
          gender(),
        ),
        S(
          w("Peça favorita", "Favourite piece"),
          w(
            "Troca as ilustrações por fotos das tuas peças.",
            "Swap the drawings for photos of your pieces.",
          ),
          Q(
            w("Qual destas usarias amanhã?", "Which would you wear tomorrow?"),
            [
              O(w("Vestido ou camisa", "Dress or shirt"), "dress", 10, "classic"),
              O(w("T-shirt", "T-shirt"), "tshirt", 10, "relaxed"),
              O(w("Ténis de cor", "Colourful trainers"), "shoe", 10, "bold"),
              O(w("Uma mala marcante", "A statement bag"), "bag", 10, "bold"),
            ],
            { name: "piece", ...CARDS },
          ),
        ),
        S(
          w("Ocasião", "Occasion"),
          "",
          Q(
            w("Para que ocasião procuras roupa?", "What occasion are you shopping for?"),
            [
              O(w("Trabalho", "Work"), "laptop", 10, "classic"),
              O(w("Festa", "Party"), "gift", 10, "bold"),
              O(w("Dia a dia", "Every day"), "coffee", 10, "relaxed"),
            ],
            { name: "occasion" },
          ),
        ),
        LOAD(null, { style: "ring", check: "brand" }),
        S(
          w("O teu estilo", "Your style"),
          noteOffer,
          H(w("És **{{profile|Clássico}}**", "You are **{{profile|Classic}}**"), "xl"),
          P("{{profileText}}"),
          B("carousel", {
            auto: 0,
            slides: ["dress", "tshirt", "shoe"].map((x, i) => ({
              id: uid("i"),
              image: "art:" + x,
              text: w("Sugestão", "Suggestion") + " " + (i + 1),
            })),
          }),
          WA(
            w("Ver peças para mim", "See pieces for me"),
            w(
              "Olá! O meu estilo deu {{profile}} e procuro roupa para: {{occasion}}.",
              "Hi! My style is {{profile}} and I need clothes for: {{occasion}}.",
            ),
          ),
        ),
      );
    }
    case "estate":
      return (
        theme("#0f5c6e"),
        count([
          ["lead", "Lead"],
          ["start", "ViewContent"],
        ]),
        done(
          S(
            w("O que procuras", "What you want"),
            noteEasy,
            H(w("Encontramos o imóvel por ti", "We find the property for you")),
            Q(
              w("O que procuras?", "What are you looking for?"),
              [O(w("Comprar", "Buy"), "key"), O(w("Arrendar", "Rent"), "calendar")],
              { name: "deal", ...CARDS },
            ),
          ),
          S(
            w("Tipo", "Type"),
            "",
            Q(
              w("Que tipo de imóvel?", "What kind of property?"),
              [O(w("Casa", "House"), "house"), O(w("Apartamento", "Flat"), "building")],
              { name: "type", ...CARDS },
            ),
          ),
          S(
            w("Família", "Family"),
            w(
              "Ajuda a perceber quantos quartos mostrar.",
              "Helps you know how many rooms to show.",
            ),
            Q(
              w("Quem vai viver lá?", "Who will live there?"),
              [
                O(w("Só eu", "Just me"), "man-30"),
                O(w("Um casal", "A couple"), "couple"),
                O(w("Família", "Family"), "family"),
                O(w("Amigos", "Friends"), "friends"),
              ],
              { name: "people", ...CARDS },
            ),
          ),
          S(
            w("Orçamento", "Budget"),
            w(
              "Muda o mínimo, o máximo e a moeda para o teu mercado.",
              "Change the minimum, maximum and currency to your market.",
            ),
            B("slider", {
              question: w("Qual é o teu orçamento?", "What is your budget?"),
              min: 10,
              max: 500,
              step: 10,
              start: 100,
              unit: w("milhões Kz", "million Kz"),
              name: "budget",
            }),
            GO(),
          ),
          LOAD([
            w("A ler o teu pedido", "Reading your request"),
            w("A organizar por orçamento", "Sorting by budget"),
            w("A preparar a tua ficha", "Preparing your file"),
          ]),
          FORM(
            w("Onde te enviamos as opções?", "Where do we send the options?"),
            w(
              "Um consultor responde com imóveis dentro do teu pedido.",
              "An agent replies with properties that match.",
            ),
            w("Receber opções", "Get options"),
          ),
          S(
            w("Conversa", "Chat"),
            noteOffer,
            PIC("pin"),
            H(w("Pedido recebido, {{name}}", "Request received, {{name}}")),
            P(
              w(
                "{{deal}} · {{type}} · até {{budget}} milhões Kz",
                "{{deal}} · {{type}} · up to {{budget}} million Kz",
              ),
            ),
            WA(
              w("Falar com um consultor", "Talk to an agent"),
              w(
                "Olá! Quero {{deal}}: {{type}}, até {{budget}} milhões Kz, para {{people}}.",
                "Hi! I want to {{deal}}: {{type}}, up to {{budget}} million Kz, for {{people}}.",
              ),
            ),
          ),
        )
      );
    case "quote": {
      theme("#b4460f");
      f.formulas = [{ id: uid("c"), name: "estimate", formula: "round(area * score, 0)" }];
      return done(
        S(
          w("Serviço", "Service"),
          w(
            "Os pontos de cada resposta são o preço por metro. Muda-os para os teus.",
            "The points of each answer are the price per metre. Change them to yours.",
          ),
          H(w("Quanto custa a tua obra?", "How much will your project cost?")),
          Q(
            w("Que trabalho precisas?", "What work do you need?"),
            [
              O(w("Pintura", "Painting"), "paint", 2500),
              O(w("Remodelação", "Renovation"), "work-builder", 18000),
              O(w("Construção", "Construction"), "building", 45000),
              O(w("Reparação", "Repair"), "tools", 5000),
            ],
            { name: "work", ...CARDS },
          ),
        ),
        S(
          w("Área", "Area"),
          w(
            "O cálculo está em Definições, Cálculos: área x pontos.",
            "The calculation is in Settings, Calculations: area x points.",
          ),
          B("slider", {
            question: w("Quantos metros quadrados?", "How many square metres?"),
            min: 5,
            max: 400,
            step: 5,
            start: 50,
            unit: "m²",
            name: "area",
            required: true,
          }),
          GO(),
        ),
        S(
          w("Prazo", "Timing"),
          "",
          Q(
            w("Quando queres começar?", "When do you want to start?"),
            [
              O(w("Já", "Now"), "rocket"),
              O(w("Este mês", "This month"), "calendar"),
              O(w("Só estou a ver preços", "Just checking prices"), "thinking"),
            ],
            { name: "timing" },
          ),
        ),
        LOAD(
          [
            w("A calcular a área", "Working out the area"),
            w("A estimar materiais", "Estimating materials"),
            w("A preparar o valor", "Preparing the price"),
          ],
          { style: "ring" },
        ),
        S(
          w("Estimativa e contacto", "Estimate and contact"),
          w(
            "Diz sempre que é uma estimativa. O valor final vem depois da visita.",
            "Always say it is an estimate. The final price comes after a visit.",
          ),
          H(w("Estimativa: **{{estimate}} Kz**", "Estimate: **{{estimate}} Kz**")),
          P(
            w(
              "Valor indicativo para {{work}}, {{area}} m². Confirmamos depois de ver o espaço.",
              "Indicative value for {{work}}, {{area}} m². We confirm after seeing the place.",
            ),
          ),
          B("form"),
          WA(
            w("Marcar visita", "Book a visit"),
            w(
              "Olá! Preciso de {{work}}, {{area}} m². Quero começar: {{timing}}.",
              "Hi! I need {{work}}, {{area}} m². Start: {{timing}}.",
            ),
            "Schedule",
          ),
        ),
      );
    }
    case "booking":
      return (
        theme("#0b7a62", { font: "rounded", radius: 18 }),
        done(
          S(
            w("Serviço", "Service"),
            noteEasy,
            PIC("calendar"),
            H(w("Marca em menos de 1 minuto", "Book in under 1 minute")),
            Q(
              w("O que queres marcar?", "What would you like to book?"),
              [
                O(w("Serviço 1", "Service 1"), "star"),
                O(w("Serviço 2", "Service 2"), "heart"),
                O(w("Ainda não sei", "Not sure yet"), "thinking"),
              ],
              { name: "service" },
            ),
          ),
          S(
            w("Com quem", "With whom"),
            w("Troca pelos nomes e fotos da tua equipa.", "Swap for your team’s names and photos."),
            Q(
              w("Com quem preferes?", "Who would you like?"),
              [
                O(w("Profissional 1", "Professional 1"), "work-doctor"),
                O(w("Profissional 2", "Professional 2"), "work-nurse"),
              ],
              { name: "staff", ...CARDS },
            ),
          ),
          S(
            w("Horário", "Time"),
            "",
            Q(
              w("Que horário te dá mais jeito?", "What time suits you?"),
              [
                O(w("Manhã", "Morning"), "sun"),
                O(w("Tarde", "Afternoon"), "coffee"),
                O(w("Fim do dia", "Evening"), "moon"),
              ],
              { name: "time" },
            ),
          ),
          S(
            w("Contacto", "Contact"),
            w(
              "A mensagem do WhatsApp já leva tudo escrito.",
              "The WhatsApp message already has it all.",
            ),
            H(w("Quase feito", "Almost done")),
            P(w("{{service}}, {{time}}, com {{staff}}.", "{{service}}, {{time}}, with {{staff}}.")),
            B("form"),
            WA(
              w("Confirmar por WhatsApp", "Confirm on WhatsApp"),
              w(
                "Olá, sou {{name}}. Quero marcar {{service}}, {{time}}, com {{staff}}.",
                "Hi, I am {{name}}. I want to book {{service}}, {{time}}, with {{staff}}.",
              ),
              "Schedule",
            ),
          ),
        )
      );
    case "import": {
      theme("#c05621");
      f.name = w("Que tipo de importador és tu?", "What kind of importer are you?");
      profiles(
        [
          "tester",
          w("Importador iniciante", "First-time importer"),
          w(
            "Começa com poucas unidades de um só produto. O objetivo da primeira compra é aprender o processo, não encher o armazém.",
            "Start with a few units of one product. The goal of the first order is to learn the process, not fill a warehouse.",
          ),
        ],
        [
          "reseller",
          w("Revendedor pronto a crescer", "Reseller ready to grow"),
          w(
            "Já vendes. O teu próximo passo é comprar direto ao fornecedor e melhorar a margem.",
            "You already sell. Your next step is buying straight from the supplier and improving your margin.",
          ),
        ],
        [
          "brand",
          w("Criador de marca", "Brand builder"),
          w(
            "Tens base para negociar embalagem e personalização com a fábrica.",
            "You have what it takes to negotiate packaging and customisation with the factory.",
          ),
        ],
      );
      return done(
        S(
          w("Boas-vindas", "Welcome"),
          noteStart,
          PIC("ship"),
          H(w("Que tipo de **importador** és tu?", "What kind of **importer** are you?"), "xl"),
          P(
            w(
              "Responde a quatro perguntas e recebe o teu próximo passo.",
              "Answer four questions and get your next step.",
            ),
          ),
          GO(w("Descobrir o meu perfil", "Find my profile")),
        ),
        S(
          w("Experiência", "Experience"),
          noteEasy,
          Q(
            w("Já compraste no estrangeiro?", "Have you bought from abroad?"),
            [
              O(w("Nunca", "Never"), "thinking", 10, "tester"),
              O(w("Só para mim", "Only for myself"), "bag", 5, "tester"),
              O(w("Já revendo", "I resell"), "work-seller", 10, "reseller"),
              O(w("Regularmente", "Regularly"), "plane", 15, "brand"),
            ],
            { name: "experience", ...CARDS },
          ),
        ),
        S(
          w("Capital", "Capital"),
          w(
            "Adapta os valores. Esta resposta diz-te que oferta apresentar.",
            "Adjust the amounts. This answer tells you which offer to make.",
          ),
          Q(
            w("Quanto podes investir agora?", "How much can you invest now?"),
            [
              O(w("Menos de 200 mil Kz", "Under 200k Kz"), "coins", 10, "tester"),
              O(w("200 mil a 1 milhão Kz", "200k to 1m Kz"), "money", 10, "reseller"),
              O(w("Mais de 1 milhão Kz", "Over 1m Kz"), "wallet", 15, "brand"),
            ],
            { name: "capital" },
          ),
        ),
        S(
          w("Nicho", "Niche"),
          "",
          Q(
            w("Que produtos te interessam?", "What products interest you?"),
            [
              O(w("Moda", "Fashion"), "dress"),
              O(w("Tecnologia", "Tech"), "phone"),
              O(w("Beleza", "Beauty"), "lipstick"),
              O(w("Casa", "Home"), "house"),
            ],
            { name: "niche", ...CARDS },
          ),
        ),
        S(
          w("Receio", "Worry"),
          w(
            "Responde a este receio na conversa e no conteúdo.",
            "Answer this worry in the chat and in your content.",
          ),
          Q(
            w("Qual é o teu maior receio?", "What is your biggest worry?"),
            [
              O(w("Ser enganado pelo fornecedor", "Being cheated by the supplier"), "shield"),
              O(w("A alfândega e os custos", "Customs and costs"), "lock"),
              O(w("Comprar e não vender", "Buying and not selling"), "box"),
            ],
            { name: "worry" },
          ),
        ),
        LOAD([
          w("A ler as tuas respostas", "Reading your answers"),
          w("A cruzar capital e experiência", "Matching capital and experience"),
          w("A preparar o teu próximo passo", "Preparing your next step"),
        ]),
        FORM(
          w("O teu perfil está pronto", "Your profile is ready"),
          w(
            "Deixa o contacto para receberes o próximo passo.",
            "Leave your contact to get the next step.",
          ),
          w("Ver o meu perfil", "See my profile"),
        ),
        S(
          w("Perfil e oferta", "Profile and offer"),
          noteOffer,
          H(w("{{name}}, és: **{{profile}}**", "{{name}}, you are: **{{profile}}**")),
          P("{{profileText}}", "left"),
          B("metrics", {
            items: [
              { id: uid("i"), label: w("Nicho", "Niche"), value: "{{niche}}" },
              { id: uid("i"), label: w("Capital", "Capital"), value: "{{capital}}" },
            ],
          }),
          B("price", {
            title: w("Mentoria ou curso de importação", "Import mentoring or course"),
            price: "50.000",
          }),
          WA(
            w("Quero ajuda para importar", "I want help importing"),
            w(
              "Olá! Sou {{profile}}, nicho {{niche}}. O meu receio: {{worry}}.",
              "Hi! I am a {{profile}}, niche {{niche}}. My worry: {{worry}}.",
            ),
          ),
        ),
      );
    }
    case "shopper":
      return (
        theme("#1d4ed8"),
        done(
          S(
            w("Origem", "Origin"),
            noteEasy,
            PIC("globe"),
            H(w("Compramos por ti lá fora", "We buy abroad for you")),
            Q(
              w("De onde queres comprar?", "Where do you want to buy from?"),
              [
                O("China", "box"),
                O(w("Estados Unidos", "United States"), "plane"),
                O("Dubai", "building"),
                O(w("Não sei, ajudem-me", "Not sure, help me"), "thinking"),
              ],
              { name: "country", ...GRID },
            ),
          ),
          S(
            w("Produto", "Product"),
            "",
            Q(
              w("O que procuras?", "What are you looking for?"),
              [
                O(w("Roupa e calçado", "Clothes and shoes"), "shoe"),
                O(w("Eletrónica", "Electronics"), "laptop"),
                O(w("Peças de carro", "Car parts"), "car"),
                O(w("Outro", "Other"), "gift"),
              ],
              { name: "product", ...CARDS },
            ),
          ),
          S(
            w("Quantidade", "Quantity"),
            w(
              "Separa quem compra para si de quem revende.",
              "Separates personal buyers from resellers.",
            ),
            Q(
              w("É para uso próprio ou para revender?", "Is it for yourself or to resell?"),
              [
                O(w("Uso próprio", "For myself"), "happy"),
                O(w("Para revender", "To resell"), "cart"),
              ],
              { name: "use" },
            ),
          ),
          S(
            w("Pedido", "Request"),
            w("O link do produto poupa muita conversa.", "A product link saves a lot of chat."),
            H(w("Fala-nos do produto", "Tell us about the product")),
            B("form", {
              fields: [
                {
                  id: uid("f"),
                  kind: "text",
                  name: "name",
                  label: w("Nome", "Name"),
                  required: true,
                },
                { id: uid("f"), kind: "phone", name: "phone", label: "WhatsApp", required: true },
                {
                  id: uid("f"),
                  kind: "textarea",
                  name: "details",
                  label: w("Link ou descrição do produto", "Product link or description"),
                  required: true,
                },
              ],
            }),
            GO(w("Pedir preço", "Get a price")),
          ),
          LOAD(
            [
              w("A registar o pedido", "Saving your request"),
              w("A preparar a tua ficha", "Preparing your file"),
            ],
            { seconds: 3 },
          ),
          S(
            w("Conversa", "Chat"),
            noteOffer,
            PIC("work-support"),
            H(w("Pedido recebido, {{name}}", "Request received, {{name}}")),
            WA(
              w("Continuar no WhatsApp", "Continue on WhatsApp"),
              w(
                "Olá, sou {{name}}. Quero comprar em {{country}}: {{product}} ({{use}}). {{details}}",
                "Hi, I am {{name}}. I want to buy in {{country}}: {{product}} ({{use}}). {{details}}",
              ),
            ),
          ),
        )
      );
    case "bridge":
      return done(
        S(
          w("Convite", "Invitation"),
          w(
            "Uma promessa, um botão. Troca a imagem por um exemplo do que a pessoa vai receber.",
            "One promise, one button. Swap the picture for a sample of what people get.",
          ),
          H(
            w(
              "Recebe as melhores promoções **antes de toda a gente**",
              "Get the best deals **before everyone else**",
            ),
            "xl",
          ),
          P(
            w(
              "Entra no grupo gratuito e recebe uma oferta escolhida por dia.",
              "Join the free group and get one hand-picked deal a day.",
            ),
          ),
          PIC("megaphone"),
          LINK(w("Quero entrar no grupo", "I want to join"), "Contact"),
          LIST(
            w("Só produtos verificados", "Checked products only"),
            w("Sem mensagens a toda a hora", "No messages all day long"),
            w("Podes sair quando quiseres", "Leave whenever you like"),
          ),
        ),
      );
    case "event":
      return (
        theme("#7c2d92"),
        count([["lead", "CompleteRegistration"]]),
        done(
          S(
            w("Convite", "Invitation"),
            noteStart,
            PIC("calendar"),
            H(w("Nome do teu evento", "Your event name"), "xl"),
            P(
              w(
                "Data, hora e local. Diz em uma frase o que a pessoa leva para casa.",
                "Date, time and place. Say in one sentence what people take home.",
              ),
            ),
            GO(w("Quero participar", "I want to join")),
          ),
          S(
            w("Interesse", "Interest"),
            w(
              "Usa as respostas para decidir a ordem dos temas.",
              "Use the answers to decide the order of topics.",
            ),
            Q(
              w("O que mais queres aprender?", "What do you most want to learn?"),
              [
                O(w("Tema 1", "Topic 1"), "bulb"),
                O(w("Tema 2", "Topic 2"), "target"),
                O(w("Tema 3", "Topic 3"), "rocket"),
              ],
              {
                name: "topic",
                multiple: true,
                marker: true,
                help: w("Escolhe os que quiseres", "Choose as many as you like"),
              },
            ),
            GO(),
          ),
          S(
            w("Forma de participar", "Way to join"),
            "",
            Q(
              w("Como vais participar?", "How will you join?"),
              [O(w("Presencial", "In person"), "pin"), O(w("Online"), "laptop")],
              { name: "mode", ...CARDS },
            ),
          ),
          FORM(
            w("Garante a tua inscrição", "Save your place"),
            w("Enviamos a confirmação por WhatsApp.", "We confirm by WhatsApp."),
            w("Inscrever-me", "Sign me up"),
          ),
          S(
            w("Confirmação", "Confirmation"),
            w(
              "Põe a pessoa já no grupo do evento: aumenta a presença.",
              "Bring people into the event group now: it raises attendance.",
            ),
            PIC("thumbs"),
            H(w("Inscrição feita, {{name}}!", "You are in, {{name}}!")),
            P(
              w("Entra no grupo para receberes o lembrete.", "Join the group to get the reminder."),
            ),
            LINK(w("Entrar no grupo", "Join the group"), "Contact"),
          ),
        )
      );
    case "coupon":
      return (
        theme("#be123c", { radius: 20 }),
        done(
          S(
            w("Troca", "Trade"),
            w(
              "Diz logo o que a pessoa ganha. O cupão tem de ser verdadeiro.",
              "Say right away what people get. The coupon must be real.",
            ),
            PIC("gift"),
            H(
              w(
                "Responde a 2 perguntas e recebe **um cupão**",
                "Answer 2 questions and get **a coupon**",
              ),
            ),
            Q(
              w("Para quem é a compra?", "Who are you buying for?"),
              [O(w("Para mim", "For me"), "woman-2"), O(w("Para oferecer", "As a gift"), "couple")],
              { name: "for", ...CARDS },
            ),
          ),
          S(
            w("Preferência", "Preference"),
            "",
            Q(
              w("O que te faz decidir?", "What makes you decide?"),
              [
                O(w("Preço", "Price"), "piggy"),
                O(w("Qualidade", "Quality"), "star"),
                O(w("Entrega rápida", "Fast delivery"), "rocket"),
              ],
              { name: "reason" },
            ),
          ),
          FORM(
            w("Para onde enviamos o cupão?", "Where do we send the coupon?"),
            w("Usa um número que tenhas contigo.", "Use a number you have with you."),
            w("Ver o meu cupão", "See my coupon"),
          ),
          S(
            w("Cupão", "Coupon"),
            w(
              "Muda o código e a validade para os teus.",
              "Change the code and the expiry to yours.",
            ),
            H(w("O teu cupão: ==QUIZ10==", "Your coupon: ==QUIZ10==")),
            P(
              w(
                "Escreve aqui o desconto e até quando vale.",
                "Write the discount and until when it is valid.",
              ),
            ),
            LINK(w("Usar o cupão", "Use the coupon"), "ViewContent"),
          ),
        )
      );
    case "ministry": {
      theme("#5b3a8c", { font: "serif" });
      profiles(
        [
          "care",
          w("Acolhimento e cuidado", "Welcome and care"),
          w(
            "Tens jeito para ouvir e receber pessoas.",
            "You are good at listening and welcoming people.",
          ),
        ],
        [
          "teach",
          w("Ensino", "Teaching"),
          w(
            "Gostas de estudar e explicar a Palavra.",
            "You enjoy studying and explaining the Word.",
          ),
        ],
        [
          "serve",
          w("Serviço prático", "Practical service"),
          w(
            "Preferes ajudar com as mãos e resolver o que falta.",
            "You prefer helping with your hands and fixing what is missing.",
          ),
        ],
      );
      return done(
        S(
          w("Boas-vindas", "Welcome"),
          noteStart,
          PIC("church"),
          H(w("Onde podes servir na igreja?", "Where can you serve in church?"), "xl"),
          P(
            w(
              "Três perguntas para encontrar um primeiro passo.",
              "Three questions to find a first step.",
            ),
          ),
          GO(w("Começar", "Start")),
        ),
        S(
          w("Alegria", "Joy"),
          "",
          Q(
            w("O que te dá mais alegria?", "What gives you most joy?"),
            [
              O(w("Conversar com quem precisa", "Talking with people in need"), "chat", 10, "care"),
              O(
                w("Estudar e ensinar a Bíblia", "Studying and teaching the Bible"),
                "bible",
                10,
                "teach",
              ),
              O(
                w("Organizar, montar, arranjar", "Organising, setting up, fixing"),
                "tools",
                10,
                "serve",
              ),
            ],
            { name: "joy" },
          ),
        ),
        S(
          w("Com quem", "With whom"),
          "",
          Q(
            w("Com quem te sentes mais à vontade?", "Who are you most at ease with?"),
            [
              O(w("Crianças", "Children"), "girl", 5, "teach"),
              O(w("Jovens", "Young people"), "friends", 5, "teach"),
              O(w("Famílias", "Families"), "family", 5, "care"),
              O(w("Idosos", "Older people"), "woman-60", 5, "care"),
            ],
            { name: "group", ...CARDS },
          ),
        ),
        S(
          w("Disponibilidade", "Availability"),
          "",
          Q(
            w("Quanto tempo tens por semana?", "How much time do you have a week?"),
            [
              O(w("1 hora", "1 hour"), "clock"),
              O(w("2 a 4 horas", "2 to 4 hours"), "calendar"),
              O(w("Mais", "More"), "heart"),
            ],
            { name: "time" },
          ),
        ),
        FORM(
          w("Com quem falamos?", "Who do we talk to?"),
          w("Um responsável entra em contacto contigo.", "A leader will get in touch."),
          w("Ver a minha área", "See my area"),
        ),
        S(
          w("Área sugerida", "Suggested area"),
          noteOffer,
          H(w("A tua área: **{{profile}}**", "Your area: **{{profile}}**")),
          P("{{profileText}}"),
          WA(
            w("Falar com o responsável", "Talk to the leader"),
            w(
              "Paz! Sou {{name}} e gostava de servir em {{profile}}.",
              "Peace! I am {{name}} and would like to serve in {{profile}}.",
            ),
          ),
        ),
      );
    }
    case "satisfaction": {
      theme("#0b7a62");
      const good = S(
          w("Gostou", "Happy"),
          w(
            "Quem deu 4 ou 5 recomenda-te com gosto. Facilita.",
            "People who gave 4 or 5 are glad to recommend you. Make it easy.",
          ),
          PIC("happy"),
          H(w("Que bom! Recomendas-nos a alguém?", "Great! Would you recommend us?")),
          LINK(w("Deixar uma avaliação", "Leave a review"), "Contact"),
        ),
        bad = S(
          w("Pode melhorar", "Could be better"),
          w(
            "Responde a estas pessoas no mesmo dia. Aparecem em Contactos com a nota.",
            "Reply to these people the same day. They show in Contacts with their rating.",
          ),
          PIC("work-support"),
          H(w("Obrigado pela sinceridade", "Thank you for being honest")),
          B("form", {
            fields: [
              {
                id: uid("f"),
                kind: "textarea",
                name: "comment",
                label: w("O que correu mal?", "What went wrong?"),
                required: true,
              },
              {
                id: uid("f"),
                kind: "text",
                name: "name",
                label: w("Nome", "Name"),
                required: true,
              },
              { id: uid("f"), kind: "phone", name: "phone", label: "WhatsApp", required: true },
            ],
          }),
          GO(w("Enviar", "Send")),
        );
      const rate = S(
        w("Nota", "Rating"),
        w(
          "A regra desta etapa manda as notas 4 e 5 para um lado e as outras para outro.",
          "This step’s rule sends 4 and 5 one way and the rest another.",
        ),
        H(w("Como foi a tua experiência?", "How was your experience?")),
        B("scale", {
          question: w("Dá-nos uma nota", "Give us a rating"),
          style: "stars",
          low: w("Fraca", "Poor"),
          high: w("Excelente", "Excellent"),
          name: "rating",
        }),
        GO(),
      );
      rate.routes = [when("rating", "gte", 4, good)];
      rate.next = to(bad);
      good.last = true;
      return done(rate, good, bad);
    }
  }
}

// Invented visits for demos and tests. They follow the real paths of the quiz. Never mix them with real ones.
export function sampleEvents(source, n = 240, now = Date.now(), seed = 7) {
  const f = migrate(structuredClone(source)),
    rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    },
    out = [],
    names = ["Ana", "Mateus", "Luísa", "Carlos", "Teresa", "Nelson", "Marta", "Paulo"];
  for (let i = 0; i < n; i++) {
    const sid = `demo-s${i}`,
      params =
        rnd() < 0.55
          ? { utm_source: "facebook", utm_campaign: "campanha-dez" }
          : rnd() < 0.5
            ? { utm_source: "instagram" }
            : {};
    let at = now - Math.floor(rnd() * 6.5 * 86_400_000) - 400_000,
      k = 0,
      s = newState(f, params);
    const push = (type, extra = {}) => {
      out.push({
        id: `demo-${i}-${k++}`,
        sid,
        vid: `demo-v${i}`,
        type,
        at,
        stepId: s.stepId,
        ...extra,
      });
      at += 2000 + Math.floor(rnd() * 9000);
    };
    push("view", { data: { device: rnd() < 0.86 ? "mobile" : "desktop", params } });
    for (let guard = 0; guard < 40; guard++) {
      const step = f.steps.find((x) => x.id === s.stepId),
        blocks = visibleBlocks(step, computeVars(f, s)),
        form = blocks.find((b) => b.type === "form"),
        end = progress(f, s) === 1;
      let picked;
      push("step", { data: { history: s.history } });
      if (end && f.steps.length > 1 && !form) push("complete");
      if (rnd() < (form ? 0.38 : guard === 0 ? 0.2 : 0.07)) break;
      for (const b of blocks) {
        if (isChoice(b)) {
          const o = b.props.options,
            one = o[Math.floor(rnd() ** 1.5 * o.length)].id;
          picked = { blockId: b.id, optionId: one };
          s = { ...s, answers: { ...s.answers, [b.id]: b.props.multiple ? [one] : one } };
          push("answer", { blockId: b.id, data: { value: s.answers[b.id] } });
        }
        if (b.type === "catalog") {
          const cart = {};
          for (const i of b.props.items)
            if (
              (b.props.layout === "single" && b.props.items.length === 1) ||
              rnd() < (b.props.required === false ? 0.3 : 0.45)
            )
              cart[i.id] = {
                q: rnd() < 0.75 || i.max === 1 ? 1 : 2,
                a: splitList(i.values1)[0] || "",
                b: splitList(i.values2)[0] || "",
              };
          if (b.props.required !== false && !Object.keys(cart).length) {
            const i = b.props.items[0];
            cart[i.id] = {
              q: 1,
              a: splitList(i.values1)[0] || "",
              b: splitList(i.values2)[0] || "",
            };
          }
          s = { ...s, answers: { ...s.answers, [b.id]: cart } };
          push("answer", { blockId: b.id, data: { value: cart } });
        }
        if (b.type === "delivery") {
          s = {
            ...s,
            answers: {
              ...s.answers,
              [b.id]: b.props.items[Math.floor(rnd() ** 1.5 * b.props.items.length)].id,
            },
          };
          push("answer", { blockId: b.id, data: { value: s.answers[b.id] } });
        }
        if (isNumber(b)) {
          const v =
            b.type === "scale"
              ? Math.max(b.props.min, Math.round(b.props.max - rnd() ** 2 * 4))
              : b.props.min +
                b.props.step *
                  Math.round(((b.props.max - b.props.min) * rnd() * 0.6) / b.props.step);
          s = { ...s, answers: { ...s.answers, [b.id]: v } };
          push("answer", { blockId: b.id, data: { value: v } });
        }
      }
      if (form) {
        const fields = Object.fromEntries(
          form.props.fields.map((x) => [
            x.name,
            x.kind === "phone"
              ? "000 000 " + String(i).padStart(3, "0")
              : x.kind === "email"
                ? `exemplo${i}@example.com`
                : x.name === "name"
                  ? names[i % names.length] + " (exemplo)"
                  : x.name === "address"
                    ? "Rua de exemplo, " + (i + 1)
                    : x.kind === "date"
                      ? "2027-01-15"
                      : x.required
                        ? "…"
                        : "",
          ]),
        );
        s = { ...s, fields: { ...s.fields, ...fields } };
        push("lead", { data: { fields: { ...fields, consent: true } } });
        if (end) push("complete");
      }
      if (end) {
        if (blocks.some((b) => b.type === "button") && rnd() < 0.42) push("click");
        break;
      }
      const button = blocks.find((b) => b.type === "button");
      if (button?.props.order && cartOf(f, s).count)
        push("order", { data: { order: makeOrder(f, s, orderNumber(f, at, rnd), at) } });
      const next = resolveNext(f, s, button ? { blockId: button.id } : picked || {});
      if (next.type !== "step") break;
      s = goTo(s, next.id);
    }
  }
  return out;
}
