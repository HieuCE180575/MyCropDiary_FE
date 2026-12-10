import { VIETGAP_CRITERIA_KNOWLEDGE, type VietGapCriterionKnowledge } from './vietgapCriteriaKnowledge';

export interface VietGapCriterionEn {
  title: string;
  requirement: string;
  checkpoints: string[];
  evidenceRequired: string;
  tcvnClause: string;
}

export const VIETGAP_CRITERIA_EN: Record<string, VietGapCriterionEn> = {
  // PART 1: RECORDS & TRAINING
  'VG-HS-01': {
    title: 'Manager trained in VietGAP or food safety certified',
    requirement: 'The direct manager must hold a valid VietGAP crop production training certificate or food safety knowledge certificate.',
    checkpoints: [
      'Valid VietGAP Crop Production or Food Safety certificate (issued within the last 3 years).',
      'Manager understands traceability principles, chemical safety, and cultivation diary logging.',
    ],
    evidenceRequired: 'Photo of original VietGAP Training Certificate or Food Safety Certificate.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.1.1',
  },
  'VG-HS-02': {
    title: 'Workers instructed and trained for assigned roles',
    requirement: 'Farm workers must be instructed and trained appropriately for their assigned tasks.',
    checkpoints: [
      'Signed attendance sheet for hand hygiene and PPE safety training.',
      'Trained on pollination, pruning, and hygienic harvesting procedures.',
    ],
    evidenceRequired: 'Photo of internal worker training minutes or signed attendance log.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.1.2',
  },
  'VG-HS-03': {
    title: 'Internal auditor certified in VietGAP auditing',
    requirement: 'Internal inspectors/auditors must have certification confirming VietGAP internal auditing training.',
    checkpoints: [
      'Auditor holds a VietGAP Internal Auditor training certificate.',
      'Objectivity ensured: auditors do not audit operations they directly supervise.',
    ],
    evidenceRequired: 'Photo of the VietGAP Internal Auditor certificate.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.1.3',
  },
  'VG-HS-04': {
    title: 'Documented internal cultivation SOPs for farm crops',
    requirement: 'Written internal production procedures tailored to farm crops and local conditions must be maintained.',
    checkpoints: [
      'Official cultivation SOPs for each crop type (cantaloupe, bell pepper, tomato, leafy greens).',
      'Covers soil/substrate preparation, planting density, irrigation, fertilization, and pest control.',
    ],
    evidenceRequired: 'Photo of cover page, table of contents, and approval decision of internal SOPs.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.1.4',
  },
  'VG-HS-05': {
    title: 'Complete and timely cultivation diary logging',
    requirement: 'Production diaries must be recorded completely and updated promptly after each farming activity.',
    checkpoints: [
      'Daily digital logs covering planting, irrigation, fertilization, pesticide spraying, and harvesting.',
      'Clearly specifies Block code, material name, active ingredient, dosage, and performer.',
    ],
    evidenceRequired: 'Screenshot of digital cultivation diary or photo of field logbook.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.1.5',
  },
  'VG-HS-06': {
    title: 'Records and purchase invoices archived for at least 2 years',
    requirement: 'All farm records, input purchase invoices, and harvest logs must be retained for at least 2 years.',
    checkpoints: [
      'Physical or digital archive of seed, fertilizer, pesticide invoices, and lab reports for at least 24 months.',
      'Previous season digital records safely stored and ready for inspection.',
    ],
    evidenceRequired: 'Photo of physical document archive cabinet or digital record archive.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.1.6',
  },

  // PART 2: INFRASTRUCTURE & EQUIPMENT
  'VG-CS-01': {
    title: 'Dedicated, locked, ventilated fertilizer & pesticide storage',
    requirement: 'Fertilizer and pesticide storage must be separate, ventilated, securely locked, and away from water sources.',
    checkpoints: [
      'Chemical storage is securely locked and at least 10m away from drinking water and irrigation canals.',
      'Warning sign "PESTICIDE STORAGE - DANGER" posted, with spill containment tray or leak-proof floor.',
      'Shelves elevated at least 15cm off the floor, with fire extinguisher or sand bucket.',
    ],
    evidenceRequired: 'Photo of locked storage door, hazard warning sign, and elevated chemical shelves.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.2.1',
  },
  'VG-CS-02': {
    title: 'Clean, pest-proof packing and post-harvest area',
    requirement: 'Post-harvest handling and packing areas must be clean, ventilated, and protected from pests and animals.',
    checkpoints: [
      'Stainless steel (304) or non-corrosive sorting tables that are easy to wash and sanitize.',
      'Pallets elevated at least 15cm off the floor; walls and ceilings free of cobwebs.',
      'Entrances equipped with plastic strip curtains or 50-mesh insect screens.',
    ],
    evidenceRequired: 'Photo of stainless sorting tables, elevated pallets (≥15cm), and insect screens.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.2.2',
  },
  'VG-CS-03': {
    title: 'Regular cleaning & sanitization of harvesting tools and crates',
    requirement: 'Harvesting equipment, pruning shears, and produce crates must be regularly cleaned and disinfected.',
    checkpoints: [
      'Harvesting shears and plastic produce crates sanitized with 70% alcohol or Chloramine B before harvest.',
      'Produce crates are strictly never used to hold soil, fertilizer, or empty pesticide containers.',
    ],
    evidenceRequired: 'Photo of clean produce crates or sanitizing solution for harvesting tools.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.2.3',
  },
  'VG-CS-04': {
    title: 'Updated farm layout map posted on-site',
    requirement: 'An updated map of production zones, blocks, and pump stations must be clearly posted.',
    checkpoints: [
      'Layout shows greenhouse/block boundaries, fertigation pump stations, storage, and waste tanks.',
      'Posted visibly at the farm office or main entrance.',
    ],
    evidenceRequired: 'Photo of the farm layout map posted on-site.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.2.4',
  },

  // PART 3: INPUTS & TESTING
  'VG-NL-01': {
    title: 'Soil and irrigation water lab tests meet QCVN standards',
    requirement: 'Soil and irrigation water test reports must meet QCVN heavy metal and microbiological limits.',
    checkpoints: [
      'Lab report valid within 12 months from an ISO/IEC 17025 accredited laboratory.',
      'Water (QCVN 39:2011/BTNMT): pH 5.5–8.5; As ≤ 0.05 mg/L; Pb ≤ 0.05 mg/L; Cd ≤ 0.01 mg/L; Hg ≤ 0.001 mg/L; E. coli ≤ 100 MPN/100mL; Salmonella: Not detected.',
      'Soil (QCVN 03-MT:2015/BTNMT): As ≤ 15 mg/kg; Cd ≤ 1.5 mg/kg; Pb ≤ 70 mg/kg; Cu ≤ 100 mg/kg; Zn ≤ 200 mg/kg.',
    ],
    evidenceRequired: 'Photo of stamped soil and irrigation water test certificates from an accredited lab.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.3.1',
  },
  'VG-NL-02': {
    title: 'Corrective treatment when soil or water tests fail',
    requirement: 'Treatment and monitoring measures must be in place if soil or water test results are non-compliant.',
    checkpoints: [
      'Quartz sand/activated carbon filtration or chlorine/ozone disinfection when water has microbial contamination.',
      'Lime (CaCO3) application for soil pH adjustment or substrate sterilization prior to planting.',
    ],
    evidenceRequired: 'Photo of water filtration tanks or soil/substrate remediation logs.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.3.2',
  },
  'VG-NL-03': {
    title: 'Seeds with clear origin, invoices, and quality certificates',
    requirement: 'Planting seeds must have clear origin, purchase invoices, and quality certification.',
    checkpoints: [
      'Hybrid F1 seeds purchased with VAT invoices and labeled packaging from licensed suppliers.',
      'Germination rate ≥ 85% and varietal purity ≥ 98% per supplier specification.',
    ],
    evidenceRequired: 'Photo of seed packaging labels and purchase invoices from licensed suppliers.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.3.3',
  },
  'VG-NL-04': {
    title: 'Healthy, pest-free seedlings and no unauthorized GMOs',
    requirement: 'Use vigorous, disease-free seedlings and strictly no unauthorized GMO varieties.',
    checkpoints: [
      'Uniform, sturdy seedlings with healthy white roots and no fungal or insect damage.',
      'Strictly no unapproved genetically modified (GMO) varieties outside MARD regulations.',
    ],
    evidenceRequired: 'Photo of healthy nursery seedling trays prior to transplanting.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.3.4',
  },

  // PART 4: FERTILIZERS & PESTICIDES
  'VG-PB-01': {
    title: 'Only registered fertilizers with intact labels used',
    requirement: 'Use only fertilizers on Vietnam’s approved circulation list with clear, intact labels.',
    checkpoints: [
      'Water-soluble fertigation fertilizers (NPK, Calcium Nitrate, Magnesium Sulfate) carry valid registration codes.',
      'Original packaging intact with valid expiration date; no expired or unlabelled products.',
    ],
    evidenceRequired: 'Photo of fertilizer packaging showing registration code and nutrient composition.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.4.1',
  },
  'VG-PB-02': {
    title: 'Organic manure fully composted; no raw manure used',
    requirement: 'Organic animal manure must be properly composted with microbes; raw manure is strictly prohibited.',
    checkpoints: [
      'Composted with Trichoderma for ≥ 60 days at core temperature ≥ 50°C to eliminate pathogens.',
      'No foul odor, larvae, weed seeds, or E. coli contamination.',
      'Strictly prohibited to apply raw manure or untreated slurry directly to crops.',
    ],
    evidenceRequired: 'Photo of covered compost pile or certified bio-organic fertilizer label.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.4.2',
  },
  'VG-PB-03': {
    title: 'Stage-appropriate fertilization / fertigation schedule',
    requirement: 'Maintain a documented fertigation formula and schedule suited to each crop growth stage.',
    checkpoints: [
      'Defined EC (1.8–2.5 mS/cm) and pH (5.8–6.5) targets by crop growth stage.',
      'Fertilizer quantities logged per greenhouse/block for each irrigation cycle.',
    ],
    evidenceRequired: 'Photo of fertigation schedule chart posted at the pump station.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.4.3',
  },
  'VG-TV-01': {
    title: 'Pesticides purchased from licensed dealers on approved list',
    requirement: 'Pesticides must be purchased from licensed dealers and listed as permitted in Vietnam.',
    checkpoints: [
      'Prioritize biological controls (Bt, mineral oil, Beauveria, yellow sticky traps).',
      'Strictly no storage or use of banned pesticides in Vietnam.',
    ],
    evidenceRequired: 'Photo of pesticide purchase invoices from licensed agro-supply dealers.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.4.4',
  },
  'VG-TV-02': {
    title: 'Complete pesticide spraying diary logged',
    requirement: 'Log complete pesticide spraying records: product name, active ingredient, dosage, date, and applicator.',
    checkpoints: [
      'Clearly records trade name, active ingredient, dilution rate, and target pest/disease.',
      'Specifies treated block/greenhouse, spray date, and applicator name.',
    ],
    evidenceRequired: 'Screenshot of pesticide application log recorded in the app.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.4.5',
  },
  'VG-TV-03': {
    title: 'Re-entry warning sign posted after pesticide spraying',
    requirement: 'Post a safety warning sign at the greenhouse/block entrance immediately after spraying.',
    checkpoints: [
      'Warning sign displayed: "RECENTLY SPRAYED - DO NOT ENTER".',
      'Specifies spray date/time and safe re-entry interval (REI).',
    ],
    evidenceRequired: 'Photo of the re-entry warning sign posted at the sprayed block entrance.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.4.6',
  },
  'VG-TV-04': {
    title: 'Triple-rinsed pesticide containers collected in locked tank',
    requirement: 'Empty pesticide containers must be collected in a covered hazardous waste tank per regulations.',
    checkpoints: [
      'Empty bottles triple-rinsed with rinse water poured back into the sprayer tank.',
      'Stored in a concrete or locked plastic hazardous waste container with warning label.',
    ],
    evidenceRequired: 'Photo of the covered hazardous pesticide container storage tank on-farm.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.4.7',
  },

  // PART 5: HARVEST, STORAGE & TRANSPORT
  'VG-TH-01': {
    title: 'Strict compliance with Pre-Harvest Interval (PHI)',
    requirement: 'Strictly observe the Pre-Harvest Interval (PHI) after the last pesticide spray before harvesting.',
    checkpoints: [
      'Minimum PHI of 7–14 days (or per mandatory product label instructions).',
      'System auto-verifies: Harvest Date minus Last Spray Date ≥ required PHI days.',
      'Early harvests trigger an automatic RED alert and fail this criterion.',
    ],
    evidenceRequired: 'Screenshot comparing last spray date and harvest start date in the season diary.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.5.1',
  },
  'VG-TH-02': {
    title: 'Harvested produce kept off direct contact with soil',
    requirement: 'Harvested fruits and vegetables must never touch the ground or growing substrate directly.',
    checkpoints: [
      'Produce placed into clean plastic crates lined with foam netting right after cutting.',
      'Harvest crates placed on carts or pallets elevated at least 15cm off the floor.',
    ],
    evidenceRequired: 'Photo of harvested produce neatly placed in clean elevated crates.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.5.2',
  },
  'VG-TH-03': {
    title: 'Clean, temperature-controlled post-harvest storage',
    requirement: 'Storage facilities must be cool, clean, and maintained at appropriate temperatures.',
    checkpoints: [
      'Stable cold storage temperature: 10–15°C for melons/tomatoes; 4–8°C for leafy greens.',
      'Relative humidity maintained at 85–90%; dry floor free of standing water or mold.',
    ],
    evidenceRequired: 'Photo of digital thermometer/hygrometer inside the produce storage room.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.5.3',
  },
  'VG-TH-04': {
    title: 'Pest and animal exclusion measures in place',
    requirement: 'Measures must be maintained to prevent birds, rodents, and insects from entering.',
    checkpoints: [
      '50-mesh insect netting surrounding greenhouses is intact without tears.',
      'Double-door vestibule at greenhouse entrances; safe mechanical rodent traps (no poison bait near produce).',
    ],
    evidenceRequired: 'Photo of double-door greenhouse entry and intact insect netting.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.5.4',
  },
  'VG-TH-05': {
    title: 'Clean, covered produce transport vehicles',
    requirement: 'Transport vehicles must be clean and covered to protect produce from sun, rain, and dust.',
    checkpoints: [
      'Covered truck bed or refrigerated van washed and sanitized prior to loading.',
      'Never transport produce together with fertilizers, pesticides, chemicals, or live animals.',
    ],
    evidenceRequired: 'Photo of clean transport vehicle interior carrying packed produce cartons.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.5.5',
  },

  // PART 6: TRACEABILITY & PRODUCT
  'VG-TX-01': {
    title: 'Clear separation & QR labeling of VietGAP produce',
    requirement: 'Clearly distinguish VietGAP-certified produce from conventional or external products.',
    checkpoints: [
      'VietGAP produce labeled with QR traceability stickers on individual items or cartons.',
      'Certified staging area clearly separated from Grade 2 or uncertified lots.',
    ],
    evidenceRequired: 'Photo of VietGAP QR traceability labels applied to produce or cartons.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.6.1',
  },
  'VG-TX-02': {
    title: 'Unique Lot ID linked to block and harvest date',
    requirement: 'Every harvest batch must carry a Lot ID linked to its block and harvest date for traceability.',
    checkpoints: [
      'Lot ID encodes Season ID, Block ID, and harvest date.',
      'Scanning the QR code traces back to the complete fertilization and spraying history.',
    ],
    evidenceRequired: 'Photo of dispatch note or harvest Lot ID label.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.6.2',
  },
  'VG-TX-03': {
    title: 'Procedure for handling & disposing non-conforming produce',
    requirement: 'Maintain a procedure for segregating and disposing of damaged, diseased, or non-compliant produce.',
    checkpoints: [
      'Damaged or diseased produce collected separately in covered reject bins.',
      'Disposal record or composting log maintained for rejected batches.',
    ],
    evidenceRequired: 'Photo of reject produce bin or disposal log.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.6.3',
  },

  // PART 7: LABOR SAFETY & ENVIRONMENT
  'VG-AT-01': {
    title: 'Full PPE provided for farm workers',
    requirement: 'Workers must be equipped with full protective gear: suits, gloves, masks, and goggles.',
    checkpoints: [
      'Spraying technicians wear waterproof suits, activated-carbon respirators, rubber gloves, and boots.',
      'Harvest workers wear food-safe gloves and clean aprons.',
    ],
    evidenceRequired: 'Photo of workers wearing full PPE during farm operations.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.7.1',
  },
  'VG-AT-02': {
    title: 'First-aid kit and workplace safety rules posted',
    requirement: 'First-aid kit and workplace safety rules must be available and visibly posted.',
    checkpoints: [
      'First-aid cabinet stocked with bandages, antiseptic, saline, eye drops, and valid medicines.',
      'Safety rules and emergency hotline (115) posted at office and packing house.',
    ],
    evidenceRequired: 'Photo of stocked first-aid cabinet and posted workplace safety rules.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.7.2',
  },
  'VG-AT-03': {
    title: 'Strict ban on reusing chemical containers for produce',
    requirement: 'Strictly prohibit reusing fertilizer or pesticide containers to hold agricultural produce.',
    checkpoints: [
      'Never use buckets, basins, or bags that previously held agrochemicals for harvested produce.',
      'Empty fertilizer bags stacked neatly in waste storage awaiting recycling handover.',
    ],
    evidenceRequired: 'Photo of dedicated empty fertilizer bag storage area away from packing zone.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.7.3',
  },
  'VG-AT-04': {
    title: 'Proper collection & treatment of crop residue and wastewater',
    requirement: 'Maintain proper collection and treatment for domestic waste, crop residues, and wastewater.',
    checkpoints: [
      'Pruned leaves and post-season crop residues collected into compost pits or organic waste points.',
      'Packing house wash water routed through sand settling tanks before ecological discharge.',
    ],
    evidenceRequired: 'Photo of crop residue compost pit or wastewater settling filtration tank.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.7.4',
  },

  // ADDITIONAL STANDARDS CATALOG IDs (used on VietGapStandardsPage)
  'VG-CS-05': {
    title: 'Seeds and planting stock have traceable origin and invoices',
    requirement: 'Propagating seeds/seedlings accompanied by valid commercial invoices and declared germination rates.',
    checkpoints: [
      'Seed packaging within expiration date with supplier/importer details clearly printed.',
      'Purchase invoices for seeds/seedlings from licensed agricultural suppliers.',
    ],
    evidenceRequired: 'Photo of seed packaging labels and purchase invoices.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.2.5',
  },
  'VG-NL-05': {
    title: 'Pesticide application strictly follows 4-right principles',
    requirement: 'Pesticide application strictly follows label directions: right target, right timing, right dose, right technique.',
    checkpoints: [
      'Apply pesticides only when pest density exceeds the economic threshold.',
      'Mix at recommended concentration using calibrated pressure sprayers.',
    ],
    evidenceRequired: 'Pesticide spraying diary record with field pest scouting photos.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.3.5',
  },
  'VG-NL-06': {
    title: 'Strict adherence to Pre-Harvest Intervals (PHI) before harvest',
    requirement: 'Harvesting strictly delayed until after the required Pre-Harvest Interval (PHI) stated on the chemical label.',
    checkpoints: [
      'System automatically verifies day gap between last pesticide spray and harvest date.',
      'Triggers red warning and blocks harvest recording if PHI is violated.',
    ],
    evidenceRequired: 'Automated PHI compliance verification report exported from the system.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.3.6',
  },
  'VG-NL-07': {
    title: 'Chemical containers rinsed 3 times and deposited in hazardous bins',
    requirement: 'Pesticide containers must be triple-rinsed and deposited in designated secure hazardous collection tanks.',
    checkpoints: [
      'Concrete or lidded hazardous container tank constructed securely.',
      'Located far from water sources with clear hazard warning signage.',
    ],
    evidenceRequired: 'Photo of compliant hazardous pesticide container storage tank on-farm.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.3.7',
  },
  'VG-TX-04': {
    title: 'Storage cold room maintains proper temperature and humidity',
    requirement: 'Storage cold rooms maintain verified temperature and humidity settings to preserve quality.',
    checkpoints: [
      'Daily cold-room temperature monitoring using calibrated thermometer.',
      'Produce stacked on pallets at least 15cm away from walls and floors.',
    ],
    evidenceRequired: 'Photo of cold storage thermometer and elevated pallet arrangement.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.4.4',
  },
  'VG-TX-05': {
    title: 'Packaging materials food-grade and hygienic',
    requirement: 'Carton boxes and plastic wrapping must be clean, food-safe, and never reused from agrochemical storage.',
    checkpoints: [
      'Food-grade packaging materials dedicated solely to fresh produce.',
      'Stored in a dry, enclosed area free from moisture, mold, and dust.',
    ],
    evidenceRequired: 'Photo of packaging material storage and clean produce cartons.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.4.5',
  },
  'VG-TX-06': {
    title: 'Transport vehicles clean, covered, and segregated from contaminants',
    requirement: 'Transport vehicles washed before loading; covered or refrigerated, strictly isolated from chemicals.',
    checkpoints: [
      'Dry, clean cargo bay free of unpleasant odors or chemical residues.',
      'Produce protected from crushing and direct harsh sunlight during transit.',
    ],
    evidenceRequired: 'Photo of clean produce delivery truck/transport vehicle.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.4.6',
  },
  'VG-QX-01': {
    title: 'Marketed products labeled with traceable QR codes',
    requirement: 'Product packaging marked with farm identity, harvest batch number, and verified origin QR code.',
    checkpoints: [
      'Scanning QR code displays full planting, fertilization, and spraying history.',
      'Clear expiration date and storage instructions printed on label.',
    ],
    evidenceRequired: 'Photo of VietGAP QR traceability stickers applied to product packaging.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.5.1',
  },
  'VG-QX-02': {
    title: 'Documented complaint handling and product recall procedure',
    requirement: 'Documented procedures to handle customer complaints and initiate rapid recalls for compromised batches.',
    checkpoints: [
      'Clearly assigns personnel responsible for executing product recalls.',
      'Maintains customer complaint intake and resolution logbook.',
    ],
    evidenceRequired: 'Photo of written Complaint Handling and Product Recall SOP.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.5.2',
  },
  'VG-AT-05': {
    title: 'Proper collection & treatment of crop residue and organic waste',
    requirement: 'Crop residues and plant waste collected and composted properly to prevent pest breeding.',
    checkpoints: [
      'Pruned foliage and crop residues gathered into designated compost areas.',
      'No unmanaged rotting plant waste left near production blocks.',
    ],
    evidenceRequired: 'Photo of organic crop residue collection and composting area.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.6.5',
  },
  'VG-AT-06': {
    title: 'Annual occupational health checks for direct farm labor',
    requirement: 'Field personnel undergo annual medical checkups; workers with communicable diseases barred from food handling.',
    checkpoints: [
      'Annual medical examination certificates or worker health logbook maintained.',
      'Workers showing signs of communicable illness reassigned away from produce handling.',
    ],
    evidenceRequired: 'Photo of annual worker health checkup certificates or summary list.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.6.6',
  },
  'VG-AT-07': {
    title: 'Domestic household waste sorted in covered bins',
    requirement: 'Domestic trash must be sorted in lidded bins and routinely disposed of at municipal stations.',
    checkpoints: [
      'Lidded domestic trash bins placed in designated worker rest areas.',
      'Dining and rest areas kept clean and sanitary.',
    ],
    evidenceRequired: 'Photo of lidded domestic waste bins in worker rest areas.',
    tcvnClause: 'TCVN 11892-1:2017 Clause 4.6.7',
  },
};

export const VIETGAP_CATEGORY_DESC_EN: Record<string, string> = {
  RECORDS_AND_TRAINING: 'Manage legal dossiers, VietGAP training certificates, staff competency, and cultivation diaries.',
  INPUTS_AND_TESTING: 'Control soil quality, QCVN irrigation water standards, and traceable seed origin.',
  FERTILIZER_PESTICIDE_MANAGEMENT: 'Approved fertilizer registers, organic composting, biological pesticides, and PHI compliance.',
  HARVEST_STORAGE_TRANSPORT: 'Sanitary harvesting, temperature-controlled storage, food-grade packaging, and clean transport.',
  TRACEABILITY_PRODUCT: 'Product lot coding, transparent QR traceability labels, and complaint/recall procedures.',
  LABOR_SAFETY_ENVIRONMENT: 'Personal protective equipment (PPE), first-aid kits, hazardous waste tanks, and farm hygiene.',
};

export function getLocalizedCriterionName(
  ruleCode: string | null | undefined,
  fallbackName: string | null | undefined,
  lang: string
): string {
  if (lang === 'en' && ruleCode && VIETGAP_CRITERIA_EN[ruleCode]) {
    return VIETGAP_CRITERIA_EN[ruleCode].title;
  }
  return fallbackName ?? (lang === 'en' ? 'Criterion' : 'Tiêu chí');
}

export function getLocalizedCriterionKnowledge(
  ruleCode: string | null | undefined,
  lang: string
): VietGapCriterionKnowledge | undefined {
  if (!ruleCode) return undefined;
  const base = VIETGAP_CRITERIA_KNOWLEDGE[ruleCode];
  if (!base) return undefined;
  if (lang === 'en') {
    const en = VIETGAP_CRITERIA_EN[ruleCode];
    if (en) {
      return {
        ruleCode,
        requirement: en.requirement,
        checkpoints: en.checkpoints,
        evidenceRequired: en.evidenceRequired,
        tcvnClause: en.tcvnClause,
      };
    }
  }
  return base;
}

export function localizeChecklistNote(note: string | null | undefined, lang: string): string {
  if (!note) return '';
  if (lang !== 'en') return note;

  return note
    .replace(/\[Tự động đối soát\]/gi, '[Auto-Verified]')
    .replace(/Hệ thống tự động đối soát:/gi, 'System auto-verification:')
    .replace(/Hệ thống tự động quét CSDL:/gi, 'System DB auto-scan:')
    .replace(/Đã ghi nhận (\d+) phiếu/gi, 'Recorded $1 record(s)')
    .replace(/Đã ghi nhận (\d+) đợt/gi, 'Recorded $1 session(s)')
    .replace(/Đã ghi nhận (\d+) hoạt động/gi, 'Recorded $1 activity record(s)')
    .replace(/Đã ghi nhận (\d+) lô thu hoạch/gi, 'Recorded $1 harvest batch(es)')
    .replace(/Đã ghi nhận (\d+) thiết bị/gi, 'Recorded $1 equipment item(s)')
    .replace(/Chưa có dữ liệu/gi, 'No records found yet')
    .replace(/Chưa ghi nhận/gi, 'Not yet recorded')
    .replace(/Đạt chuẩn/gi, 'Compliant')
    .replace(/Chưa đạt/gi, 'Non-compliant')
    .replace(/Không vi phạm thời gian cách ly PHI/gi, 'No PHI quarantine violations detected')
    .replace(/Vi phạm thời gian cách ly PHI/gi, 'PHI quarantine violation detected');
}
