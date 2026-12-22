/**
 * O que a aplicação precisa de pedir ao núcleo, num sítio só.
 *
 * Importado dinamicamente: o núcleo é código de navegador e não tem nada que fazer no
 * pacote do servidor.
 */

/**
 * Um quiz vazio, com a forma exacta que o construtor espera.
 *
 * `newFunnel` recebe o **tradutor**, não o idioma: é com ele que escreve os textos de
 * arranque na língua certa. Passar-lhe `{ lang: "pt" }` rebenta com "t is not a function".
 */
export async function blankFunnel(name: string, lang: "pt" | "en" = "pt") {
  const [{ newFunnel }, { translator }] = await Promise.all([
    import("./core/shared/schema.js"),
    import("./core/shared/i18n.js"),
  ]);
  return newFunnel(translator(lang), name);
}

/** Os modelos de arranque, para a aplicação os poder oferecer. */
export async function listTemplates(lang: "pt" | "en" = "pt") {
  const [{ TEMPLATES, templateName }] = await Promise.all([import("./core/shared/templates.js")]);
  return TEMPLATES.map((id) => ({ id, name: templateName(id, lang) }));
}
