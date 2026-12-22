// Templates that sell products and services, with cart, delivery, coupon, order and proforma.
// Names and prices are examples to replace. Each one has its own look and its own way of choosing.
import { uid } from "./engine.js";
import { product, SHOP } from "./schema.js";

const T = (id, cat, name, about, why) => ({ id, cat, name, about, why });
export const SHOP_TEMPLATES = [
  T(
    "cod",
    "shop",
    ["Um produto, pagas na entrega", "One product, pay on delivery"],
    [
      "Produto em grande, packs com desconto, rota de entrega, cupão e proforma.",
      "Large product, bundles, delivery route, coupon and proforma.",
    ],
    [
      "Pagar só ao receber tira o maior medo de quem compra online. O total e a morada confirmados reduzem pedidos falsos.",
      "Paying on arrival removes the biggest fear of buying online. A confirmed total and address cut fake orders.",
    ],
  ),
  T(
    "store",
    "shop",
    ["Loja guiada", "Guided shop"],
    [
      "Pergunta para quem é e abre a montra certa, com carrinho.",
      "Asks who it is for and opens the right shelf, with a cart.",
    ],
    [
      "A pessoa sente que entrou numa loja onde alguém a atende. Vê menos produtos, mas os certos.",
      "It feels like walking into a shop where someone helps. People see fewer products, but the right ones.",
    ],
  ),
  T(
    "swipe",
    "shop",
    ["Passa e escolhe", "Swipe and pick"],
    [
      "Peças uma a uma, para gostar ou passar com o dedo. Fundo escuro.",
      "Items one by one, to like or skip with a finger. Dark look.",
    ],
    [
      "O gesto já é conhecido e torna a escolha num jogo. Só no fim se acertam tamanhos e quantidades.",
      "The gesture is familiar and turns choosing into a game. Sizes and quantities come only at the end.",
    ],
  ),
  T(
    "kit",
    "shop",
    ["Monta a tua caixa", "Build your box"],
    [
      "Caixa, conteúdo e mimo final. O total cresce à vista.",
      "Box, contents and a final treat. The total grows in sight.",
    ],
    [
      "Quem monta algo com as próprias mãos dá-lhe mais valor e raramente deixa a meio.",
      "People value what they build themselves and rarely leave it half done.",
    ],
  ),
  T(
    "video",
    "shop",
    ["Vídeo que vende o produto", "Video that sells the product"],
    [
      "Vídeo primeiro, botão no tempo certo e compra logo a seguir.",
      "Video first, button at the right time, purchase right after.",
    ],
    [
      "O vídeo mostra o produto a funcionar. Quando o botão surge, a dúvida principal já foi respondida.",
      "The video shows the product at work. When the button shows, the main doubt is gone.",
    ],
  ),
  T(
    "food",
    "shop",
    ["Encomenda de comida", "Food order"],
    [
      "Menu com fotos, bebidas, levantar ou receber em casa.",
      "Menu with photos, drinks, pick-up or home delivery.",
    ],
    [
      "O pedido chega completo, com morada e total. Acabam as mensagens de ida e volta à hora de ponta.",
      "The order arrives complete, with address and total. No more back and forth at rush hour.",
    ],
  ),
  T(
    "packs",
    "service",
    ["Pacotes de serviço com proforma", "Service packages with a quote"],
    [
      "Objetivo, pacote, extras e orçamento pronto a guardar.",
      "Goal, package, extras and a quote ready to save.",
    ],
    [
      "O cliente vê o preço a formar-se e sai com um documento na mão para mostrar a quem decide.",
      "Customers watch the price take shape and leave with a document to show whoever decides.",
    ],
  ),
  T(
    "salon",
    "service",
    ["Marcação com preço", "Booking with price"],
    ["Serviços, dia, no espaço ou em casa do cliente.", "Services, day, at the salon or at home."],
    [
      "Saber o preço antes de falar evita a pergunta mais repetida e traz marcações já decididas.",
      "Knowing the price first removes the most repeated question and brings bookings already decided.",
    ],
  ),
  T(
    "repair",
    "service",
    ["Assistência ao domicílio", "Home repairs"],
    ["Aparelho, avaria, urgência e valor da visita.", "Device, fault, urgency and call-out price."],
    [
      "O técnico já sai com a peça provável e a morada certa. O cliente sabe quanto paga pela visita.",
      "The technician leaves with the likely part and the right address. The customer knows the call-out price.",
    ],
  ),
];

export function shopTemplate(id, k) {
  const {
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
  } = k;
  const item = (name, art, price, more = {}) =>
    product(name, { image: "art:" + art, price, ...more });
  const CAT = (question, layout, items, more = {}) =>
    B("catalog", { question, layout, items, ...more });
  const zone = (label, fee, days, more = {}) => ({
    id: uid("z"),
    label,
    fee,
    days,
    freeFrom: 0,
    ask: false,
    ...more,
  });
  const field = (kind, name, label, required = true) => ({
    id: uid("f"),
    kind,
    name,
    label,
    required,
  });
  const colour = {
      option1: w("Cor", "Colour"),
      values1: w("Preto, Branco, Azul", "Black, White, Blue"),
    },
    size = { option2: w("Tamanho", "Size"), values2: "S, M, L, XL" };
  const shop = (more = {}) => {
    f.shop = {
      ...SHOP,
      currency: "Kz",
      iso: "AOA",
      coupons: [
        {
          id: uid("k"),
          code: w("BEMVINDO10", "WELCOME10"),
          type: "percent",
          value: 10,
          min: 0,
          until: "",
          limit: 0,
        },
      ],
      ...more,
    };
  };
  const tipShelf = w(
    "Troca as ilustrações por fotos reais e escreve os teus preços. Cada produto pode ter duas opções, preço antigo e preço por quantidade.",
    "Swap the drawings for real photos and write your prices. Each product can have two options, an old price and prices by quantity.",
  );
  const ZONES = () =>
    S(
      w("Zona de entrega", "Delivery area"),
      w(
        "Escreve as tuas zonas, taxas e prazos reais. Podes dar entrega grátis a partir de um valor.",
        "Write your real areas, fees and times. You can give free delivery from an amount.",
      ),
      B("delivery", {
        question: w("Para onde enviamos?", "Where do we deliver?"),
        items: [
          zone(w("Zona 1", "Area 1"), 1000, w("24 horas", "24 hours"), { freeFrom: 50000 }),
          zone(w("Zona 2", "Area 2"), 2000, w("24 a 48 horas", "24 to 48 hours")),
          zone(
            w("Outra zona", "Another area"),
            0,
            w("combinamos contigo", "we will agree with you"),
            { ask: true },
          ),
        ],
      }),
    );
  const ADDRESS = (more = [], title = w("Quem recebe?", "Who receives it?")) =>
    S(
      w("Dados de entrega", "Delivery details"),
      w(
        "Estes dados vão para a proforma e para a aba Encomendas. O ponto de referência ajuda o estafeta.",
        "These details go on the proforma and to the Orders tab. The landmark helps the courier.",
      ),
      H(title),
      B("form", {
        fields: [
          field("text", "name", w("Nome", "Name")),
          field("phone", "phone", w("Telefone ou WhatsApp", "Phone or WhatsApp")),
          field("textarea", "address", w("Morada completa", "Full address")),
          field("text", "landmark", w("Ponto de referência", "Landmark"), false),
          ...more,
        ],
        consentText: w(
          "Aceito ser contactado sobre este pedido.",
          "I agree to be contacted about this order.",
        ),
        consentRequired: true,
      }),
      GO(w("Calcular a entrega", "Work out delivery")),
    );
  const ROUTE = (
    text = w("A traçar a rota até **{{zone}}**", "Finding the route to **{{zone}}**"),
    items = [
      w("A confirmar os produtos", "Checking the products"),
      w("A calcular o frete", "Working out the delivery fee"),
      w("A aplicar os descontos", "Applying discounts"),
    ],
  ) => LOAD(items, { style: "route", text, seconds: 5, check: "green" });
  const RECEIPT = (
    button = w("Confirmar encomenda", "Confirm order"),
    title = w("{{name}}, está tudo pronto", "{{name}}, all set"),
    note,
  ) =>
    S(
      w("Preço final", "Final price"),
      w(
        "Este botão confirma a encomenda e envia-a para a aba Encomendas. Os cupões mudam-se em Definições.",
        "This button confirms the order and sends it to the Orders tab. Coupons are changed in Settings.",
      ),
      H(title),
      B("summary", note ? { note } : {}),
      B("coupon"),
      GO(button, { order: true, look: "relief", effect: "pulse", size: "l" }),
    );
  const THANKS = (
    kind = "proforma",
    title = w("Obrigado, {{name}}!", "Thank you, {{name}}!"),
    text = w(
      "Encomenda **{{orderNumber}}** registada. Pagas **{{total}}** quando receberes.",
      "Order **{{orderNumber}}** placed. You pay **{{total}}** on arrival.",
    ),
  ) =>
    S(
      w("Encomenda feita", "Order placed"),
      w(
        "Confirmar por WhatsApp no próprio dia reduz entregas falhadas.",
        "Confirming by WhatsApp the same day cuts failed deliveries.",
      ),
      PIC("thumbs"),
      FX(H(title, "xl"), "party"),
      P(text),
      B("document", {
        kind,
        text:
          kind === "quote"
            ? w("Ver e guardar o orçamento", "See and save the quote")
            : w("Ver e guardar a proforma", "See and save the proforma"),
      }),
      WA(
        w("Confirmar no WhatsApp", "Confirm on WhatsApp"),
        w(
          "Olá, sou {{name}}. Pedido {{orderNumber}}, pendente.\n{{items}}\nLocal: {{zone}}. {{address}} {{landmark}}\nTotal: {{total}}",
          "Hi, I am {{name}}. Order {{orderNumber}}, pending.\n{{items}}\nPlace: {{zone}}. {{address}} {{landmark}}\nTotal: {{total}}",
        ),
      ),
    );
  const end = (...steps) => {
    count([
      ["start", "ViewContent"],
      ["lead", "Lead"],
      ["order", "InitiateCheckout"],
    ]);
    const has = new Set(
        steps
          .flatMap((s) => s.blocks)
          .filter((b) => b.type === "form")
          .flatMap((b) => b.props.fields.map((x) => x.name)),
      ),
      wa = steps.at(-1).blocks.at(-1).props.target;
    for (const v of ["address", "landmark"])
      if (!has.has(v)) wa.message = wa.message.replace(` {{${v}}}`, "");
    return done(...steps);
  };

  switch (id) {
    case "cod":
      theme("#d9480f", { cards: "shadow" });
      shop();
      return end(
        S(
          w("Promessa", "Promise"),
          w(
            "Diz o que o produto resolve e que só se paga ao receber.",
            "Say what the product solves and that payment is on arrival.",
          ),
          PIC("headphones", w("Produto", "Product")),
          H(
            w(
              "O que o teu produto resolve, numa frase",
              "What your product solves, in one sentence",
            ),
            "xl",
          ),
          P(w("==#ffd93b:Pagas só quando receberes==", "==#ffd93b:Pay only when it arrives==")),
          LIST(
            w("Vantagem 1, concreta", "Benefit 1, concrete"),
            w("Vantagem 2, concreta", "Benefit 2, concrete"),
            w("Vantagem 3, concreta", "Benefit 3, concrete"),
          ),
          GO(w("Quero o meu", "I want mine"), {
            look: "relief",
            effect: "pulse",
            size: "l",
            arrow: true,
          }),
        ),
        S(
          w("Escolhe o teu", "Choose yours"),
          tipShelf,
          CAT("", "single", [
            item(w("Auscultadores sem fio", "Wireless headphones"), "headphones", 15000, {
              text: w("Descreve aqui o que vem na caixa.", "Describe what comes in the box here."),
              old: 18000,
              tiers: [
                { id: uid("i"), q: 2, price: 27000 },
                { id: uid("i"), q: 3, price: 36000 },
              ],
              ...colour,
            }),
          ]),
          GO(w("Continuar", "Continue")),
        ),
        ZONES(),
        ADDRESS(),
        ROUTE(),
        RECEIPT(),
        THANKS(),
      );
    case "store": {
      theme("#0b6e69", { cards: "shadow", radius: 18, font: "rounded", bg: "#f3faf8" });
      shop();
      const men = S(
        w("Montra para ele", "Shelf for him"),
        tipShelf,
        CAT(w("Escolhas para ele", "Picks for him"), "grid", [
          item(w("Relógio", "Watch"), "watch", 22000, {
            badge: w("Novo", "New"),
            option1: w("Bracelete", "Strap"),
            values1: w("Pele, Metal", "Leather, Metal"),
          }),
          item(w("Ténis", "Trainers"), "shoe", 28000, {
            old: 32000,
            option1: w("Número", "Size"),
            values1: "40, 41, 42, 43, 44",
          }),
          item(w("Óculos de sol", "Sunglasses"), "glasses", 9000),
          item(w("Perfume 100 ml", "Perfume 100 ml"), "perfume", 19000),
        ]),
        GO(w("Ir para a entrega", "Go to delivery")),
      );
      const women = S(
        w("Montra para ela", "Shelf for her"),
        tipShelf,
        CAT(w("Escolhas para ela", "Picks for her"), "grid", [
          item(w("Vestido", "Dress"), "dress", 26000, { badge: w("Novo", "New"), ...size }),
          item(w("Mala de mão", "Handbag"), "bag", 24000, { old: 29000, ...colour }),
          item(w("Perfume 50 ml", "Perfume 50 ml"), "perfume", 17000),
          item(w("Batom", "Lipstick"), "lipstick", 4500, {
            option1: w("Tom", "Shade"),
            values1: w("Rosa, Vermelho, Castanho", "Pink, Red, Brown"),
          }),
        ]),
        GO(w("Ir para a entrega", "Go to delivery")),
      );
      const zones = ZONES();
      men.next = to(zones);
      women.next = to(zones);
      return end(
        S(
          w("Entrada", "Entrance"),
          w(
            "Uma frase de boas-vindas, como numa loja. Cada resposta abre uma montra diferente.",
            "A welcome line, as in a shop. Each answer opens a different shelf.",
          ),
          H(
            w("Bem-vindo! Para quem procuras hoje?", "Welcome! Who are you shopping for today?"),
            "l",
          ),
          Q(
            "",
            [
              O(w("Para ele", "For him"), "man-30", 0, "", { target: to(men) }),
              O(w("Para ela", "For her"), "woman-30", 0, "", { target: to(women) }),
            ],
            { name: "who", ...CARDS },
          ),
        ),
        men,
        women,
        zones,
        ADDRESS([
          field(
            "text",
            "gift",
            w("É presente? Escreve a dedicatória", "Is it a gift? Write the message"),
            false,
          ),
        ]),
        ROUTE(),
        RECEIPT(),
        THANKS(),
      );
    }
    case "swipe":
      theme("#ffb02e", {
        onPrimary: "#14121a",
        bg: "#14121a",
        text: "#f7f2ea",
        surface: "#262130",
        radius: 20,
        motion: "side",
      });
      shop();
      return end(
        S(
          w("Convite", "Invitation"),
          w("Explica o gesto numa frase curta.", "Explain the gesture in one short sentence."),
          PIC("tshirt"),
          H(w("Gostas ou passas?", "Like it or skip it?"), "xl"),
          P(
            w(
              "Vê a coleção peça a peça. Arrasta para a direita o que queres.",
              "See the collection piece by piece. Drag what you want to the right.",
            ),
          ),
          GO(w("Ver a coleção", "See the collection"), { effect: "shine", size: "l" }),
        ),
        S(
          w("Coleção", "Collection"),
          w(
            "Entre 5 e 10 peças chega. Põe a mais forte em primeiro.",
            "5 to 10 items is enough. Put the strongest first.",
          ),
          CAT("", "swipe", [
            item(w("Camisola essencial", "Essential tee"), "tshirt", 8000, { ...colour, ...size }),
            item(w("Vestido de verão", "Summer dress"), "dress", 24000, size),
            item(w("Boné", "Cap"), "cap", 6000, colour),
            item(w("Ténis urbanos", "City trainers"), "shoe", 27000, {
              option1: w("Número", "Size"),
              values1: "37, 38, 39, 40, 41, 42, 43",
            }),
            item(w("Óculos", "Sunglasses"), "glasses", 9000),
            item(w("Relógio", "Watch"), "watch", 21000),
          ]),
          GO(w("Fechar a minha escolha", "Finish my picks")),
        ),
        ZONES(),
        ADDRESS(),
        ROUTE(),
        RECEIPT(),
        THANKS(),
      );
    case "kit":
      theme("#9c2f5f", { bg: "#fff6f2", radius: 22, font: "serif", cards: "flat", motion: "zoom" });
      shop();
      return end(
        S(
          w("Ideia", "Idea"),
          w(
            "Mostra uma caixa pronta para dar vontade de montar a própria.",
            "Show a finished box so people want to build their own.",
          ),
          PIC("gift"),
          H(w("Uma caixa feita por ti", "A box made by you"), "xl"),
          P(
            w(
              "Escolhe a caixa, o que vai dentro e um mimo final.",
              "Choose the box, what goes inside and a final treat.",
            ),
          ),
          GO(w("Começar a montar", "Start building")),
        ),
        S(
          w("A caixa", "The box"),
          w(
            "A base do preço. Mantém duas ou três opções.",
            "The base of the price. Keep two or three options.",
          ),
          CAT(w("1. Escolhe a caixa", "1. Choose the box"), "rows", [
            item(w("Caixa pequena", "Small box"), "box", 5000, {
              text: w("Leva 2 ou 3 artigos", "Holds 2 or 3 items"),
            }),
            item(w("Caixa grande", "Large box"), "gift", 8000, {
              text: w("Leva 4 a 6 artigos", "Holds 4 to 6 items"),
              badge: w("Com laço", "With ribbon"),
            }),
          ]),
          GO(),
        ),
        S(
          w("Dentro da caixa", "Inside the box"),
          tipShelf,
          CAT(w("2. O que vai lá dentro?", "2. What goes inside?"), "grid", [
            item(w("Perfume", "Perfume"), "perfume", 14000),
            item(w("Bolo pequeno", "Small cake"), "cake", 9000),
            item(w("Caneca", "Mug"), "coffee", 4000),
            item(w("Livro", "Book"), "book", 7000),
            item(w("Planta", "Plant"), "plant", 5000),
            item(w("Batom", "Lipstick"), "lipstick", 4500),
          ]),
          GO(),
        ),
        S(
          w("Mimo final", "Final treat"),
          w(
            "Um extra barato, sem obrigação. A pessoa pode seguir sem escolher.",
            "A cheap extra, no obligation. People can go on without choosing.",
          ),
          CAT(
            w("3. Juntas um mimo?", "3. Add a treat?"),
            "rows",
            [
              item(w("Cartão escrito à mão", "Handwritten card"), "mail", 1000),
              item(w("Flores", "Flowers"), "plant", 6000),
            ],
            { required: false },
          ),
          GO(w("Está pronta", "It is ready")),
        ),
        ZONES(),
        ADDRESS([
          field("textarea", "message", w("Mensagem para o cartão", "Message for the card"), false),
        ]),
        ROUTE(),
        RECEIPT(),
        THANKS(),
      );
    case "video":
      theme("#c81e1e", { font: "system", radius: 10, bar: "top", cards: "relief" });
      shop();
      return end(
        S(
          w("Vídeo", "Video"),
          w(
            "Cola o link do vídeo ou escolhe um dos teus VSL. O botão aparece no segundo que marcares.",
            "Paste the video link or choose one of your VSLs. The button shows at the second you set.",
          ),
          H(w("Vê como funciona", "See how it works")),
          B("video", {
            gate: true,
            unlock: 45,
            autoplay: true,
            waitText: w("O botão aparece durante o vídeo.", "The button shows during the video."),
          }),
          GO(w("Quero comprar agora", "I want to buy now"), {
            look: "relief",
            effect: "beat",
            size: "l",
          }),
        ),
        S(
          w("Oferta", "Offer"),
          w(
            "Só põe preço antigo se já vendeste mesmo a esse preço.",
            "Use an old price only if you really sold at that price.",
          ),
          CAT("", "single", [
            item(w("Nome do produto", "Product name"), "box", 24500, {
              old: 30000,
              badge: w("Preço do vídeo", "Video price"),
              text: w(
                "O que a pessoa acabou de ver no vídeo, em duas linhas.",
                "What people just saw in the video, in two lines.",
              ),
              tiers: [{ id: uid("i"), q: 2, price: 44000 }],
            }),
          ]),
          B("faq", {
            items: [
              [
                w("Como pago?", "How do I pay?"),
                w(
                  "Ao estafeta, quando receberes. Escreve aqui as formas que aceitas.",
                  "To the courier, on arrival. Write the ways you accept here.",
                ),
              ],
              [
                w("E se não gostar?", "What if I do not like it?"),
                w(
                  "Escreve aqui a tua política real de troca.",
                  "Write your real exchange policy here.",
                ),
              ],
            ].map(([q, a]) => ({ id: uid("i"), q, a })),
          }),
          GO(),
        ),
        ZONES(),
        ADDRESS(),
        ROUTE(),
        RECEIPT(),
        THANKS(),
      );
    case "food":
      theme("#a32a12", {
        bg: "#fffaf0",
        surface: "#ffffff",
        radius: 16,
        font: "rounded",
        cards: "shadow",
        motion: "fade",
      });
      shop({ validDays: 1 });
      return end(
        S(
          w("Menu", "Menu"),
          w(
            "Vai direto ao menu: quem tem fome não quer uma página de boas-vindas.",
            "Go straight to the menu: hungry people do not want a welcome page.",
          ),
          CAT(w("O que vai ser hoje?", "What will it be today?"), "rows", [
            item(w("Hambúrguer da casa", "House burger"), "burger", 6500, {
              text: w("Carne, queijo, alface e molho", "Beef, cheese, lettuce and sauce"),
              badge: w("Da casa", "House special"),
            }),
            item(w("Prato do dia", "Dish of the day"), "meal", 5500, {
              text: w("Escreve aqui o prato de hoje", "Write today’s dish here"),
            }),
            item(w("Bolo à fatia", "Slice of cake"), "cake", 2500),
          ]),
          GO(w("Escolher bebida", "Choose a drink")),
        ),
        S(
          w("Bebidas", "Drinks"),
          w("Sem obrigação de escolher.", "No obligation to choose."),
          CAT(
            w("E para beber?", "Something to drink?"),
            "grid",
            [
              item(w("Sumo natural", "Fresh juice"), "juice", 1800),
              item(w("Café", "Coffee"), "coffee", 800),
            ],
            { required: false },
          ),
          GO(),
        ),
        S(
          w("Como recebes", "How you get it"),
          w(
            "Levantar na loja sem taxa ou receber em casa.",
            "Pick up for free or get it delivered.",
          ),
          B("delivery", {
            question: w("Vens buscar ou levamos?", "Pick up or delivery?"),
            items: [
              zone(w("Levantar na loja", "Pick up"), 0, w("20 a 30 minutos", "20 to 30 minutes")),
              zone(
                w("Entrega perto", "Nearby delivery"),
                1000,
                w("40 a 60 minutos", "40 to 60 minutes"),
              ),
              zone(
                w("Entrega longe", "Far delivery"),
                2500,
                w("60 a 90 minutos", "60 to 90 minutes"),
              ),
            ],
          }),
        ),
        S(
          w("Dados", "Details"),
          w(
            "Pede só o necessário: quanto mais curto, mais pedidos.",
            "Ask only what you need: shorter forms bring more orders.",
          ),
          H(w("Para quem é o pedido?", "Who is it for?")),
          B("form", {
            fields: [
              field("text", "name", w("Nome", "Name")),
              field("phone", "phone", w("Telefone ou WhatsApp", "Phone or WhatsApp")),
              field(
                "textarea",
                "address",
                w("Morada, se for entrega", "Address, for delivery"),
                false,
              ),
              field(
                "text",
                "extra",
                w("Alergias ou pedidos especiais", "Allergies or special requests"),
                false,
              ),
            ],
            consentText: w(
              "Aceito ser contactado sobre este pedido.",
              "I agree to be contacted about this order.",
            ),
            consentRequired: true,
          }),
          GO(w("Calcular o total", "Work out the total")),
        ),
        ROUTE(w("A preparar o pedido", "Preparing the order"), [
          w("A confirmar o menu", "Checking the menu"),
          w("A calcular o tempo e o frete", "Working out time and delivery"),
        ]),
        RECEIPT(w("Pedir agora", "Order now")),
        THANKS("order"),
      );
    case "packs":
      theme("#3b3fb6", { radius: 12, cards: "shadow" });
      shop({
        service: true,
        prefix: "O",
        validDays: 15,
        payment: w("50% na adjudicação e 50% na entrega", "50% to start and 50% on completion"),
      });
      return end(
        S(
          w("Objetivo", "Goal"),
          w(
            "A resposta aparece junto do pedido, em Encomendas.",
            "The answer shows next to the request, in Orders.",
          ),
          H(w("Um orçamento em dois minutos", "A quote in two minutes"), "xl"),
          Q(
            w("O que precisas de alcançar?", "What do you need to achieve?"),
            [
              O(w("Vender mais", "Sell more"), "growth"),
              O(w("Ter uma imagem profissional", "Look professional"), "paint"),
              O(w("Organizar o negócio", "Organise the business"), "laptop"),
            ],
            { name: "goal" },
          ),
        ),
        S(
          w("Pacote", "Package"),
          w(
            "Três pacotes chegam. Diz o que está incluído e o prazo.",
            "Three packages are enough. Say what is included and the time.",
          ),
          CAT(w("Que pacote te serve?", "Which package suits you?"), "rows", [
            item(w("Essencial", "Essential"), "bulb", 60000, {
              text: w("O que inclui, em poucas palavras", "What it includes, in a few words"),
              max: 1,
            }),
            item(w("Profissional", "Professional"), "rocket", 120000, {
              text: w("Tudo do Essencial e mais isto", "All of Essential plus this"),
              max: 1,
            }),
            item(w("Completo", "Complete"), "trophy", 200000, {
              text: w("Tudo do Profissional e mais isto", "All of Professional plus this"),
              max: 1,
            }),
          ]),
          GO(),
        ),
        S(
          w("Extras", "Extras"),
          w(
            "Extras opcionais aumentam o valor médio sem pressionar.",
            "Optional extras raise the average without pressure.",
          ),
          CAT(
            w("Queres juntar algum extra?", "Want to add an extra?"),
            "grid",
            [
              item(w("Entrega urgente", "Rush delivery"), "clock", 25000, { max: 1 }),
              item(w("Sessão de fotos", "Photo session"), "camera", 40000, { max: 1 }),
              item(w("Vídeo curto", "Short video"), "megaphone", 35000, { max: 5 }),
              item(w("Formação", "Training"), "diploma", 30000, { max: 3 }),
            ],
            { required: false },
          ),
          GO(),
        ),
        S(
          w("Local", "Place"),
          w("A deslocação soma ao orçamento.", "Travel is added to the quote."),
          B("delivery", {
            question: w("Onde trabalhamos contigo?", "Where do we work with you?"),
            items: [
              zone(
                w("À distância", "Online"),
                0,
                w("início em 2 dias úteis", "starts in 2 working days"),
              ),
              zone(
                w("No teu espaço", "At your place"),
                10000,
                w("início em 5 dias úteis", "starts in 5 working days"),
              ),
              zone(w("Fora da cidade", "Out of town"), 0, w("a combinar", "to be agreed"), {
                ask: true,
              }),
            ],
          }),
        ),
        S(
          w("Dados", "Details"),
          w("Estes dados saem no orçamento.", "These details go on the quote."),
          H(w("Em nome de quem fazemos o orçamento?", "Who is the quote for?")),
          B("form", {
            fields: [
              field("text", "name", w("Nome", "Name")),
              field("text", "company", w("Empresa", "Company"), false),
              field("phone", "phone", "WhatsApp"),
              field("email", "email", "E-mail", false),
              field(
                "textarea",
                "brief",
                w("Conta-nos o essencial", "Tell us the essentials"),
                false,
              ),
            ],
            consentText: w(
              "Aceito ser contactado sobre este orçamento.",
              "I agree to be contacted about this quote.",
            ),
            consentRequired: true,
          }),
          GO(w("Calcular o orçamento", "Work out the quote")),
        ),
        LOAD(
          [
            w("A somar o pacote e os extras", "Adding the package and extras"),
            w("A calcular a deslocação", "Working out travel"),
            w("A preparar o documento", "Preparing the document"),
          ],
          {
            style: "ring",
            check: "brand",
            text: w("A preparar o teu orçamento", "Preparing your quote"),
          },
        ),
        RECEIPT(
          w("Pedir este orçamento", "Request this quote"),
          w("{{name}}, este é o teu orçamento", "{{name}}, this is your quote"),
          w("Válido por 15 dias.", "Valid for 15 days."),
        ),
        THANKS(
          "quote",
          w("Orçamento pronto, {{name}}!", "Your quote is ready, {{name}}!"),
          w(
            "Pedido **{{orderNumber}}**, no valor de **{{total}}**. Guarda o documento.",
            "Request **{{orderNumber}}**, for **{{total}}**. Save the document.",
          ),
        ),
      );
    case "salon":
      theme("#8a3f7c", {
        bg: "#fdf6fb",
        radius: 24,
        font: "serif",
        cards: "shadow",
        motion: "side",
      });
      shop({
        service: true,
        prefix: "M",
        payment: w("Pagamento no atendimento", "Payment at the appointment"),
      });
      return end(
        S(
          w("Serviços", "Services"),
          tipShelf,
          H(w("Tira um tempo para ti", "Take some time for yourself"), "xl"),
          CAT(w("O que vamos fazer?", "What shall we do?"), "rows", [
            item(w("Cabelo", "Hair"), "scissors", 12000, {
              text: w("Duração: 1 hora", "Takes 1 hour"),
              option1: w("Tipo", "Type"),
              values1: w("Corte, Tranças, Coloração", "Cut, Braids, Colour"),
              max: 1,
            }),
            item(w("Maquilhagem", "Make-up"), "lipstick", 15000, {
              text: w("Duração: 1 hora", "Takes 1 hour"),
              max: 5,
            }),
            item(w("Tratamento de pele", "Skin treatment"), "bottle", 18000, {
              text: w("Duração: 45 minutos", "Takes 45 minutes"),
              max: 1,
            }),
          ]),
          GO(),
        ),
        S(
          w("Onde", "Where"),
          w("Atender em casa do cliente tem taxa própria.", "Home visits have their own fee."),
          B("delivery", {
            question: w("Onde preferes?", "Where do you prefer?"),
            items: [
              zone(w("No nosso espaço", "At our place"), 0, ""),
              zone(w("Em tua casa", "At your home"), 5000, ""),
            ],
          }),
        ),
        S(
          w("Quando", "When"),
          w("A hora exata combina-se por WhatsApp.", "The exact time is agreed by WhatsApp."),
          Q(
            w("Que altura te dá mais jeito?", "What time suits you best?"),
            [
              O(w("Durante a semana, de manhã", "Weekday morning"), "sun"),
              O(w("Durante a semana, à tarde", "Weekday afternoon"), "coffee"),
              O(w("Sábado", "Saturday"), "calendar"),
            ],
            { name: "time" },
          ),
        ),
        S(
          w("Dados", "Details"),
          "",
          H(w("Em nome de quem marcamos?", "Who is the booking for?")),
          B("form", {
            fields: [
              field("text", "name", w("Nome", "Name")),
              field("phone", "phone", "WhatsApp"),
              field("date", "day", w("Dia preferido", "Preferred day")),
              field(
                "textarea",
                "address",
                w("Morada, se for em casa", "Address, for a home visit"),
                false,
              ),
            ],
            consentText: w(
              "Aceito ser contactado sobre esta marcação.",
              "I agree to be contacted about this booking.",
            ),
            consentRequired: true,
          }),
          GO(w("Ver o valor", "See the price")),
        ),
        LOAD(
          [
            w("A ver a agenda", "Checking the calendar"),
            w("A calcular o valor", "Working out the price"),
          ],
          { check: "brand", text: w("A preparar a tua marcação", "Preparing your booking") },
        ),
        RECEIPT(
          w("Pedir marcação", "Request booking"),
          w("{{name}}, confirma a tua marcação", "{{name}}, confirm your booking"),
          w(
            "A hora fica certa depois de a confirmarmos contigo.",
            "The time is final once we confirm it with you.",
          ),
        ),
        THANKS(
          "order",
          undefined,
          w(
            "Pedido **{{orderNumber}}** recebido. Confirmamos a hora contigo.",
            "Request **{{orderNumber}}** received. We will confirm the time with you.",
          ),
        ),
      );
    case "repair":
      theme("#0f4c81", { radius: 8, cards: "relief", bar: "top" });
      shop({
        service: true,
        prefix: "A",
        payment: w("Pagamento após a reparação", "Payment after the repair"),
      });
      return end(
        S(
          w("Aparelho", "Device"),
          w(
            "Imagens ajudam quem não sabe o nome técnico.",
            "Pictures help people who do not know the technical name.",
          ),
          H(w("O que precisa de arranjo?", "What needs fixing?"), "xl"),
          Q(
            "",
            [
              O(w("Ar condicionado", "Air conditioner"), "house"),
              O(w("Computador", "Computer"), "laptop"),
              O(w("Telemóvel", "Phone"), "phone"),
              O(w("Outro", "Other"), "tools"),
            ],
            { name: "device", ...CARDS },
          ),
        ),
        S(
          w("Avaria", "Fault"),
          w("O técnico já sai com a peça provável.", "The technician leaves with the likely part."),
          Q(
            w("O que está a acontecer?", "What is happening?"),
            [
              O(w("Não liga", "Does not turn on"), "bulb"),
              O(w("Liga, mas funciona mal", "Turns on but works badly"), "thinking"),
              O(w("Faz barulho ou aquece", "Noisy or gets hot"), "megaphone"),
              O(w("Está partido", "It is broken"), "sad"),
            ],
            { name: "fault", multiple: true, marker: true },
          ),
          GO(),
        ),
        S(
          w("Visita", "Visit"),
          w(
            "Diz o que a visita inclui e se desconta na reparação.",
            "Say what the visit includes and if it counts towards the repair.",
          ),
          CAT(w("Que visita precisas?", "Which visit do you need?"), "rows", [
            item(w("Visita normal", "Standard visit"), "calendar", 8000, {
              text: w("Diagnóstico no local", "On-site diagnosis"),
              max: 1,
            }),
            item(w("Visita urgente", "Urgent visit"), "clock", 15000, {
              text: w("Prioridade no próprio dia", "Same-day priority"),
              max: 1,
            }),
          ]),
          GO(),
        ),
        S(
          w("Zona", "Area"),
          w("A deslocação soma ao valor da visita.", "Travel is added to the visit price."),
          B("delivery", {
            question: w("Onde é a visita?", "Where is the visit?"),
            items: [
              zone(w("Zona 1", "Area 1"), 1500, w("em 24 horas", "within 24 hours")),
              zone(w("Zona 2", "Area 2"), 3000, w("em 48 horas", "within 48 hours")),
              zone(w("Outra zona", "Another area"), 0, w("a combinar", "to be agreed"), {
                ask: true,
              }),
            ],
          }),
        ),
        ADDRESS([], w("Quem nos recebe?", "Who will be there?")),
        ROUTE(w("A procurar técnico para **{{zone}}**", "Finding a technician for **{{zone}}**"), [
          w("A ver a rota", "Checking the route"),
          w("A calcular a deslocação", "Working out travel"),
        ]),
        RECEIPT(
          w("Pedir visita", "Request visit"),
          undefined,
          w(
            "A reparação é orçamentada depois do diagnóstico.",
            "The repair is quoted after the diagnosis.",
          ),
        ),
        THANKS(
          "quote",
          undefined,
          w(
            "Pedido **{{orderNumber}}** recebido. Ligamos para acertar a hora.",
            "Request **{{orderNumber}}** received. We will call to set the time.",
          ),
        ),
      );
  }
}
