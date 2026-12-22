// Original starting points. Texts are neutral examples that the user is expected to rewrite.
import { newFunnel, newStep, newBlock } from './schema.js';
import { uid } from './engine.js';
import { autoLayout } from './flow.js';

export const TEMPLATES = ['diagnosis', 'recommend', 'bridge', 'blank'];
export const templateName = (id, lang) => ({ diagnosis: ['Diagnóstico com perfil', 'Diagnosis with profile'], recommend: ['Recomendar o produto certo', 'Recommend the right product'], bridge: ['Convite para grupo de WhatsApp', 'WhatsApp group invitation'], blank: ['Começar do zero', 'Start from scratch'] })[id][lang === 'pt' ? 0 : 1];

export function fromTemplate(id, t) {
  const pt = t.lang === 'pt', w = (a, b) => (pt ? a : b), f = newFunnel(t, templateName(id, t.lang));
  if (id === 'blank') return autoLayout(f);
  const B = (type, props = {}, more = {}) => { const b = newBlock(type, t); Object.assign(b.props, props); return Object.assign(b, more); };
  const S = (title, ...blocks) => newStep(t, title, blocks);
  const O = (label, emoji, points, more = {}) => ({ id: uid('o'), label, value: '', emoji, image: '', points, profile: '', target: null, ...more });
  const to = (s) => ({ type: 'step', id: s.id }), wa = (message) => ({ type: 'whatsapp', phone: '', message });
  const done = (steps) => { f.steps = steps; f.startId = steps[0].id; steps.at(-1).last = true; return autoLayout(f); };

  if (id === 'bridge') {
    return done([S(w('Convite', 'Invitation'), B('heading', { text: w('Recebe as melhores promoções **antes de toda a gente**', 'Get the best deals **before everyone else**'), size: 'xl' }), B('text', { text: w('Entra no grupo gratuito e recebe uma oferta escolhida por dia.', 'Join the free group and get one hand-picked deal a day.') }), B('button', { text: w('Quero entrar no grupo', 'I want to join'), pulse: true, event: 'Contact', target: { type: 'url', url: '', newTab: false, sidParam: '' } }), B('benefits', { items: [w('Só produtos verificados', 'Checked products only'), w('Sem mensagens a toda a hora', 'No messages all day long'), w('Podes sair quando quiseres', 'Leave whenever you like')].map((text) => ({ id: uid('i'), text })) }))]);
  }

  if (id === 'recommend') {
    const a = S(w('Resultado A', 'Result A'), B('heading', { text: w('O ideal para ti é o **Plano Essencial**', 'The best fit for you is the **Essential Plan**') }), B('price', { title: w('Plano Essencial', 'Essential Plan'), price: '15.000' }), B('button', { text: w('Quero este', 'I want this one'), event: 'InitiateCheckout', target: wa(w('Olá! Fiz o quiz e quero o Plano Essencial.', 'Hi! I took the quiz and want the Essential Plan.')) }));
    const b = S(w('Resultado B', 'Result B'), B('heading', { text: w('O ideal para ti é o **Plano Completo**', 'The best fit for you is the **Complete Plan**') }), B('price', { title: w('Plano Completo', 'Complete Plan'), price: '45.000' }), B('button', { text: w('Quero este', 'I want this one'), event: 'InitiateCheckout', target: wa(w('Olá! Fiz o quiz e quero o Plano Completo.', 'Hi! I took the quiz and want the Complete Plan.')) }));
    const q1 = S(w('Objetivo', 'Goal'), B('choice', { question: w('O que procuras?', 'What are you looking for?'), name: 'goal', layout: 'cards', marker: false, options: [O(w('Começar', 'To start'), '🌱', 5), O(w('Crescer', 'To grow'), '🚀', 20)] }));
    const q2 = S(w('Experiência', 'Experience'), B('choice', { question: w('Há quanto tempo fazes isto?', 'How long have you done this?'), name: 'experience', options: [O(w('Ainda não comecei', 'Not started yet'), '', 0), O(w('Menos de um ano', 'Under a year'), '', 10), O(w('Mais de um ano', 'Over a year'), '', 20)] }));
    const load = S(w('Análise', 'Analysis'), B('loading', { seconds: 3 }));
    load.routes = [{ id: uid('r'), rule: { match: 'all', when: [{ var: 'score', op: 'gte', value: '25' }] }, target: to(b) }]; load.next = to(a); a.last = true;
    return done([q1, q2, load, a, b]);
  }

  // diagnosis: profile by answers, one branch, lead capture and a result that uses the answers
  f.name = w('O que trava as tuas vendas?', 'What is holding your sales back?');
  f.settings.title = f.name;
  f.settings.description = w('Responde a quatro perguntas e descobre onde estás a perder clientes.', 'Answer four questions and find out where you lose customers.');
  f.profiles = [
    { id: 'attract', name: w('Falta de público', 'Not enough audience'), text: w('Tens uma boa oferta, mas pouca gente a vê. O primeiro passo é trazer visitas certas todos os dias.', 'Your offer is good but few people see it. The first step is bringing the right visitors every day.') },
    { id: 'convert', name: w('Conversas que não fecham', 'Chats that do not close'), text: w('As pessoas chegam e perguntam, mas não compram. O primeiro passo é melhorar a oferta e a resposta.', 'People arrive and ask, but do not buy. The first step is a better offer and better replies.') },
    { id: 'repeat', name: w('Clientes que não voltam', 'Customers who do not return'), text: w('Vendes uma vez e recomeças do zero. O primeiro passo é ter um plano para vender de novo a quem já comprou.', 'You sell once and start again from zero. The first step is a plan to sell again to past buyers.') },
  ];
  const start = S(w('Boas-vindas', 'Welcome'), B('heading', { text: w('O que está a **travar as tuas vendas?**', 'What is **holding your sales back?**'), size: 'xl' }), B('text', { text: w('Responde a quatro perguntas rápidas e recebe um diagnóstico feito para o teu negócio.', 'Answer four quick questions and get a diagnosis made for your business.') }), B('button', { text: w('Começar o diagnóstico', 'Start the diagnosis') }), B('text', { text: w('Demora menos de 1 minuto', 'Takes under 1 minute'), size: 's' }));
  const kind = S(w('Tipo de negócio', 'Kind of business'), B('choice', { question: w('O que vendes?', 'What do you sell?'), name: 'business', layout: 'cards', marker: false, options: [O(w('Produtos', 'Products'), '📦', 0), O(w('Serviços', 'Services'), '🛠️', 0), O(w('Cursos', 'Courses'), '🎓', 0), O(w('Ainda nada', 'Nothing yet'), '🌱', 0)] }));
  const beginner = S(w('Quem está a começar', 'Just starting'), B('heading', { text: w('Boa altura para começar bem', 'A good time to start well') }), B('alert', { tone: 'success', text: w('Quem escolhe o público **antes** do produto evita muito dinheiro parado em stock.', 'Choosing the audience **before** the product avoids money stuck in stock.') }), B('button'));
  const pain = S(w('Maior dificuldade', 'Biggest difficulty'), B('choice', { question: w('Qual destas frases é mais tua?', 'Which of these sounds most like you?'), name: 'pain', options: [O(w('Quase ninguém vê o que publico', 'Hardly anyone sees my posts'), '👀', 10, { profile: 'attract' }), O(w('Perguntam o preço e desaparecem', 'They ask the price and vanish'), '💬', 20, { profile: 'convert' }), O(w('Compram uma vez e não voltam', 'They buy once and never return'), '🔁', 30, { profile: 'repeat' })] }));
  const tried = S(w('O que já tentaste', 'What you tried'), B('choice', { question: w('O que já experimentaste?', 'What have you tried?'), help: w('Podes escolher mais do que uma', 'You can choose more than one'), name: 'tried', multiple: true, options: [O(w('Anúncios pagos', 'Paid ads'), '📣', 10, { profile: 'convert' }), O(w('Publicar todos os dias', 'Posting every day'), '📱', 5, { profile: 'attract' }), O(w('Listas de WhatsApp', 'WhatsApp lists'), '🟢', 10, { profile: 'repeat' }), O(w('Nada disto', 'None of these'), '🙈', 0)] }), B('button'));
  const load = S(w('Análise', 'Analysis'), B('loading', { seconds: 4, items: [w('A ler as tuas respostas', 'Reading your answers'), w('A identificar o teu perfil', 'Finding your profile'), w('A preparar o teu plano', 'Preparing your plan')].map((text) => ({ id: uid('i'), text })) }));
  const lead = S(w('Contacto', 'Contact'), B('heading', { text: w('O teu diagnóstico está pronto', 'Your diagnosis is ready') }), B('text', { text: w('Para onde enviamos o plano completo?', 'Where should we send the full plan?') }), B('form'), B('button', { text: w('Ver o meu resultado', 'See my result') }));
  const result = S(w('Resultado e oferta', 'Result and offer'), B('heading', { text: w('{{name|Olá}}, o teu travão é: **{{profile|por definir}}**', '{{name|Hello}}, what holds you back: **{{profile|to be defined}}**') }), B('chart', { left: w('A começar', 'Starting'), right: w('A vender todos os dias', 'Selling every day') }), B('text', { text: '{{profileText}}', align: 'left' }), B('price', { title: w('Sessão de plano de vendas', 'Sales plan session'), price: '25.000', note: w('45 minutos por videochamada', '45 minutes by video call') }), B('button', { text: w('Quero o meu plano', 'I want my plan'), pulse: true, event: 'Contact', target: wa(w('Olá! Fiz o diagnóstico e deu "{{profile}}". Quero saber mais.', 'Hi! My diagnosis was "{{profile}}". I want to know more.')) }));
  kind.blocks[0].props.options[3].target = to(beginner); kind.next = to(pain); beginner.next = to(pain);
  return done([start, kind, beginner, pain, tried, load, lead, result]);
}

// Invented visits for demos and tests. Never mix them with real ones.
export function sampleEvents(f, n = 240, now = Date.now(), seed = 7) {
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, out = [], names = ['Ana', 'Mateus', 'Luísa', 'Carlos', 'Teresa', 'Nelson', 'Marta', 'Paulo'];
  for (let i = 0; i < n; i++) {
    const sid = 'demo-s' + i, vid = 'demo-v' + i; let at = now - Math.floor(rnd() * 6.5 * 86_400_000) - 400_000, k = 0; const seen = [];
    const push = (type, extra = {}) => { out.push({ id: `demo-${i}-${k++}`, sid, vid, type, at, ...extra }); at += 2000 + Math.floor(rnd() * 9000); };
    push('view', { data: { device: rnd() < 0.86 ? 'mobile' : 'desktop', params: rnd() < 0.55 ? { utm_source: 'facebook', utm_campaign: 'diagnostico-dez' } : rnd() < 0.5 ? { utm_source: 'instagram' } : {} } });
    for (const s of f.steps) {
      const branch = f.steps[2]?.id === s.id; if (branch && out.findLast((e) => e.sid === sid && e.type === 'answer')?.data.value !== f.steps[1].blocks[0].props.options?.[3]?.id) continue;
      seen.push(s.id); push('step', { stepId: s.id, data: { history: [...seen] } });
      const form = s.blocks.find((b) => b.type === 'form'), choice = s.blocks.find((b) => b.type === 'choice');
      if (rnd() < (form ? 0.38 : s === f.steps[0] ? 0.2 : 0.07)) break;
      if (choice) { const o = choice.props.options, pick = o[Math.floor(rnd() ** 1.5 * o.length)].id; push('answer', { stepId: s.id, blockId: choice.id, data: { value: choice.props.multiple ? [pick] : pick } }); }
      if (form) push('lead', { stepId: s.id, data: { fields: { name: names[i % names.length] + ' (exemplo)', phone: '000 000 ' + String(i).padStart(3, '0'), consent: true } } });
      if (s === f.steps.at(-1)) { push('complete', { stepId: s.id }); if (rnd() < 0.42) push('click', { stepId: s.id }); }
    }
  }
  return out;
}
