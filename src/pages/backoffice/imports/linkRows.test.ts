// Lancer : node --test src/pages/backoffice/imports/linkRows.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLinkRows, toIsoDate } from "./linkRows.ts";

test("collé depuis Excel : en-tête ignoré, colonnes dans n’importe quel ordre", () => {
  const text = [
    "Titre\tLien\tDate\tDescription",
    "La foi\thttps://cdn.org/foi.mp3\t25/12/2026\tMatthieu 17",
    "2026-12-18\thttps://cdn.org/paix.mp3\tLa paix",
    "",
  ].join("\n");
  const { rows, issues } = parseLinkRows(text);
  assert.deepEqual(issues, []);
  assert.deepEqual(rows, [
    {
      url: "https://cdn.org/foi.mp3",
      title: "La foi",
      preachedOn: "2026-12-25",
      description: "Matthieu 17",
    },
    {
      url: "https://cdn.org/paix.mp3",
      title: "La paix",
      preachedOn: "2026-12-18",
    },
  ]);
});

test("CSV « ; » ou « , » avec guillemets", () => {
  const { rows } = parseLinkRows(
    '"Culte; de Noël";https://cdn.org/a.mp3\n"Le pardon, enfin",https://cdn.org/b.mp3',
  );
  assert.equal(rows[0].title, "Culte; de Noël");
  assert.equal(rows[1].title, "Le pardon, enfin");
});

test("sans titre : nom du fichier ; doublon compté une fois ; lien invalide signalé", () => {
  const { rows, issues } = parseLinkRows(
    [
      "https://cdn.org/culte-du-dimanche.mp3",
      "https://cdn.org/culte-du-dimanche.mp3\tDoublon",
      "Titre\thttps://exemple .org/a.mp3",
    ].join("\n"),
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, "culte du dimanche");
  assert.deepEqual(issues, [{ line: 3, reason: "badLink" }]);
});

test("dates", () => {
  assert.equal(toIsoDate("2026-12-25"), "2026-12-25");
  assert.equal(toIsoDate("5/1/2027"), "2027-01-05");
  assert.equal(toIsoDate("31/02/2026"), null);
  assert.equal(toIsoDate("demain"), null);
});

test("vidéo YouTube sans titre : titre laissé au serveur", () => {
  const { rows, issues } = parseLinkRows(
    "https://youtu.be/dQw4w9WgXcQ\nLa grâce\thttps://www.youtube.com/watch?v=abcdefghijk",
  );
  assert.deepEqual(issues, []);
  assert.deepEqual(rows, [
    { url: "https://youtu.be/dQw4w9WgXcQ" },
    { url: "https://www.youtube.com/watch?v=abcdefghijk", title: "La grâce" },
  ]);
});
