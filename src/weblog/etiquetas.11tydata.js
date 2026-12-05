// One page per tag, across weblog posts and miscelánea fragments alike.
// The org plugin only knows the tags of one directory, so the pages are built
// from both collections in pagination.before (which receives the full data).
const misc = require("../../lib/miscelanea");

module.exports = {
  pagination: {
    data: "collections.org",
    size: 1,
    alias: "tagObj",
    before: (_posts, data) =>
      misc.agruparEtiquetas([
        ...misc.comoTarjetas(data.collections.org, "weblog"),
        ...misc.comoTarjetas(data.collections.orgFragmentos, "miscelanea"),
      ]),
  },
};
