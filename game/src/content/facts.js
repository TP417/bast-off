// All factual copy in the game, each with the source it was checked against. Tests enforce `src` on every entry.
// Keep claims narrow. If a source says "up to" or "in one trial", so do we.
const S = {
  ontario: ['Ontario Ministry of Agriculture: Growing industrial hemp', 'https://www.ontario.ca/page/growing-industrial-hemp-ontario'],
  bees: ['Science News: Hemp fields and bees (Colorado State survey)', 'https://www.sciencenews.org/article/cannabis-fields-offer-late-season-pollen-source-stressed-bees'],
  weeds: ['Hemp stand density paper (CORE)', 'https://core.ac.uk/download/226115668.pdf'],
  missouri: ['University of Missouri Extension MX79', 'https://extension.missouri.edu/publications/mx79'],
  rutgers: ['Rutgers NJAES FS1343', 'https://njaes.rutgers.edu/fs1343'],
  retting: ['BioResources: Field retting mechanisms of hemp', 'https://bioresources.cnr.ncsu.edu/?p=24654'],
  borer: ['Colorado State: European corn borer in hemp', 'https://agsci.colostate.edu/agbio/ipm-pests/european-corn-borer/'],
  seed: ['Cleveland Clinic: benefits of hemp seeds', 'https://health.clevelandclinic.org/hemp-seed-benefits'],
  ers: ['USDA ERS: Industrial Hemp in the United States', 'https://www.ers.usda.gov/webdocs/publications/41740/15855_ages001ee_1_.pdf'],
  osu: ['Oregon State EM 9434: stem and fibre yield trial', 'https://extension.oregonstate.edu/catalog/pub/em9434'],
  dewey: ['USDA Bulletin 404 (1916), Project Gutenberg', 'https://www.gutenberg.org/ebooks/17855'],
  jam: ['Cannabis Business Times: 5 tips to decorticate hemp', 'https://www.cannabisbusinesstimes.com/home/article/15693709/5-tips-to-decorticate-hemp'],
  canvas: ['Online Etymology Dictionary: canvas', 'https://www.etymonline.com/word/canvas'],
  rope: ['USS Constitution Museum: Ropemakers of the Navy', 'https://ussconstitutionmuseum.org/2016/10/21/ropemakers-navy-part-ii/'],
  water: ['Journal of Agrometeorology (2023), review of 28 studies', 'https://doaj.org/article/372adc0ccd404acb9ecbf8637ded87ef'],
  levis: ['Levi Strauss & Co: Wellthread x Outerknown (2019)', 'https://www.levistrauss.com/2019/09/09/levis-wellthread-x-outerknown-designed-to-make-a-difference'],
  irc: ['Penn State PHRC: hempcrete in home construction', 'https://www.phrc.psu.edu/assets/docs/Publications/PHRC-Research-Report_The-Use-of-Hempcrete-in-Single-Family-Home-Construction.pdf'],
  ford: ['The Henry Ford: Soybean Car', 'https://www.thehenryford.org/collections-and-research/digital-resources/popular-topics/soy-bean-car/'],
  porsche: ['Porsche Newsroom: 718 Cayman GT4 Clubsport', 'https://newsroom.porsche.com/en/products/porsche-world-premiere-new-718-cayman-gt4-clubsport-16733.html'],
  nafi: ['Plastics Engineering: hemp in automotive composites', 'https://plasticsengineering.org/2024/02/harnessing-hemp-for-automotive-composites-003546/'],
  mitlin: ['Wang et al., ACS Nano (2013)', 'https://pubmed.ncbi.nlm.nih.gov/23651213/'],
  matrix: ['Baysal et al. (2022): natural-fibre biocomposites review', 'https://dergipark.org.tr/en/download/article-file/2508156'],
  popmech: ['Popular Mechanics, Feb 1938 (reprint, Vote Hemp)', 'https://www.votehemp.com/blog/new-billion-dollar-crop-popular-mechanics/'],
  benhaim: ['nova-Institut interview with Paul Benhaim (2002)', 'https://renewable-carbon.eu/news/nova-interview-mit-paul-benhaim-hemp-plastics-uk/'],
  eu: ['European Commission: Hemp', 'https://agriculture.ec.europa.eu/farming/crop-productions-and-plant-based-products/hemp_en'],
  tga: ['Australian TGA: access to MDMA or psilocybine', 'https://www.tga.gov.au/products/unapproved-therapeutic-goods/mdma-and-psilocybine/access-pathways/access-mdma-or-psilocybine-consumers'],
};

/** Collectable field notes. `big` is what stands in the world and on the card. */
export const FINDS = [
  { id: 'tall', w: 'field', big: '4 METRES', t: 'Grown for fibre, hemp can reach 2 to 4 m without branching.', src: S.ontario },
  { id: 'days', w: 'field', big: '90 DAYS', t: 'Seed to fibre harvest takes roughly 70 to 90 days.', src: S.ontario },
  { id: 'bees', w: 'field', big: '23 BEES', t: 'One Colorado survey trapped 23 genera of bees in hemp. The flowers make no nectar, only pollen.', src: S.bees },
  { id: 'crowd', w: 'field', big: 'STAND CLOSE', t: 'At 200 to 300 plants per square metre, the crop shades out its own weeds.', src: S.weeds },
  { id: 'rot', w: 'ret', big: 'LET IT ROT', t: 'Retting: cut stalks lie in the dew while fungi and bacteria eat the pectin glue.', src: S.retting },
  { id: 'weeks', w: 'ret', big: '4 WEEKS', t: 'Field retting usually takes 2 to 4 weeks. Too long and the fibre itself weakens.', src: S.missouri },
  { id: 'dry', w: 'ret', big: 'UNDER 15%', t: 'Bale it once the stalks fall below 15% moisture.', src: S.rutgers },
  { id: 'seed', w: 'ret', big: '10 G PROTEIN', t: 'Nearly that much in one serving of hemp seeds. No high, just breakfast.', src: S.seed },
  { id: 'bast', w: 'mill', big: 'BAST', t: 'The outer skin: long, strong fibre. It averaged 24% of the stem in one Oregon trial.', src: S.osu },
  { id: 'hurd', w: 'mill', big: 'HURD', t: 'The woody core: 60 to 75% of the stem. Once waste, now walls and bedding.', src: S.ers },
  { id: 'paper', w: 'mill', big: 'BULLETIN 404', t: 'In 1916 the USDA printed a report on hemp-hurd paper, on hemp-hurd paper.', src: S.dewey },
  { id: 'jam', w: 'mill', big: 'THE JAM', t: 'Feed a decorticator too fast and it jams. Loose fibre also loves to wrap round anything that spins.', src: S.jam },
  { id: 'canvas', w: 'loom', big: 'CANVAS', t: 'The word comes from the Latin cannabis: hemp.', src: S.canvas },
  { id: 'water', w: 'loom', big: '38% LESS', t: 'A review of 28 studies put hemp\u2019s crop water need 38% below cotton\u2019s.', src: S.water },
  { id: 'denim', w: 'loom', big: 'BLUE JEANS', t: 'Levi\u2019s wove \u201ccottonised\u201d hemp, softened to feel like cotton, into indigo denim in 2019.', src: S.levis },
  { id: 'rope', w: 'loom', big: '67 TONS', t: 'Of rope were made for USS Constitution\u2019s 1927\u201331 restoration, hemp rigging included.', src: S.rope },
  { id: 'crete', w: 'city', big: 'HEMPCRETE', t: 'Hurd, lime and water. It insulates; a frame still holds the roof up.', src: S.irc },
  { id: 'racer', w: 'city', big: 'GT4', t: 'Porsche\u2019s 718 Cayman GT4 Clubsport race car has doors and a rear wing of natural fibre, mainly flax or hemp.', src: S.porsche },
  { id: 'ford', w: 'city', big: '1941', t: 'Ford\u2019s famous plastic car: the recipe is lost, so \u201cmade of hemp\u201d stays unproven.', src: S.ford },
  { id: 'cap', w: 'city', big: 'SUPERCAP', t: 'In 2013 chemists turned hemp bast into carbon nanosheets for supercapacitors.', src: S.mitlin },
  { id: 'dash', w: 'ocean', big: '20% HEMP', t: 'NAFILean, a hemp-filled polypropylene, is already moulded into car interiors.', src: S.nafi },
  { id: 'blend', w: 'ocean', big: '25 / 75', t: 'By 2002 Paul Benhaim\u2019s team had moulded 25% hemp with 75% recycled polypropylene.', src: S.benhaim },
  { id: 'matrix', w: 'ocean', big: 'READ THE LABEL', t: 'Hemp plastic is only as biodegradable as the plastic it is mixed into.', src: S.matrix },
  { id: 'count', w: 'ocean', big: '25,000 USES', t: 'Popular Mechanics made that claim in 1938. Nobody has finished counting.', src: S.popmech },
];

/** Split-second forks: fly through a side. `ok` is 0 (left) or 1 (right). */
export const FORKS = {
  field: [{ q: 'Who pollinates hemp?', a: ['WIND', 'BEES'], ok: 0, why: 'Wind. Bees only raid it for pollen.', src: S.bees }, { q: 'Seed to fibre harvest?', a: ['1 YEAR', '90 DAYS'], ok: 1, why: 'About 70 to 90 days.', src: S.ontario }],
  ret: [{ q: 'What frees the fibre?', a: ['ACID', 'DEW'], ok: 1, why: 'Dew, plus the microbes it feeds.', src: S.retting }, { q: 'Bale it when it\u2019s\u2026', a: ['DRY', 'DAMP'], ok: 0, why: 'Dry: under 15% moisture.', src: S.rutgers }],
  mill: [{ q: 'Make rope from\u2026', a: ['HURD', 'BAST'], ok: 1, why: 'Bast. Long outer fibre.', src: S.osu }, { q: 'Most of the stem is\u2026', a: ['WOOD', 'FIBRE'], ok: 0, why: 'Woody hurd: 60 to 75%.', src: S.ers }],
  loom: [{ q: 'The thirstier crop?', a: ['COTTON', 'HEMP'], ok: 0, why: 'Cotton. Hemp needed 38% less in a 28-study review.', src: S.water }, { q: '\u201cCanvas\u201d is Latin for\u2026', a: ['SAIL', 'HEMP'], ok: 1, why: 'Hemp: it comes from cannabis.', src: S.canvas }],
  city: [{ q: 'Hempcrete holds up the roof?', a: ['NO', 'YES'], ok: 0, why: 'No. It\u2019s insulation; the frame carries the load.', src: S.irc }, { q: 'Ford\u2019s 1941 hemp car?', a: ['PROVEN', 'MYTH-ISH'], ok: 1, why: 'The formula is lost. Hemp is a guess.', src: S.ford }],
  ocean: [{ q: 'Hemp plastic always rots away?', a: ['YES', 'NO'], ok: 1, why: 'No. It depends on the plastic it\u2019s mixed with.', src: S.matrix }],
};

export const DETOUR = [
  { big: '0.3%', t: 'Same species, different plant. EU farm hemp is capped at 0.3% THC, so there is no high in this field.', src: S.eu },
  { big: 'NOT HEMP', t: 'Psilocybin comes from fungi. Since July 2023, authorised Australian psychiatrists can prescribe it for depression that resists treatment.', src: S.tga },
  { big: 'BACK TO WORK', t: 'The plant with the day job is this way.', src: null },
];

export const RANKS = [[0, 'Volunteer seed'], [25000, 'Sprout'], [100000, 'Stalker'], [250000, 'Retter'], [450000, 'Decorticator'], [700000, 'Weaver'], [1000000, 'Builder'], [1400000, 'Hemp baron'], [2000000, 'Living legend']];
export const rankFor = (t) => { let r = RANKS[0]; for (const x of RANKS) if (t >= x[0]) r = x; const n = RANKS[RANKS.indexOf(r) + 1]; return { name: r[1], next: n ? { name: n[1], need: n[0] - t } : null, k: n ? (t - r[0]) / (n[0] - r[0]) : 1 }; };
