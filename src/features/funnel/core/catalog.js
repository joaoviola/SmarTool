// Every element the user can drop on the funnel canvas.
// SHAPE tells the category, GLYPH tells the meaning, COLOUR tells the platform or outcome.
// metric: 'lead' | 'sale' (first order) | 'extra' (bump/upsell) | 'engage' - read by forecast.js
// brand:  key in brand-icons.generated.js; `glyph` is the fallback when it is missing.

export const CATEGORIES = [
  { id: 'page',    shape: 'window',   pt: 'Páginas',    en: 'Pages' },
  { id: 'traffic', shape: 'circle',   pt: 'Tráfego',    en: 'Traffic' },
  { id: 'action',  shape: 'hexagon',  pt: 'Ações',      en: 'Actions' },
  { id: 'message', shape: 'squircle', pt: 'Mensagens',  en: 'Messages' },
  { id: 'payment', shape: 'ticket',   pt: 'Pagamentos', en: 'Payments' },
  { id: 'misc',    shape: 'tile',     pt: 'Outros',     en: 'Other' },
];

const el = (id, pt, en, hintPt, hintEn, rest) =>
  ({ id, category: id.split('.')[0], name: { pt, en }, hint: { pt: hintPt, en: hintEn }, ...rest });

// Wireframe ops for pages: [op, y, ...args], drawn by icons.js inside a 96x120 window.
const page = (id, pt, en, hp, he, wire) => el('page.' + id, pt, en, hp, he, { wire });
const pages = [
  page('landing', 'Landing page', 'Landing page', 'Primeira página que o visitante vê', 'First page the visitor sees',
    [['image', 22, 34], ['lines', 64, 2], ['cta', 92]]),
  page('optin', 'Página de captura', 'Opt-in page', 'Recolhe nome, email ou WhatsApp', 'Collects name, email or phone',
    [['lines', 24, 2], ['field', 46], ['field', 62], ['cta', 84, 'lead']]),
  page('sales', 'Página de vendas', 'Sales page', 'Apresenta a oferta em texto longo', 'Long-form offer page',
    [['image', 22, 20], ['lines', 48, 2], ['cols', 62], ['cta', 94, 'good']]),
  page('salesVideo', 'Vídeo de vendas', 'Sales video', 'Vídeo que apresenta a oferta (VSL)', 'Video that presents the offer (VSL)',
    [['video', 22, 42], ['lines', 72, 2], ['cta', 94, 'good']]),
  page('checkout', 'Checkout', 'Checkout', 'Onde o cliente preenche e paga', 'Where the customer pays',
    [['glyph', 20, 'shopping-cart', 24], ['field', 50], ['field', 66], ['cta', 92, 'good']]),
  page('upsell', 'Upsell', 'Upsell', 'Oferta extra, mais cara, após a compra', 'Higher offer after the purchase',
    [['glyph', 22, 'trending-up', 36], ['lines', 64, 2], ['two', 90]]),
  page('downsell', 'Downsell', 'Downsell', 'Oferta mais barata para quem recusou', 'Cheaper offer for those who declined',
    [['glyph', 22, 'trending-down', 36], ['lines', 64, 2], ['two', 90]]),
  page('thanks', 'Página de obrigado', 'Thank-you page', 'Confirma a ação e indica o próximo passo', 'Confirms the action and gives the next step',
    [['glyph', 26, 'circle-check-big', 40], ['lines', 76, 3]]),
  page('webinar', 'Webinar / Live', 'Webinar / Live', 'Aula ou apresentação ao vivo', 'Live class or presentation',
    [['video', 22, 40, 'radio'], ['avatars', 74], ['cta', 94]]),
  page('replay', 'Gravação', 'Replay', 'Gravação da live, disponível por tempo limitado', 'Recording of the live session',
    [['video', 22, 40, 'rotate-ccw'], ['lines', 72, 2], ['cta', 94]]),
  page('lesson', 'Aula gratuita (CPL)', 'Free lesson', 'Conteúdo de pré-lançamento', 'Pre-launch content',
    [['video', 22, 40, 'graduation-cap'], ['lines', 72, 4]]),
  page('blog', 'Artigo / Blog', 'Blog post', 'Conteúdo escrito que atrai e educa', 'Written content that attracts and educates',
    [['lines', 24, 1], ['image', 34, 24], ['lines', 66, 6]]),
  page('download', 'Download', 'Download', 'Entrega o material gratuito', 'Delivers the free material',
    [['glyph', 26, 'download', 40], ['lines', 74, 1], ['cta', 90]]),
  page('survey', 'Questionário', 'Survey', 'Perguntas para conhecer ou qualificar', 'Questions to learn or qualify',
    [['checks', 26, 4], ['cta', 94]]),
  page('calendar', 'Agendamento', 'Booking page', 'O cliente escolhe dia e hora', 'Customer picks a date and time',
    [['grid', 26, 5, 5], ['cta', 94]]),
  page('members', 'Área de membros', 'Members area', 'Onde o aluno acede às aulas', 'Where students access lessons',
    [['glyph', 20, 'lock-keyhole', 22], ['tiles', 48]]),
  page('store', 'Loja / Catálogo', 'Store / Catalogue', 'Vários produtos para escolher', 'Several products to choose from',
    [['tiles', 24, 'shopping-bag'], ['cta', 94, 'good']]),
  page('bio', 'Link na bio', 'Link in bio', 'Página com vários botões', 'Page with several buttons',
    [['avatar', 24], ['bars', 54, 4]]),
  page('popup', 'Pop-up', 'Pop-up', 'Janela que aparece por cima da página', 'Window that appears over the page',
    [['lines', 24, 9], ['popup', 38]]),
];

const traffic = (id, pt, en, hp, he, glyph, color, brand, paid) =>
  el('traffic.' + id, pt, en, hp, he, { glyph, color, brand, paid: !!paid, source: true });
const soc = (id, name, glyph, color, brand = id) =>
  traffic(id, name, name, `Pessoas que chegam pelo ${name} sem anúncio`, `Visitors from ${name}, not paid`, glyph, color, brand);
const ads = (id, name, glyph, color, brand) =>
  traffic(id, `${name} Ads`, `${name} Ads`, `Anúncios pagos no ${name}`, `Paid ads on ${name}`, glyph, color, brand, true);
const gen = (id, pt, en, hp, he, glyph, paid) => traffic(id, pt, en, hp, he, glyph, null, undefined, paid);
const trafficSources = [
  soc('facebook', 'Facebook', 'users', '#0866FF'),       ads('facebookAds', 'Facebook', 'users', '#0866FF', 'facebook'),
  soc('instagram', 'Instagram', 'camera', '#E1306C'),    ads('instagramAds', 'Instagram', 'camera', '#E1306C', 'instagram'),
  soc('whatsapp', 'WhatsApp', 'message-circle', '#1FA855'), ads('whatsappAds', 'WhatsApp', 'message-circle', '#1FA855', 'whatsapp'),
  soc('youtube', 'YouTube', 'play', '#E60000'),          ads('youtubeAds', 'YouTube', 'play', '#E60000', 'youtube'),
  soc('tiktok', 'TikTok', 'music', '#111111'),           ads('tiktokAds', 'TikTok', 'music', '#111111', 'tiktok'),
  soc('google', 'Google', 'search', '#4285F4'),          ads('googleAds', 'Google', 'search', '#4285F4', 'googleads'),
  soc('linkedin', 'LinkedIn', 'briefcase', '#0A66C2'),   soc('messenger', 'Messenger', 'messages-square', '#0866FF'),
  soc('telegram', 'Telegram', 'send', '#26A5E4'),        soc('x', 'X', 'hash', '#111111'),
  soc('threads', 'Threads', 'at-sign', '#111111'),       soc('pinterest', 'Pinterest', 'pin', '#BD081C'),
  gen('influencer', 'Influenciador', 'Influencer', 'Alguém com público que recomenda', 'Someone with an audience who recommends you', 'star', true),
  gen('affiliate', 'Afiliados', 'Affiliates', 'Parceiros que ganham comissão', 'Partners earning commission', 'share-2', true),
  gen('referral', 'Indicação', 'Referral', 'Clientes que trazem amigos', 'Customers who bring friends', 'heart-handshake'),
  gen('list', 'Lista própria', 'Own list', 'Contactos que já tens', 'Contacts you already have', 'contact'),
  gen('event', 'Evento / Feira', 'Event', 'Contactos feitos presencialmente', 'Contacts made in person', 'ticket', true),
  gen('flyer', 'Cartaz / QR code', 'Flyer / QR code', 'Material impresso com código', 'Printed material with a code', 'qr-code', true),
  gen('radio', 'Rádio / TV', 'Radio / TV', 'Publicidade em meios tradicionais', 'Traditional media advertising', 'radio-tower', true),
  gen('podcast', 'Podcast', 'Podcast', 'Ouvintes de um programa', 'Listeners of a show', 'podcast'),
  gen('direct', 'Acesso direto', 'Direct', 'Pessoas que escrevem o teu endereço', 'People who type your address', 'mouse-pointer-2'),
  gen('remarketing', 'Remarketing', 'Remarketing', 'Anúncios para quem já te visitou', 'Ads to people who already visited', 'refresh-cw', true),
];

const act = (id, pt, en, hp, he, glyph, tone, metric) =>
  el('action.' + id, pt, en, hp, he, { glyph, tone, metric });
const actions = [
  act('purchase', 'Compra', 'Purchase', 'O cliente pagou o produto principal', 'Customer paid for the main product', 'badge-dollar-sign', 'good', 'sale'),
  act('extra', 'Compra extra', 'Extra purchase', 'Aceitou order bump, upsell ou downsell', 'Accepted a bump, upsell or downsell', 'circle-plus', 'good', 'extra'),
  act('lead', 'Contacto captado', 'Lead captured', 'Deixou o contacto', 'Left their contact', 'user-plus', 'lead', 'lead'),
  act('form', 'Formulário enviado', 'Form submitted', 'Preencheu um formulário', 'Filled in a form', 'clipboard-check', 'lead'),
  act('click', 'Clique no botão', 'Button click', 'Clicou na chamada para ação', 'Clicked the call to action', 'mouse-pointer-click', 'neutral'),
  act('watch', 'Assistiu ao vídeo', 'Watched video', 'Viu o vídeo até ao ponto definido', 'Watched up to the set point', 'circle-play', 'neutral', 'engage'),
  act('follow', 'Seguiu a marca', 'Followed', 'Começou a seguir a página', 'Started following', 'bell-plus', 'neutral', 'engage'),
  act('share', 'Partilhou', 'Shared', 'Partilhou com outras pessoas', 'Shared with others', 'forward', 'neutral', 'engage'),
  act('chat', 'Conversa iniciada', 'Chat started', 'Enviou a primeira mensagem', 'Sent the first message', 'message-square-text', 'lead', 'lead'),
  act('qualified', 'Cliente qualificado', 'Qualified', 'Tem interesse, necessidade e orçamento', 'Has interest, need and budget', 'user-check', 'lead'),
  act('booking', 'Reunião marcada', 'Meeting booked', 'Marcou uma conversa', 'Booked a call', 'calendar-check', 'lead'),
  act('proposal', 'Proposta enviada', 'Proposal sent', 'Recebeu orçamento ou proposta', 'Received a quote', 'file-text', 'neutral'),
  act('cart', 'Adicionou ao carrinho', 'Added to cart', 'Escolheu o produto, ainda não pagou', 'Chose the product, not paid yet', 'shopping-basket', 'neutral'),
  act('abandoned', 'Abandonou o carrinho', 'Cart abandoned', 'Saiu sem pagar', 'Left without paying', 'shopping-cart', 'bad'),
  act('pending', 'Pagamento pendente', 'Payment pending', 'Gerou referência, falta pagar', 'Reference issued, not paid yet', 'hourglass', 'lead'),
  act('declined', 'Recusou', 'Declined', 'Disse não à oferta', 'Said no to the offer', 'circle-x', 'bad'),
  act('decision', 'Decisão sim / não', 'Yes / no decision', 'Divide o caminho em dois', 'Splits the path in two', 'git-fork', 'neutral'),
  act('abtest', 'Teste A/B', 'A/B test', 'Compara duas versões', 'Compares two versions', 'flask-conical', 'neutral'),
  act('wait', 'Espera', 'Wait', 'Pausa antes do próximo passo', 'Pause before the next step', 'timer', 'neutral'),
  act('tag', 'Etiqueta', 'Tag', 'Marca o contacto para segmentar', 'Labels the contact for segmentation', 'tag', 'neutral'),
  act('goal', 'Objetivo atingido', 'Goal reached', 'Resultado final do funil', 'Final result of the funnel', 'trophy', 'good'),
];

const msg = (id, pt, en, hp, he, glyph, color, brand) =>
  el('message.' + id, pt, en, hp, he, { glyph, color, brand });
const messages = [
  msg('email', 'Email', 'Email', 'Um email', 'A single email', 'mail'),
  msg('sequence', 'Sequência de emails', 'Email sequence', 'Vários emails automáticos', 'Several automated emails', 'mails'),
  msg('whatsapp', 'Mensagem WhatsApp', 'WhatsApp message', 'Mensagem individual no WhatsApp', 'One-to-one WhatsApp message', 'message-circle', '#1FA855', 'whatsapp'),
  msg('group', 'Grupo / Comunidade', 'Group / Community', 'Grupo onde partilhas conteúdo', 'Group where you share content', 'users-round'),
  msg('broadcast', 'Lista de transmissão', 'Broadcast', 'Mesma mensagem para quem autorizou', 'Same message to those who opted in', 'megaphone'),
  msg('sms', 'SMS', 'SMS', 'Mensagem de texto', 'Text message', 'smartphone'),
  msg('dm', 'Mensagem direta', 'Direct message', 'Conversa dentro da rede social', 'Chat inside the social network', 'messages-square'),
  msg('bot', 'Chatbot', 'Chatbot', 'Respostas automáticas', 'Automated replies', 'bot'),
  msg('call', 'Chamada', 'Phone call', 'Contacto por telefone', 'Contact by phone', 'phone'),
  msg('push', 'Notificação', 'Push notification', 'Aviso no telemóvel ou navegador', 'Alert on phone or browser', 'bell'),
];

const pay = (id, pt, en, hp, he, glyph, brand) => el('payment.' + id, pt, en, hp, he, { glyph, brand });
const payments = [
  pay('multicaixa', 'Multicaixa Express', 'Multicaixa Express', 'Pagamento pela app no telemóvel', 'Mobile app payment (Angola)', 'smartphone-nfc'),
  pay('reference', 'Pagamento por referência', 'Payment reference', 'Entidade e referência no ATM ou app', 'Entity and reference at ATM or app', 'hash'),
  pay('transfer', 'Transferência bancária', 'Bank transfer', 'Transferência com comprovativo', 'Transfer with receipt', 'landmark'),
  pay('cash', 'Pagamento na entrega', 'Cash on delivery', 'Paga quando recebe', 'Pays on delivery', 'banknote'),
  pay('card', 'Cartão', 'Card', 'Cartão de débito ou crédito', 'Debit or credit card', 'credit-card'),
  pay('paypal', 'PayPal', 'PayPal', 'Pagamento internacional', 'International payment', 'wallet', 'paypal'),
];

const mis = (id, pt, en, hp, he, glyph) => el('misc.' + id, pt, en, hp, he, { glyph });
const misc = [
  el('misc.person', 'Cliente ideal', 'Ideal customer', 'Quem queres atrair', 'Who you want to attract', { glyph: 'user-round', color: '#d6336c' }),
  mis('document', 'PDF / E-book', 'PDF / E-book', 'Material para entregar', 'Material to deliver', 'book-open-text'),
  mis('delivery', 'Entrega', 'Delivery', 'Envio do produto ao cliente', 'Shipping the product', 'package-check'),
  mis('crm', 'CRM / Planilha', 'CRM / Sheet', 'Onde guardas os contactos', 'Where contacts are stored', 'database'),
  mis('team', 'Equipa', 'Team', 'Pessoa responsável pela etapa', 'Person in charge of the step', 'headset'),
  mis('testimonial', 'Testemunho', 'Testimonial', 'Prova social', 'Social proof', 'quote'),
  mis('nextFunnel', 'Próximo funil', 'Next funnel', 'Liga a outro funil guardado', 'Links to another saved funnel', 'funnel'),
  el('misc.audience', 'Público / Audiência', 'Audience', 'Grupo de pessoas que queres alcançar', 'Group of people you want to reach', { glyph: 'users-round', color: '#d6336c' }),
  el('misc.clientList', 'Carteira de clientes', 'Client base', 'Quem já comprou antes', 'People who bought before', { glyph: 'user-round-check', color: '#2f9e44' }),
  mis('meeting', 'Reunião / Consulta', 'Meeting / Consultation', 'Conversa marcada com o cliente', 'Booked call with the client', 'calendar-check'),
  mis('deal', 'Acordo fechado', 'Deal closed', 'Negócio aceite pelas duas partes', 'Deal accepted by both sides', 'handshake'),
  mis('mentoring', 'Mentoria / Formação', 'Mentoring / Training', 'Acompanhamento ou curso ao vivo', 'Coaching or live course', 'graduation-cap'),
  mis('presentation', 'Apresentação', 'Presentation', 'Proposta mostrada ao cliente', 'Proposal shown to the client', 'presentation'),
  mis('flight', 'Voo / Passagem', 'Flight / Ticket', 'Bilhete aéreo vendido ou reservado', 'Air ticket sold or booked', 'plane'),
  mis('trip', 'Viagem / Pacote', 'Trip / Package', 'Pacote turístico ou reserva', 'Travel package or booking', 'luggage'),
  mis('seaFreight', 'Frete marítimo', 'Sea freight', 'Carga que segue por navio', 'Cargo moving by ship', 'ship'),
  mis('container', 'Contentor', 'Container', 'Unidade de carga em trânsito', 'Cargo unit in transit', 'container'),
  mis('roadFreight', 'Transporte rodoviário', 'Road freight', 'Camião ou carrinha de entrega', 'Truck or delivery van', 'truck'),
  mis('warehouse', 'Armazém', 'Warehouse', 'Onde a mercadoria fica guardada', 'Where goods are stored', 'warehouse'),
  mis('customs', 'Desalfandegamento', 'Customs clearance', 'Etapa alfandegária da importação', 'Customs step of the import', 'scale'),
  mis('tracking', 'Rastreio', 'Tracking', 'Onde a encomenda está agora', 'Where the shipment is now', 'map-pinned'),
  mis('office', 'Loja / Escritório', 'Shop / Office', 'Atendimento presencial', 'In-person service', 'building-2'),
  mis('clinic', 'Consulta clínica', 'Clinic visit', 'Atendimento de saúde', 'Health appointment', 'stethoscope'),
  el('misc.website', 'Site / Navegador', 'Website / Browser', 'Qualquer página aberta no navegador', 'Any page opened in a browser', { glyph: 'app-window', color: '#2f6fed' }),
  el('misc.webApp', 'Aplicação web', 'Web app', 'Área de cliente ou painel', 'Customer area or dashboard', { glyph: 'monitor', color: '#2f6fed' }),
  el('misc.mobileApp', 'Aplicação móvel', 'Mobile app', 'App no telemóvel', 'App on the phone', { glyph: 'smartphone', color: '#0c9aa0' }),
  el('misc.onlinePresence', 'Presença online', 'Online presence', 'Tudo o que a marca tem na internet', 'Everything the brand has online', { glyph: 'globe', color: '#2f6fed' }),
  el('misc.newLead', 'Novo contacto', 'New lead', 'Pessoa que acabou de deixar os dados', 'Someone who just left their details', { glyph: 'user-plus', color: '#e0a100', metric: 'lead' }),
  el('misc.qualifiedLead', 'Contacto qualificado', 'Qualified lead', 'Contacto com perfil e interesse', 'Lead with the right profile and interest', { glyph: 'user-search', color: '#e8590c' }),
  el('misc.contactCard', 'Ficha de contacto', 'Contact record', 'Dados guardados de uma pessoa', 'Stored details of one person', { glyph: 'contact-round', color: '#7c4ddb' }),
  el('misc.company', 'Empresa', 'Company', 'Cliente empresarial', 'Business client', { glyph: 'building', color: '#3f4654' }),
  el('misc.accountManager', 'Gestor de conta', 'Account manager', 'Quem acompanha este cliente', 'Who looks after this client', { glyph: 'user-round-cog', color: '#0c9aa0' }),
  el('misc.chatbot', 'Robô de conversa', 'Chatbot', 'Atendimento automático', 'Automated replies', { glyph: 'bot', color: '#7c4ddb' }),
  mis('custom', 'Personalizado', 'Custom', 'Com a tua própria imagem', 'With your own image', 'image-plus'),
];

export const ELEMENTS = [...pages, ...trafficSources, ...actions, ...messages, ...payments, ...misc];
const byId = new Map(ELEMENTS.map((e) => [e.id, e]));
export const getElement = (id) => byId.get(id);

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Accent-insensitive palette search over names, hints and ids, in both languages. */
export function searchElements(query, category) {
  const words = fold(query || '').split(/\s+/).filter(Boolean);
  return ELEMENTS.filter((e) => (!category || e.category === category) && words.every((w) =>
    fold([e.id, e.name.pt, e.name.en, e.hint.pt, e.hint.en].join(' ')).includes(w)));
}
