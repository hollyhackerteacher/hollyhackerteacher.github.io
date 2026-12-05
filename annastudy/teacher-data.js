// Transcribed from photographed teacher packet. See SOURCE_REVIEW.md for limits.
// Each entry retains the packet section, brand, generic, and source image.
const parseSet=(text)=>text.trim().split('\n').map(line=>{
  const [section,brands,generic,source,form='',note='']=line.split('|').map(s=>s.trim());
  return {section,brands:brands.split(';'),generic,source,category:section,form,note};
});
const teacherSets=[
{name:'CNS Village',label:'CNS unit',icon:'🧠',color:'#dc8caa',drugs:parseSet(`
NDRI antidepressant|Wellbutrin|Bupropion|IMG_2413|Tablet; ER tablet|Do not crush or chew ER
SARI antidepressant|Desyrel|Trazodone|IMG_2413|Tablet
SSRI antidepressant|Celexa|Citalopram|IMG_2413|Tablet; liquid
SSRI antidepressant|Lexapro|Escitalopram|IMG_2413|Tablet; liquid
SSRI antidepressant|Paxil;Paxil CR|Paroxetine|IMG_2413|Tablet; liquid|Do not crush or chew CR
SSRI antidepressant|Prozac|Fluoxetine|IMG_2413|Capsule; tablet; liquid
SSRI antidepressant|Zoloft|Sertraline|IMG_2413|Tablet; liquid
SNRI antidepressant|Cymbalta|Duloxetine|IMG_2413|Capsule
SNRI antidepressant|Effexor;Effexor XR|Venlafaxine|IMG_2413|Tablet; capsule|Do not crush or chew XR
SNRI antidepressant|Pristiq|Desvenlafaxine|IMG_2413|Tablet
TCA antidepressant|Elavil|Amitriptyline|IMG_2414|Tablet; injection
TeCA antidepressant|Remeron|Mirtazapine|IMG_2415|Tablet; ODT
Antipsychotic|Abilify|Aripiprazole|IMG_2415|Tablet; ODT; liquid; injection
Antipsychotic|Clozaril|Clozapine|IMG_2415|Tablet; ODT; liquid|Packet notes REMS and neutropenia risk
Antipsychotic|Haldol|Haloperidol|IMG_2415|Tablet; liquid; injection
Antipsychotic|Risperdal|Risperidone|IMG_2415|Tablet; ODT; liquid; injection
Antipsychotic|Seroquel|Quetiapine|IMG_2415|Tablet; XR tablet
Antipsychotic|Zyprexa|Olanzapine|IMG_2415|Tablet; ODT; injection
Sedative-hypnotic|Ambien;Ambien CR|Zolpidem|IMG_2415|Tablet; ER tablet
Non-benzodiazepine anxiolytic|BuSpar|Buspirone|IMG_2415|Tablet
Non-stimulant ADHD|Strattera|Atomoxetine|IMG_2415|Capsule
Benzodiazepines C-IV|Ativan|Lorazepam|IMG_2416|Tablet; injection
Benzodiazepines C-IV|Klonopin|Clonazepam|IMG_2416|Tablet; ODT
Benzodiazepines C-IV|Restoril|Temazepam|IMG_2416|Capsule
Benzodiazepines C-IV|Valium|Diazepam|IMG_2416|Tablet; liquid; injection
Benzodiazepines C-IV|Xanax|Alprazolam|IMG_2416|Tablet; ER tablet; ODT; liquid
ADHD stimulant C-II|Adderall;Adderall XR|Dextroamphetamine/Amphetamine|IMG_2416|Tablet; capsule
ADHD stimulant C-II|Concerta|Methylphenidate ER|IMG_2416|ER tablet
ADHD stimulant C-II|Focalin;Focalin XR|Dexmethylphenidate|IMG_2416|Tablet; ER capsule
ADHD stimulant C-II|Ritalin|Methylphenidate|IMG_2416|Tablet; LA capsule
ADHD stimulant C-II|Vyvanse|Lisdexamfetamine|IMG_2416|Capsule; chewable tablet
Wakefulness agent|Provigil|Modafinil|IMG_2416|Tablet
Parkinson’s|Sinemet|Carbidopa/Levodopa|IMG_2416|Tablet
Cognitive enhancer|Aricept|Donepezil|IMG_2417|Tablet; ODT; liquid
Cognitive enhancer|Namenda|Memantine|IMG_2417|Tablet; ER capsule; liquid
Anticonvulsant / mood stabilizer|Depakote|Divalproex Sodium|IMG_2417|DR tablet; ER tablet; sprinkle capsule
Anticonvulsant / mood stabilizer|Keppra|Levetiracetam|IMG_2417|Tablet; liquid
Anticonvulsant / mood stabilizer|Lamictal|Lamotrigine|IMG_2417|Tablet; chewable tablet
Anticonvulsant / mood stabilizer|Lyrica|Pregabalin|IMG_2417|Capsule
Anticonvulsant / mood stabilizer|Neurontin|Gabapentin|IMG_2417|Tablet; capsule; liquid
Anticonvulsant / mood stabilizer|Tegretol|Carbamazepine|IMG_2417|IR tablet; ER tablet; suspension
Anticonvulsant / mood stabilizer|Topamax|Topiramate|IMG_2417|Tablet; capsule
`)},
{name:'Pain Village',label:'Pain unit',icon:'💜',color:'#a488c4',drugs:parseSet(`
Opioid analgesic C-II|Demerol|Meperidine|IMG_2419
Opioid analgesic C-II|Duragesic|Fentanyl|IMG_2419|Patch
Opioid analgesic C-II|Dilaudid|Hydromorphone|IMG_2419
Opioid analgesic C-II|Kadian|Morphine sustained release|IMG_2419|Capsule
Opioid analgesic C-II|Norco|Hydrocodone/Acetaminophen|IMG_2419
Opioid analgesic C-II|OxyContin|Oxycodone extended release|IMG_2419|ER tablet
Opioid analgesic C-II|Percocet|Acetaminophen/Oxycodone|IMG_2419
Opioid analgesic C-II|Sublimaze|Fentanyl|IMG_2419|Injection
Opioid analgesic C-III|Tylenol #2|Acetaminophen 300 mg / Codeine 15 mg|IMG_2419|Tablet
Opioid analgesic C-III|Tylenol #3|Acetaminophen 300 mg / Codeine 30 mg|IMG_2419|Tablet
Opioid analgesic C-III|Tylenol #4|Acetaminophen 300 mg / Codeine 60 mg|IMG_2419|Tablet
Opioid analgesic C-IV|Ultram|Tramadol|IMG_2419|Tablet; ER tablet
`)},
{name:'Heart Village',label:'Cardiovascular unit',icon:'❤️',color:'#d67871',drugs:parseSet(`
ACE antihypertensive|Altace|Ramipril|IMG_2424|Capsule
ACE antihypertensive|Prinivil|Lisinopril|IMG_2424|Tablet
ARB antihypertensive|Cozaar|Losartan|IMG_2424|Tablet
ARB antihypertensive|Diovan|Valsartan|IMG_2424|Tablet
Beta blocker antihypertensive|Coreg|Carvedilol|IMG_2424|Tablet; capsule
Beta blocker antihypertensive|Inderal LA|Propranolol|IMG_2424|Capsule
Beta blocker antihypertensive|Lopressor|Metoprolol Tartrate|IMG_2424|Tablet; injection
Beta blocker antihypertensive|Toprol XL|Metoprolol Succinate|IMG_2424|Tablet
CCB antihypertensive|Norvasc|Amlodipine|IMG_2424|Tablet
CCB antihypertensive|Procardia;Procardia XL|Nifedipine|IMG_2424
CCB antihypertensive|Calan|Verapamil|IMG_2424
CCB antihypertensive|Cardizem|Diltiazem|IMG_2424
CCB/ACE antihypertensive|Lotrel|Amlodipine/Benazepril|IMG_2425
Alpha-2 antihypertensive|Catapres|Clonidine|IMG_2425
ARNI|Entresto|Sacubitril/Valsartan|IMG_2425
Antihyperlipidemic|Crestor|Rosuvastatin|IMG_2425
Antihyperlipidemic|Lipitor|Atorvastatin|IMG_2425
Antihyperlipidemic|Pravachol|Pravastatin|IMG_2425
Antihyperlipidemic|Tricor|Fenofibrate|IMG_2425
Antihyperlipidemic|Zetia|Ezetimibe|IMG_2425
Antihyperlipidemic|Zocor|Simvastatin|IMG_2425
Antiplatelet|Plavix|Clopidogrel|IMG_2425
Anticoagulant|Coumadin|Warfarin|IMG_2426|Tablet|Monitor INR
Anticoagulant|Eliquis|Apixaban|IMG_2426|Tablet
Anticoagulant|Hep-Lock Flush|Heparin|IMG_2426|Injection
Anticoagulant|Lovenox|Enoxaparin|IMG_2426|Injection
Anticoagulant|Pradaxa|Dabigatran|IMG_2426|Capsule|Keep in original packaging
Anticoagulant|Xarelto|Rivaroxaban|IMG_2426|Tablet
Diuretic|Aldactone|Spironolactone|IMG_2426|Tablet
Diuretic|Microzide|Hydrochlorothiazide (HCTZ)|IMG_2426|Tablet
Diuretic|Lasix|Furosemide|IMG_2426|Tablet
Nitrate|Imdur|Isosorbide Mononitrate|IMG_2426|Tablet
Nitrate|Nitrostat|Nitroglycerin|IMG_2426|Sublingual tablet|Store in original glass container
Miscellaneous heart medicine|Klor-Con|Potassium Chloride|IMG_2427
Miscellaneous heart medicine|Lanoxin|Digoxin|IMG_2427
Miscellaneous heart medicine|Mephyton|Phytonadione|IMG_2427
Miscellaneous heart medicine|Nexterone|Amiodarone|IMG_2427
Miscellaneous heart medicine|Ranexa|Ranolazine|IMG_2427
`)},
{name:'Breath Village',label:'Respiratory unit',icon:'🌬️',color:'#73a8c0',drugs:parseSet(`
SABA/SAMA|DuoNeb|Ipratropium/Albuterol|IMG_2429|Nebulizer solution
SABA/SAMA|Combivent|Ipratropium/Albuterol|IMG_2429|Inhaler
ICS/LABA|AirDuo RespiClick|Fluticasone/Salmeterol|IMG_2429|Dry powder inhaler
ICS/LABA|Advair Diskus;Advair HFA|Fluticasone/Salmeterol|IMG_2429|Inhaler
ICS/LABA|Breo Ellipta|Fluticasone/Vilanterol|IMG_2429|Inhaler
ICS/LABA/LAMA|Trelegy Ellipta|Fluticasone/Umeclidinium/Vilanterol|IMG_2429|Inhaler
LAMA|Spiriva|Tiotropium|IMG_2429|Inhaler|Do not swallow HandiHaler capsules
LAMA/LABA|Anoro Ellipta|Umeclidinium/Vilanterol|IMG_2430|Inhaler
SAMA|Atrovent|Ipratropium|IMG_2430|Inhaler; nasal spray
SABA|Xopenex|Levalbuterol|IMG_2430|Inhaler; nebulizer solution
SABA|ProAir HFA|Albuterol|IMG_2430|Inhaler
SABA|Proventil HFA|Albuterol|IMG_2430|Inhaler
SABA|Ventolin HFA|Albuterol|IMG_2430|Inhaler
Leukotriene antagonist|Singulair|Montelukast|IMG_2430|Tablet; chewable; granules|Packet notes neuropsychiatric warning
Leukotriene antagonist|Accolate|Zafirlukast|IMG_2430|Tablet
SMART/MART|Dulera|Mometasone/Formoterol|IMG_2430|Inhaler
SMART/MART|Symbicort|Budesonide/Formoterol|IMG_2430|Inhaler
Inhaled corticosteroid|Flovent|Fluticasone|IMG_2431|Inhaler
Inhaled corticosteroid|Pulmicort|Budesonide|IMG_2431|Inhaler
Inhaled corticosteroid|Qvar|Beclomethasone|IMG_2431|Inhaler
Cough/cold|Delsym|Dextromethorphan|IMG_2431
Cough/cold|Mucinex|Guaifenesin|IMG_2431
Cough/cold|Tessalon Perles|Benzonatate|IMG_2431
Cough/cold|Promethazine DM|Dextromethorphan/Promethazine|IMG_2431|Syrup
Allergy/decongestant|Astepro|Azelastine|IMG_2431
Allergy/decongestant|Allegra|Fexofenadine|IMG_2431
Allergy/decongestant|Benadryl|Diphenhydramine|IMG_2431
Allergy/decongestant|Claritin|Loratadine|IMG_2431
Allergy/decongestant|Xyzal|Levocetirizine|IMG_2431
Allergy/decongestant|Zyrtec|Cetirizine|IMG_2431
Allergy/decongestant|Afrin|Oxymetazoline|IMG_2431
Allergy/decongestant|Sudafed|Pseudoephedrine|IMG_2431
Steroid|Decadron|Dexamethasone|IMG_2432
Steroid|Deltasone|Prednisone|IMG_2432
Steroid|Flonase|Fluticasone|IMG_2432
Steroid|Medrol|Methylprednisolone|IMG_2432
Steroid|Nasacort AQ|Triamcinolone|IMG_2432
Steroid|Nasonex|Mometasone|IMG_2432
Steroid|Orapred|Prednisolone|IMG_2432
Sympathomimetic|EpiPen|Epinephrine|IMG_2432
`)},
{name:'Endocrine Village',label:'Hormone & endocrine unit',icon:'🌿',color:'#88af79',drugs:parseSet(`
Testosterone C-III|AndroDerm|Testosterone|IMG_2434|Patch
Testosterone C-III|AndroGel|Testosterone|IMG_2434|Gel
Testosterone C-III|Depo-Testosterone|Testosterone Cypionate|IMG_2434|Injection
SGLT2 inhibitor|Farxiga|Dapagliflozin|IMG_2434|Tablet
SGLT2 inhibitor|Jardiance|Empagliflozin|IMG_2434|Tablet
SGLT2 inhibitor|Invokana|Canagliflozin|IMG_2434|Tablet
GLP-1 agonist|Ozempic|Semaglutide|IMG_2434|Injection
GLP-1 agonist|Rybelsus|Semaglutide|IMG_2434|Tablet
GLP-1 agonist|Trulicity|Dulaglutide|IMG_2434|Injection
GLP-1 agonist|Victoza|Liraglutide|IMG_2434|Injection
GIP/GLP-1 agonist|Mounjaro|Tirzepatide|IMG_2434|Injection
Oral antidiabetic|Actos|Pioglitazone|IMG_2435|Tablet
Oral antidiabetic|Amaryl|Glimepiride|IMG_2435|Tablet
Oral antidiabetic|Diabeta|Glyburide|IMG_2435|Tablet
Oral antidiabetic|Glucophage XR|Metformin|IMG_2435|ER tablet
Oral antidiabetic|Glucotrol XL|Glipizide|IMG_2435|ER tablet
DPP-4 inhibitor|Januvia|Sitagliptin|IMG_2435|Tablet
DPP-4 inhibitor|Onglyza|Saxagliptin|IMG_2435|Tablet
DPP-4 inhibitor|Tradjenta|Linagliptin|IMG_2435|Tablet
Rapid-acting insulin|Humalog|Insulin Lispro|IMG_2436|Injection
Rapid-acting insulin|Novolog|Insulin Aspart|IMG_2436|Injection
Long-acting insulin|Lantus|Insulin Glargine|IMG_2436|Injection
Long-acting insulin|Levemir|Insulin Detemir|IMG_2436|Injection
Long-acting insulin|Tresiba|Insulin Degludec|IMG_2436|Injection
Long-acting insulin|Toujeo|Insulin Glargine|IMG_2436|Injection
Intermediate-acting insulin|Humulin N|Insulin Isophane (NPH)|IMG_2436|Injection
Intermediate-acting insulin|Novolin N|Insulin Isophane (NPH)|IMG_2436|Injection
Alpha-1 blocker|Flomax|Tamsulosin|IMG_2436|Capsule
5-alpha reductase inhibitor|Proscar|Finasteride|IMG_2436|Tablet
Hormonal contraceptive|Ortho Tri-Cyclen|Ethinyl Estradiol/Norgestimate|IMG_2437|Tablet
Hormonal contraceptive|Yaz|Drospirenone/Ethinyl Estradiol|IMG_2437|Tablet
Hormonal contraceptive|Depo-Provera|Medroxyprogesterone Acetate|IMG_2437|Injection
Hormonal contraceptive|NuvaRing|Ethinyl Estradiol/Etonogestrel|IMG_2437|Vaginal ring
Hormonal contraceptive|Nexplanon|Etonogestrel|IMG_2437|Implant
Hormonal contraceptive|Mirena|Levonorgestrel|IMG_2437|IUD
Hormonal contraceptive|Plan B One-Step|Levonorgestrel|IMG_2437|Tablet
Hormonal contraceptive|Ortho Micronor|Norethindrone|IMG_2437|Tablet
Thyroid hormone|Cytomel|Liothyronine|IMG_2437|Tablet
Thyroid hormone|Synthroid|Levothyroxine|IMG_2437|Tablet
Hormone replacement|Estrace|Estradiol|IMG_2438|Tablet; vaginal cream
Hormone replacement|Prometrium|Progesterone|IMG_2438|Capsule
Hormone replacement|Provera|Medroxyprogesterone|IMG_2438|Tablet
Hormone replacement|CombiPatch|Estradiol/Norethindrone Acetate|IMG_2438|Patch
`)},
{name:'Guild Market',label:'Miscellaneous medicine unit',icon:'🏪',color:'#d6a862',drugs:parseSet(`
Bisphosphonate|Boniva|Ibandronate|IMG_2440
Bisphosphonate|Fosamax|Alendronate|IMG_2440
Bisphosphonate|Reclast|Zoledronic Acid|IMG_2440
Urinary antispasmodic|Ditropan XL|Oxybutynin|IMG_2440
Urinary antispasmodic|Vesicare|Solifenacin|IMG_2440
Proton pump inhibitor|Nexium|Esomeprazole|IMG_2440
Proton pump inhibitor|Prevacid|Lansoprazole|IMG_2440
Proton pump inhibitor|Prilosec|Omeprazole|IMG_2440
Proton pump inhibitor|Protonix|Pantoprazole|IMG_2440
PDE-5 inhibitor|Cialis|Tadalafil|IMG_2440
PDE-5 inhibitor|Viagra|Sildenafil Citrate|IMG_2440
H2 blocker|Pepcid|Famotidine|IMG_2441
Antiemetic|Antivert|Meclizine|IMG_2441
Antiemetic|Phenergan|Promethazine|IMG_2441
Antiemetic|Zofran|Ondansetron|IMG_2441
Antineoplastic|Arimidex|Anastrozole|IMG_2441
Antineoplastic|Adrucil (5-FU)|Fluorouracil|IMG_2441
Antineoplastic|Femara|Letrozole|IMG_2441
Antineoplastic|Trexall|Methotrexate|IMG_2441
Glaucoma eye drops|Cosopt|Dorzolamide/Timolol|IMG_2441|Eye drops
Glaucoma eye drops|Lumigan|Bimatoprost|IMG_2441|Eye drops
Glaucoma eye drops|Timoptic|Timolol|IMG_2441|Eye drops
Glaucoma eye drops|Trusopt|Dorzolamide|IMG_2441|Eye drops
Glaucoma eye drops|Xalatan|Latanoprost|IMG_2441|Eye drops
Immunosuppressant|Gengraf;Neoral;Sandimmune|Cyclosporine|IMG_2442
Immunosuppressant|Humira|Adalimumab|IMG_2442
Immunosuppressant|Plaquenil|Hydroxychloroquine|IMG_2442
Miscellaneous|Adipex-P|Phentermine|IMG_2442
Miscellaneous|Zyban|Bupropion|IMG_2442
Miscellaneous|Lomotil|Atropine/Diphenoxylate|IMG_2442
Miscellaneous|Carafate|Sucralfate|IMG_2442
Miscellaneous|Creon|Pancrelipase|IMG_2442
Miscellaneous|Linzess|Linaclotide|IMG_2442
Miscellaneous OTC|Senna Plus|Docusate/Senna|IMG_2442
Miscellaneous OTC|Dramamine|Dimenhydrinate|IMG_2442
Miscellaneous OTC|MiraLAX|Polyethylene Glycol 3350|IMG_2442
Miscellaneous OTC|Colace|Docusate|IMG_2442
Miscellaneous OTC|Imodium AD|Loperamide|IMG_2442
`)}
];
let teacherOffset=0;for(const set of teacherSets){set.offset=teacherOffset;teacherOffset+=set.drugs.length;}

// Follow-up photos: append with explicit IDs after the original offsets are frozen.
// Never derive these IDs from position inside a village.
{
  let nextId=36+teacherOffset;
  for(const [village, sourceRows] of [
    [1,`Non-opioid analgesic|Journavx|Suzetrigine|IMG_2420|Film-coated tablet
Gout medicine|Colcrys|Colchicine|IMG_2420|Tablet
Gout medicine|Zyloprim|Allopurinol|IMG_2420|Tablet
Combination analgesic|Fioricet|Acetaminophen/Butalbital/Caffeine|IMG_2420|
Antimigraine agent|Imitrex|Sumatriptan|IMG_2420|Tablet; nasal spray; injection
Antimigraine agent|Maxalt|Rizatriptan|IMG_2420|Tablet
Antimigraine agent|Treximet|Naproxen/Sumatriptan|IMG_2420|Tablet
COX-2 inhibitor|Celebrex|Celecoxib|IMG_2420|Capsule
NSAID|Mobic|Meloxicam|IMG_2420|Tablet; liquid
NSAID|Toradol|Ketorolac|IMG_2420|Tablet; injection
NSAID|Voltaren|Diclofenac|IMG_2420|
Topical anesthetic|Lidoderm|Lidocaine|IMG_2421|Patch
Muscle relaxer|Soma|Carisoprodol|IMG_2421|Tablet
Muscle relaxer|Flexeril|Cyclobenzaprine|IMG_2421|Tablet
Muscle relaxer|Robaxin|Methocarbamol|IMG_2421|Tablet
Muscle relaxer|Zanaflex|Tizanidine|IMG_2421|Tablet; capsule
Opioid antagonist|Vivitrol|Naltrexone|IMG_2421|Injection
Opioid partial agonist|Subutex|Buprenorphine|IMG_2421|Sublingual tablet
Opioid partial agonist combination|Suboxone|Buprenorphine/Naloxone|IMG_2421|
Opioid antagonist|Narcan|Naloxone|IMG_2421|Nasal spray
NSAID|Motrin|Ibuprofen|IMG_2422|Tablet; liquid
Analgesic|Tylenol|Acetaminophen (APAP)|IMG_2422|Tablet; chewable tablet; capsule; liquid
NSAID|Advil|Ibuprofen|IMG_2422|Tablet; caplet; gel cap; liquid
NSAID|Aleve|Naproxen|IMG_2422|Tablet; caplet; gel cap
Combination analgesic|Excedrin|Acetaminophen/Aspirin/Caffeine|IMG_2422|Tablet`],
    [2,`Antihyperlipidemic|Fish Oil|Omega-3 Polyunsaturated Fatty Acids|IMG_2427|Capsule; liquid
Antiplatelet agent/NSAID|Bayer;Ecotrin|Aspirin|IMG_2427|Tablet; chewable tablet; enteric-coated tablet; ER capsule`],
    [4,`DPP-4 inhibitor + biguanide|Janumet|Sitagliptin/Metformin|IMG_2435|Tablet
DPP-4 inhibitor + biguanide|Jentadueto|Linagliptin/Metformin|IMG_2435|Tablet
Short-acting insulin|Humulin R|Insulin Regular (Human)|IMG_2435|Injection
Short-acting insulin|Novolin R|Insulin Regular (Human)|IMG_2435|Injection`]
  ]){
    for(const drug of parseSet(sourceRows))teacherSets[village].drugs.push({...drug,id:nextId++});
  }
}
