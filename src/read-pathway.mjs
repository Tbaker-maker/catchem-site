// The pathway layer on the site side. The nightly stamps row.pathway
// in Catchem-data (scripts/lib/read-pathways.mjs). This file only
// names it for the reader: a short label and the pathway's lead
// question. It never touches the numbers box, the levels, or the
// teach and take lines in read-shape.mjs. A row with no pathway
// gets no label, and the read renders exactly as it does today.
// The stamp is a plain id string; rows that carry the pathway as an
// object with an id field name the same pathway.

export const PATHWAY_LABELS = {
  "heat-score": "Heat Score",
  "pattern-runs": "The Run",
  "pattern-flats": "The Flat Spell",
  "supply-shift": "Supply Shift",
  "whole-shelf": "The Whole Shelf",
  "trend-reversal": "The Turn",
  "two-sides": "Two Sides",
  "the-crowd": "The Crowd",
  "the-anchor": "The Anchor",
  "quiet-climb": "The Quiet Climb",
  "era-season": "The Season",
  "release-clock": "The Release Clock",
  "full-cycle": "The Whole Life",
  "your-shelf": "Your Shelf",
  "pack-destruction": "How Many Packs Are Gone?",
  grading: "The Grade",
};

export const PATHWAY_LEADS = {
  "heat-score": "How hot is this, for this product?",
  "pattern-runs": "How far does this usually run before it turns?",
  "pattern-flats": "How long does this usually sit still?",
  "supply-shift": "Is the shelf getting emptier or fuller?",
  "whole-shelf": "Is the whole shelf moving, or just one card?",
  "trend-reversal": "Is the turn starting?",
  "two-sides": "Same money, two stories: which side moved?",
  "the-crowd": "What is everyone else doing?",
  "the-anchor": "Which old price are you judging this against?",
  "quiet-climb": "It got there without anyone shouting. What carried it?",
  "era-season": "What does this point in the year usually look like?",
  "release-clock": "Where is this product in its life?",
  "full-cycle": "What did a whole life teach?",
  "your-shelf": "Your shelf, read back to you.",
  "pack-destruction": "How many packs are gone?",
  grading: "What does the grade change?",
};

// The five read kinds, named for the card face when a read carries no
// pathway. The nightly stamps row.readType with one of these ids.
export const KIND_LABELS = {
  prices: "Prices",
  markets: "Markets",
  liquidity: "Liquidity",
  demand: "Demand",
  grading: "Grading",
};

const BANNED = /(\bsold\b|\bsales?\b|\bbuy\b|\bsell\b|\bshould\b|\binvest\w*|\brecommend\w*|—|–)/i;

export function pathwayIdOf(row) {
  const raw = row && row.pathway;
  const id = String(typeof raw === "string" ? raw : (raw && raw.id) || "");
  return Object.prototype.hasOwnProperty.call(PATHWAY_LABELS, id) ? id : "";
}

export function pathwayLabel(row) {
  const id = pathwayIdOf(row);
  return id ? PATHWAY_LABELS[id] : "";
}

export function pathwayLead(row) {
  const id = pathwayIdOf(row);
  return id ? PATHWAY_LEADS[id] : "";
}

export function kindLabel(row) {
  const id = String((row && row.readType) || "");
  return Object.prototype.hasOwnProperty.call(KIND_LABELS, id) ? KIND_LABELS[id] : "";
}

export function pathwayCopyOk() {
  return Object.values(PATHWAY_LABELS).every((v) => !BANNED.test(v))
    && Object.values(PATHWAY_LEADS).every((v) => !BANNED.test(v))
    && Object.values(KIND_LABELS).every((v) => !BANNED.test(v));
}
