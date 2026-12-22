// Ready-made funnels. Numbers are EXAMPLES for the user to replace, never market benchmarks.
import { newId, SCHEMA_VERSION } from './schema.js';

const L = (pt, en) => ({ pt, en });
// node: [key, type, label, x, y, data]     edge: [from, to, rate, kind, label]     stage: [label, x, w]
const awareness = {
  id: 'brand-awareness', name: L('Funil de consciência de marca', 'Brand awareness funnel'),
  goal: L('Fazer a marca ser conhecida, seguida e lembrada', 'Get the brand known, followed and remembered'),
  metric: 'engagements',
  stages: [[L('Atrair', 'Attract'), 0, 200], [L('Envolver', 'Engage'), 200, 360], [L('Criar comunidade', 'Build community'), 560, 420], [L('Ser lembrado', 'Be remembered'), 980, 420]],
  nodes: [
    ['ig', 'traffic.instagramAds', L('Instagram Ads', 'Instagram Ads'), 100, 60, { visitors: 8000, cost: 150000 }],
    ['tt', 'traffic.tiktok', L('TikTok', 'TikTok'), 100, 200, { visitors: 3000 }],
    ['yt', 'traffic.youtube', L('YouTube', 'YouTube'), 100, 340, { visitors: 1500 }],
    ['inf', 'traffic.influencer', L('Influenciador', 'Influencer'), 100, 480, { visitors: 2500, cost: 100000 }],
    ['video', 'page.landing', L('Página da história da marca', 'Brand story page'), 320, 270],
    ['watch', 'action.watch', L('Assistiu ao vídeo', 'Watched the video'), 500, 160],
    ['follow', 'action.follow', L('Seguiu a marca', 'Followed the brand'), 680, 160],
    ['opt', 'page.optin', L('Convite para a comunidade', 'Community invitation'), 680, 360],
    ['lead', 'action.lead', L('Contacto captado', 'Lead captured'), 850, 360],
    ['group', 'message.group', L('Comunidade no WhatsApp', 'WhatsApp community'), 1050, 360],
    ['content', 'message.broadcast', L('Conteúdo semanal', 'Weekly content'), 1210, 360],
    ['share', 'action.share', L('Partilhou com amigos', 'Shared with friends'), 1210, 160],
    ['survey', 'page.survey', L('Pesquisa: lembras-te da marca?', 'Brand recall survey'), 1370, 360],
    ['rmk', 'traffic.remarketing', L('Remarketing a quem viu', 'Remarketing to viewers'), 500, 520, { cost: 50000 }],
  ],
  edges: [
    ['ig', 'video', 40], ['tt', 'video', 30], ['yt', 'video', 35], ['inf', 'video', 45],
    ['video', 'watch', 50], ['video', 'rmk', 40, 'followup'], ['watch', 'follow', 30], ['watch', 'opt', 25],
    ['rmk', 'opt', 15, 'followup'], ['opt', 'lead', 35], ['lead', 'group', 80],
    ['group', 'content', 90], ['content', 'share', 10], ['content', 'survey', 25],
  ],
};

const whatsapp = {
  id: 'whatsapp-sales', name: L('Venda consultiva no WhatsApp', 'WhatsApp consultative sale'),
  goal: L('Transformar conversas em vendas de serviços ou encomendas', 'Turn chats into service sales or orders'),
  metric: 'profit',
  stages: [[L('Atrair', 'Attract'), 0, 200], [L('Conversar e qualificar', 'Chat and qualify'), 200, 440], [L('Propor', 'Propose'), 640, 200], [L('Fechar', 'Close'), 840, 400], [L('Entregar e repetir', 'Deliver and repeat'), 1240, 200]],
  nodes: [
    ['fb', 'traffic.facebookAds', L('Facebook Ads', 'Facebook Ads'), 100, 60, { visitors: 1200, cost: 120000 }],
    ['igo', 'traffic.instagram', L('Instagram', 'Instagram'), 100, 200, { visitors: 800 }],
    ['ref', 'traffic.referral', L('Indicação', 'Referral'), 100, 340, { visitors: 100 }],
    ['bio', 'page.bio', L('Link na bio', 'Link in bio'), 300, 200],
    ['chat', 'action.chat', L('Conversa iniciada', 'Chat started'), 450, 200],
    ['qual', 'action.qualified', L('Cliente qualificado', 'Qualified'), 590, 200],
    ['nurture', 'message.broadcast', L('Novidades a quem autorizou', 'Updates to those who opted in'), 450, 420],
    ['prop', 'action.proposal', L('Proposta enviada', 'Proposal sent'), 740, 200],
    ['follow', 'message.whatsapp', L('Acompanhamento em 24h', 'Follow-up in 24h'), 740, 420],
    ['buy', 'action.purchase', L('Pagamento confirmado', 'Payment confirmed'), 1000, 200, { price: 45000 }],
    ['mcx', 'payment.multicaixa', L('Multicaixa Express', 'Multicaixa Express'), 1160, 60],
    ['tra', 'payment.transfer', L('Transferência', 'Bank transfer'), 1160, 340],
    ['del', 'misc.delivery', L('Entrega', 'Delivery'), 1340, 200],
    ['testi', 'misc.testimonial', L('Pedir testemunho e indicação', 'Ask for testimonial and referral'), 1340, 400],
  ],
  edges: [
    ['fb', 'bio', 60], ['igo', 'bio', 25], ['ref', 'bio', 90], ['bio', 'chat', 40],
    ['chat', 'qual', 45], ['chat', 'nurture', 55, 'no', L('Ainda não', 'Not yet')], ['nurture', 'qual', 10, 'followup'],
    ['qual', 'prop', 80], ['prop', 'buy', 25], ['prop', 'follow', 60, 'no', L('Sem resposta', 'No reply')], ['follow', 'buy', 15, 'followup'],
    ['buy', 'mcx', null, 'link'], ['buy', 'tra', null, 'link'], ['buy', 'del', 100], ['del', 'testi', 50, 'followup'],
  ],
};

const launch = {
  id: 'course-launch', name: L('Lançamento de curso', 'Course launch'),
  goal: L('Vender um curso com aulas gratuitas e carrinho aberto por poucos dias', 'Sell a course with free lessons and a short open cart'),
  metric: 'profit',
  stages: [[L('Atrair', 'Attract'), 0, 200], [L('Captar', 'Capture'), 200, 340], [L('Aquecer', 'Warm up'), 540, 480], [L('Vender', 'Sell'), 1020, 490], [L('Aluno', 'Student'), 1510, 180]],
  nodes: [
    ['ig', 'traffic.instagramAds', L('Instagram Ads', 'Instagram Ads'), 100, 60, { visitors: 5000, cost: 200000 }],
    ['yt', 'traffic.youtube', L('YouTube', 'YouTube'), 100, 200, { visitors: 1500 }],
    ['list', 'traffic.list', L('Lista própria', 'Own list'), 100, 340, { visitors: 1000 }],
    ['opt', 'page.optin', L('Inscrição gratuita', 'Free registration'), 300, 200],
    ['lead', 'action.lead', L('Inscrito', 'Registered'), 460, 200],
    ['group', 'message.group', L('Grupo do lançamento', 'Launch group'), 460, 420],
    ['l1', 'page.lesson', L('Aula 1: a oportunidade', 'Lesson 1: the opportunity'), 620, 200],
    ['l2', 'page.lesson', L('Aula 2: o método', 'Lesson 2: the method'), 780, 200],
    ['l3', 'page.lesson', L('Aula 3: na prática', 'Lesson 3: in practice'), 940, 200],
    ['sales', 'page.salesVideo', L('Página de vendas', 'Sales page'), 1120, 200],
    ['mail', 'message.sequence', L('Emails de carrinho aberto', 'Open-cart emails'), 1120, 440],
    ['co', 'page.checkout', L('Checkout', 'Checkout'), 1300, 200],
    ['buy', 'action.purchase', L('Matrícula paga', 'Enrolment paid'), 1450, 200, { price: 25000 }],
    ['mem', 'page.members', L('Área de membros', 'Members area'), 1610, 200],
  ],
  edges: [
    ['ig', 'opt', 50], ['yt', 'opt', 30], ['list', 'opt', 40], ['opt', 'lead', 40],
    ['lead', 'l1', 60], ['lead', 'group', 70, 'followup'], ['group', 'l1', 15, 'followup'],
    ['l1', 'l2', 65], ['l2', 'l3', 70], ['l3', 'sales', 60], ['sales', 'co', 20],
    ['sales', 'mail', 80, 'no', L('Não comprou', 'Did not buy')], ['mail', 'co', 8, 'followup'],
    ['co', 'buy', 55], ['buy', 'mem', 100],
  ],
};

const direct = {
  id: 'direct-offer', name: L('Venda direta com upsell', 'Direct sale with upsell'),
  goal: L('Vender um produto e aumentar o valor de cada compra', 'Sell a product and raise the value of each order'),
  metric: 'profit',
  stages: [[L('Atrair', 'Attract'), 0, 200], [L('Convencer', 'Persuade'), 200, 200], [L('Comprar', 'Buy'), 400, 400], [L('Aumentar o valor', 'Raise order value'), 800, 440], [L('Agradecer', 'Thank'), 1240, 200]],
  nodes: [
    ['fb', 'traffic.facebookAds', L('Facebook Ads', 'Facebook Ads'), 100, 100, { visitors: 4000, cost: 180000 }],
    ['gg', 'traffic.google', L('Google', 'Google'), 100, 300, { visitors: 1000 }],
    ['sales', 'page.sales', L('Página de vendas', 'Sales page'), 300, 200],
    ['co', 'page.checkout', L('Checkout', 'Checkout'), 480, 200],
    ['aband', 'action.abandoned', L('Abandonou', 'Abandoned'), 480, 400],
    ['rec', 'message.whatsapp', L('Mensagem de recuperação', 'Recovery message'), 660, 400],
    ['buy', 'action.purchase', L('Compra', 'Purchase'), 720, 200, { price: 15000 }],
    ['bump', 'action.extra', L('Order bump', 'Order bump'), 720, 10, { price: 4000 }],
    ['up', 'page.upsell', L('Upsell', 'Upsell'), 900, 200],
    ['upy', 'action.extra', L('Aceitou o upsell', 'Took the upsell'), 1080, 100, { price: 20000 }],
    ['down', 'page.downsell', L('Downsell', 'Downsell'), 1000, 440],
    ['downy', 'action.extra', L('Aceitou o downsell', 'Took the downsell'), 1190, 440, { price: 8000 }],
    ['ty', 'page.thanks', L('Página de obrigado', 'Thank-you page'), 1340, 200],
  ],
  edges: [
    ['fb', 'sales', 60], ['gg', 'sales', 55], ['sales', 'co', 12], ['co', 'buy', 45],
    ['co', 'aband', 55, 'no'], ['aband', 'rec', 90, 'followup'], ['rec', 'buy', 12, 'followup'],
    ['buy', 'bump', 25, 'followup'], ['buy', 'up', 100], ['up', 'upy', 15, 'flow', L('Sim', 'Yes')],
    ['up', 'down', 85, 'no', L('Não', 'No')], ['down', 'downy', 12, 'flow', L('Sim', 'Yes')], ['down', 'ty', 88, 'no', L('Não', 'No')],
    ['upy', 'ty', 100], ['downy', 'ty', 100],
  ],
};

export const TEMPLATES = [awareness, whatsapp, launch, direct];

/** New independent funnel with fresh ids; editing it never touches the template. */
export function instantiateTemplate(id, { locale = 'pt', currency = 'AOA' } = {}) {
  const tpl = TEMPLATES.find((x) => x.id === id);
  if (!tpl) throw new Error('Unknown template: ' + id);
  const ids = Object.fromEntries(tpl.nodes.map(([k]) => [k, newId('n')])), tr = (l) => (l ? l[locale] ?? l.pt : '');
  return {
    schemaVersion: SCHEMA_VERSION, id: newId('funnel'), templateId: id, name: tr(tpl.name), currency, locale,
    nodes: tpl.nodes.map(([k, type, label, x, y, data]) => ({ id: ids[k], type, label: tr(label), x, y, data: { ...data } })),
    edges: tpl.edges.map(([a, b, rate, kind = 'flow', label]) => ({ id: newId('e'), from: ids[a], to: ids[b], rate, kind, label: tr(label) })),
    stages: tpl.stages.map(([label, x, w]) => ({ id: newId('s'), label: tr(label), x, w })), notes: [],
  };
}
