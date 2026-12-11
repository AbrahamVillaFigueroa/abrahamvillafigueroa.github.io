// Shared helpers for the miscelánea and the tag pages.
//
// Posts (src/posts/) and fragments (src/fragmentos/) come out of the org
// plugin as different collections. Everything that shows them side by side —
// the miscelánea grid and the tag pages — first turns
// each item into a "tarjeta" (card) with the same shape, so templates never
// need to care where an item came from.

const stripTags = (html) =>
  String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const slugOf = (item) => String(item.data.slug).replace(/^\//, "");

// A card's width: "ancha" spans two columns, "chica" one. Its height is not
// set here: the grid script sizes each card to its content, so a longer text
// makes a taller card. Text past a word budget is cut with "…" (recortar).
function tamano(tipo, texto, formato) {
  switch (tipo) {
    case "imagen":
      return formato === "vertical" || formato === "pequena" || formato === "pequeña"
        ? "chica"
        : "ancha";
    case "cita":
      return texto.length < 160 ? "chica" : "ancha";
    case "entrada":
      return "ancha";
    default: // nota
      return texto.length < 400 ? "chica" : "ancha";
  }
}

// Most words a card shows, by type and width.
const PRESUPUESTO = {
  cita: { chica: 60, ancha: 120 },
  nota: { chica: 70, ancha: 150 },
  entrada: { chica: 50, ancha: 50 },
};

const palabras = (html) =>
  String(html).replace(/<[^>]+>/g, "").split(/\s+/).filter(Boolean);
const conElipsis = (p) => p.replace(/[\s,;:.…]*<\/p>$/, "…</p>");

// Cut an HTML fragment after `n` words, keeping its tags (italics, links)
// and closing whatever is still open; "…" goes right after the last word.
const VACIAS = /^<(br|img|hr|wbr)\b/i;
function cortarHtml(html, n) {
  const pila = [];
  let salida = "";
  let cuenta = 0;
  for (const tok of html.split(/(<[^>]+>)/)) {
    if (!tok) continue;
    if (tok.startsWith("<")) {
      if (tok.startsWith("</")) pila.pop();
      else if (!VACIAS.test(tok) && !tok.endsWith("/>")) pila.push(tok.match(/^<([a-z0-9]+)/i)[1]);
      salida += tok;
      continue;
    }
    for (const trozo of tok.split(/(\s+)/)) {
      if (!trozo.trim()) { salida += trozo; continue; }
      if (cuenta === n) {
        salida = salida.replace(/[\s,;:.…]*$/, "") + "…";
        return salida + pila.reverse().map((t) => `</${t}>`).join("");
      }
      salida += trozo;
      cuenta++;
    }
  }
  return salida;
}

// Keep whole paragraphs while they fit in `max` words; cut the one that
// doesn't, ending it in "…". `siempre` adds the "…" even when nothing was
// cut (a post's first paragraph, since the post goes on).
function recortar(html, max, siempre = false) {
  const parrafos = String(html).match(/<p>[\s\S]*?<\/p>/g) || [];
  if (!parrafos.length) return html;
  const salida = [];
  let quedan = max;
  for (const p of parrafos) {
    const ws = palabras(p).length;
    if (ws <= quedan) {
      salida.push(p);
      quedan -= ws;
      continue;
    }
    if (quedan > 0) salida.push(cortarHtml(p, quedan));
    else salida.push(conElipsis(salida.pop() || "<p></p>"));
    return salida.join("");
  }
  if (siempre) salida.push(conElipsis(salida.pop()));
  return salida.join("");
}

// #+FUENTE: as HTML. It is plain text with org's italics markup: the title of
// a book or whole work goes in /slashes/ (an article or chapter in “quotes”,
// which need nothing), so only the title is italic, not the whole line.
const escapar = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function fuenteHtml(fuente) {
  return escapar(fuente || "").replace(
    /(^|[\s(“‘«¡¿—–-])\/([^\s/](?:[^/]*?[^\s/])?)\/(?=$|[\s,.;:!?)”’»—–-])/g,
    "$1<em>$2</em>"
  );
}

function imagenUrl(valor) {
  if (!valor) return "";
  if (/^https?:\/\//.test(valor) || valor.startsWith("/")) return valor;
  // Relative to src/fragmentos/, which is copied to /miscelanea/
  return "/miscelanea/" + valor.replace(/^\.?\//, "");
}

// origen: "weblog" for posts, "miscelanea" for fragments
function comoTarjeta(item, origen) {
  const slug = slugOf(item);
  const d = item.data || {};
  const tipo =
    origen === "weblog"
      ? "entrada"
      : String(d.tipo || (d.imagen ? "imagen" : "nota")).toLowerCase();
  const contenido = String(item.content || "").replace(/\s+<\/p>/g, "</p>");
  const texto = stripTags(contenido);
  const formato = String(d.formato || "").toLowerCase();

  const ancho = tamano(tipo, texto, formato);
  const presupuesto = (PRESUPUESTO[tipo] || PRESUPUESTO.nota)[ancho];
  const extracto =
    tipo === "entrada"
      ? recortar((contenido.match(/<p>[\s\S]*?<\/p>/) || [""])[0], presupuesto, true)
      : recortar(contenido, presupuesto);

  return {
    tipo,
    origen,
    slug,
    url: `/${origen}/${slug}/`,
    title: item.title || "",
    // Used for <title> and alt text when a fragment has no #+TITLE:
    rotulo:
      item.title ||
      (texto ? texto.split(" ").slice(0, 8).join(" ") + "…" : "Fragmento"),
    date: item.date,
    tags: item.tags || [],
    fuente: d.fuente || "",
    fuenteHtml: fuenteHtml(d.fuente), // what templates print: /Obra/ → <em>
    imagen: imagenUrl(d.imagen),
    content: contenido,
    tamano: ancho,
    extracto, // what the card shows
  };
}

const comoTarjetas = (items, origen) =>
  (items || []).map((i) => comoTarjeta(i, origen));

// [{ tagName, items[] }] across posts and fragments, alphabetical; each tag's
// items newest-first (the grid script keeps the first three at the front).
function agruparEtiquetas(tarjetas) {
  const mapa = new Map();
  for (const t of tarjetas) {
    for (const tag of t.tags) {
      if (!mapa.has(tag)) mapa.set(tag, []);
      mapa.get(tag).push(t);
    }
  }
  return [...mapa.entries()]
    .map(([tagName, items]) => ({
      tagName,
      items: items.sort((a, b) =>
        String(b.date || "").localeCompare(String(a.date || ""))
      ),
    }))
    .sort((a, b) => a.tagName.localeCompare(b.tagName, "es"));
}

module.exports = { comoTarjeta, comoTarjetas, agruparEtiquetas, fuenteHtml };
