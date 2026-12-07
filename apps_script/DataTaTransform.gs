/**
 * Pasang pada Extensions > Apps Script di spreadsheet data_ta
 * (19N-Y-ZEsaK3_63UvT81YrKNSITCDGJ-lL_PJtUlbWWg).
 *
 * Mengubah tab "Data_asli" menjadi tab "Data_diapakan" dengan 59 kolom (A:BG),
 * dropdown STATUS VERIFIKASI COD, format tanggal dd/MM/yyyy, format angka,
 * dan perilaku onEdit/updateDailyAging yang identik dengan sheet "data_HARIFF".
 */

const DATA_TA_SOURCE_SHEET = 'Data_asli';
const DATA_TA_TARGET_SHEET = 'Data_diapakan';

const DATA_TA_HEADERS = [
  'NO',
  'UNIQUE',
  'SITE ID',
  'SITE NAME',
  'SP',
  'REGIONAL TIF',
  'WITEL',
  'Grouping',
  'STO',
  'DASAR ORDER',
  'STATUS INFRA',
  'TAHUN PROJECT',
  'PROJECT OWNER',
  'CNOP / OLO',
  'TEMATIK',
  'PRIORITAS ORDER',
  'NILAI DRM/WO',
  'NILAI REKON/REVIEW',
  '%Deviasi',
  'APPROVAL COD & DID',
  'Tgl APPROVAL GO',
  'STATUS VERIFIKASI COD',
  'KETERANGAN UPDATE',
  'STATUS OA',
  'Tgl Eval',
  'Keterangan Eval',
  'NILAI APPROVAL DESIGN',
  'GROUPING KENDALA',
  'GROUPING PERIZINAN',
  'GROUPING ALASAN DROP',
  'NILAI PERIZINAN',
  'TGL BA PERIZINAN',
  'KETERANGAN BA PERIZINAN',
  'STATUS BA PERIZINAN',
  'SUBKON',
  'PLAN RFS',
  'Tanggal Inhand',
  'Tanggal Finish Survey',
  'Tanggal Finish DRM',
  'Tanggal Finish Perizinan',
  'Tanggal Finish Material Preparation',
  'Tanggal Material Onsite',
  'Tanggal Finish Instalasi',
  'Tanggal Finish CT',
  'Tanggal Finish UT',
  'Tanggal Finish BAST',
  'Tanggal DROP',
  'Tanggal Plan DROP',
  'Tanggal HOLD',
  'Durasi Hold (Days)',
  'Jarak WO',
  'Catuan WO',
  'Progress Cut Off',
  'Real Start Progress',
  'Aging Progress',
  'Grouping Aging Progress',
  'NIM order',
  'GM TERRITORY',
  'WITEL LAMA (61)'
];

const DATA_TA_PROGRESS = [
  '00. DROP', '00. PLAN DROP', '00. HOLD', '03. L0 - Inhand NY Survey',
  '03. L0 - Survey', '04. L0 - DRM - NY Approve', '04. L0 - DRM - Approve',
  '05. L0 - Perizinan', '06. L0 - Material Preparation', '07. L0 - Material Delivery',
  '08. L0 - Progress Instalasi', '09. L0 - Ready Terkendala', '10. L0 - Ready',
  '10. L0 - Ready CT', '10. L0 - Ready UT', '10. L0 - Ready BAST', '14. Done BAST'
];

const DATA_TA_FINISH = {
  '03. L0 - Survey': 'Tanggal Finish Survey',
  '04. L0 - DRM - Approve': 'Tanggal Finish DRM',
  '05. L0 - Perizinan': 'Tanggal Finish Perizinan',
  '06. L0 - Material Preparation': 'Tanggal Finish Material Preparation',
  '07. L0 - Material Delivery': 'Tanggal Material Onsite',
  '08. L0 - Progress Instalasi': 'Tanggal Finish Instalasi',
  '10. L0 - Ready CT': 'Tanggal Finish CT',
  '10. L0 - Ready UT': 'Tanggal Finish UT',
  '10. L0 - Ready BAST': 'Tanggal Finish BAST'
};

const DATA_TA_NOTE = '\n[ImportMitra state] ';

const REGIONAL_TIF_MAP = {
  'SUMBAGUT': 'SUMBAGUT',
  'SUMBAGTENG': 'SUMBAGTENG',
  'SUMBAGSEL': 'SUMBAGSEL',
  'JAKARTA AND BANTEN': 'JAKARTA BANTEN',
  'EASTERN JABOTABEK': 'EASTERN JABOTABEK',
  'JABAR': 'JAWA BARAT',
  'JATENG-DIY': 'JAWA TENGAH & DIY',
  'JATIM': 'JAWA TIMUR',
  'BALI NUSRA': 'BALI NUSRA',
  'KALIMANTAN': 'KALIMANTAN',
  'SULAWESI': 'SULAWESI',
  'MALUKU DAN PAPUA': 'MALUKU PAPUA'
};

const GM_TERRITORY_MAP = {
  'LAMPUNG BENGKULU': 'GM AREA LAMPUNG',
  'ACEH': 'GM AREA MEDAN',
  'SUMUT': 'GM AREA MEDAN',
  'SUMBAGSEL': 'GM AREA PALEMBANG',
  'RIAU': 'GM AREA PEKANBARU',
  'SUMBAR JAMBI': 'GM AREA PEKANBARU',
  'BANDUNG': 'GM AREA BANDUNG',
  'BEKASI KARAWANG': 'GM AREA BEKASI',
  'PRIANGAN BARAT': 'GM AREA BOGOR',
  'PRIANGAN TIMUR': 'GM AREA CIREBON',
  'JAKARTA CENTRUM': 'GM AREA JAKARTA BARAT',
  'JAKARTA INNER': 'GM AREA JAKARTA BARAT',
  'JAKARTA OUTER': 'GM AREA JAKARTA TIMUR',
  'BANTEN': 'GM AREA TANGERANG',
  'BALI': 'GM AREA DENPASAR',
  'NUSA TENGGARA': 'GM AREA KUPANG',
  'JATIM BARAT': 'GM AREA MALANG',
  'SEMARANG JATENG UTARA': 'GM AREA SEMARANG',
  'JATIM TIMUR': 'GM AREA SIDOARJO',
  'SOLO JATENG TIMUR': 'GM AREA SOLO',
  'SURAMADU': 'GM AREA SURABAYA',
  'YOGYA JATENG SELATAN': 'GM AREA YOGYAKARTA',
  'KALSELTENG': 'GM AREA BANJARMASIN',
  'KALBAR': 'GM AREA PONTIANAK',
  'BALIKPAPAN': 'GM AREA SAMARINDA',
  'KALTIMTARA': 'GM AREA SAMARINDA',
  'PAPUA': 'GM AREA JAYAPURA',
  'PAPUA BARAT': 'GM AREA JAYAPURA',
  'SULBAGSEL': 'GM AREA MAKASSAR',
  'SUMALUT': 'GM AREA MANADO',
  'SULBAGTENG': 'GM AREA PALU'
};

const STO_WITEL_GROUPS = {
  'ACEH|ACEH': 'BAK,BIR,BKJ,BNA,BNN,BPD,CAG,DAR,GEU,IDI,JHO,JRM,KFR,KGH,KSG,KTN,LBR,LGS,LNO,LOA,LSK,LSM,LTM,MBO,MGD,MKL,MRU,PRL,PTL,SAB,SGI,SKL,SLG,SMM,SNA,SPU,SUS,TKN,TSE,TTN',
  'BALIKPAPAN|BALIKPAPAN': 'BAM,BRU,BTK,GSA,KGN,KJN,KRO,KTB,LAB,LIK,MGG,MJW,MKM,PNJ,PTG,SKU,TNG',
  'BALI|DENPASAR': 'BNO,JBR,KLM,KUT,MMN,NDA,NSD,PND,SAU,SMY,SWI,TOP,UBN',
  'BALI|SINGARAJA': 'APR,BLI,BTR,CDS,GIN,GMK,KNT,LVN,NGR,PUA,SGR,SMA,SRR,TBN,TPS,UBU',
  'BANDUNG|BANDUNG': 'BDK,CCD,CJA,DGO,GGK,HGM,LBG,SMD,TAS,TLE,TRG,UBR',
  'BANDUNG|BANDUNG BARAT': 'BJA,BTJ,CCL,CKW,CLL,CMI,CPT,CSA,CWD,GNH,LEM,MJY,NJG,PCH,PDL,PNL,RCK,RJW,SOR',
  'BANTEN|SERANG': 'BAY,BJO,BJT,BLJ,BRS,CKA,CKD,CLG,CRS,CSK,CWN,GRL,KMT,KRS,LBU,LWD,MEN,MER,MLP,PBN,PDG,PSU,RKS,SAG,SAM,SEG,SKE,TGR,TJO',
  'BANTEN|TANGERANG': 'CKL,CLD,CPA,CPD,CUG,GDS,KJO,LGK,LKG,MUK,PDR,PKU,PPG,PSK,RJG,RMP,SPT,SRH,SRP,TAN',
  'BEKASI KARAWANG|BEKASI': 'BBL,BEK,BGG,CBG,CBR,CIB,CIK,DNI,EJI,JBB,KLB,KRA,LMA,MGB,PBY,PDE,PKY,SMH,STN,SUE,TAR,TBL',
  'BEKASI KARAWANG|KARAWANG': 'CAS,CBU,CKP,CLM,CPL,JCG,JTS,KIA,KLI,KRW,PBS,PGD,PLD,PMN,PWK,RDK,SUB,TLJ,WDS',
  'JAKARTA CENTRUM|JAKARTA PUSAT': 'CID,CKN,CPP,GBC,GBI,KMY',
  'JAKARTA CENTRUM|JAKARTA UTARA': 'CIL,KLG,KTX,KTZ,MBS,MKR,MRD,PDM,STR,TPR',
  'JAKARTA INNER|JAKARTA BARAT': 'CKG,DTG,JIA,KDY,KPK,KSB,MRY,PLM,SDM,SLP,SMI,TGA',
  'JAKARTA OUTER|JAKARTA SELATAN': 'BIN,CPE,JAG,KAL,KBB,KBY,KMG,PSM,TBE,TNK',
  'JAKARTA OUTER|JAKARTA TIMUR': 'CBB,CWA,GAN,JTN,KLD,KRG,PDK,PGB,PGG,PSR,RMG',
  'JATIM BARAT|KEDIRI': 'BLR,BNU,CAT,DRN,GDN,GUR,KAA,KBN,KDI,KTS,KWR,LDY,MJT,NDL,NGU,NJK,PAE,PAN,PPR,PRB,PRI,SBI,SNT,TRE,TUL,WAT,WGI,WRJ',
  'JATIM BARAT|MADIUN': 'BCR,BJN,CRB,GGR,JEN,JGO,JTR,KDU,KRJ,KRK,LOG,MGT,MNZ,MRR,MSP,NWI,PAD,PLG,PNG,PNZ,PON,RGL,SAR,SAT,SLH,SMJ,SMO,TNZ,UTR,WKU',
  'JATIM BARAT|MALANG': 'APG,BLB,BNR,BRG,BTU,DNO,DPT,GDG,GDI,GKW,KEP,KLJ,KPO,LWG,MLG,NTG,PGK,PKS,SBM,SBP,SGS,SWJ,TMP,TUR',
  'JATIM TIMUR|JEMBER': 'ABL,AJS,ASB,BCK,BKI,BOW,BUG,BWG,GEN,GLM,JER,JGW,KBR,KBS,KET,KLT,KNO,MCR,MLD,PRJ,PSG,PUG,RBP,RGJ,SIT,SKS,SKW,SPO,TGU,WSO',
  'JATIM TIMUR|PASURUAN': 'BNL,GDW,GND,GRA,JTO,KKH,KRZ,LCE,LMJ,NJA,PBL,PII,PSN,PTN,SDO,SKP,TGS,TOS,TPH,YSN',
  'JATIM TIMUR|SIDOARJO': 'BEJ,DLA,GDA,GEM,JOM,KRN,MIP,MJS,MOJ,MRT,NGI,NRJ,PCT,PDA,PGE,POS,PWS,SDA,SDN,SPJ,TUN',
  'KALBAR|PONTIANAK': 'ANJ,BDO,BIG,BKY,JAW,KKU,KTP,KWN,MPW,NGG,NPN,PMK,PTK,PUT,RBA,SAO,SDR,SED,SEI,SGU,SMB,SNW,SPY,SRD,SRY,STA,STG,TBA,TBS',
  'KALSELTENG|BANJARMASIN': 'AMT,BBR,BJM,BLC,BRI,BTB,GMB,KDG,KIP,KPL,KYG,LUL,MRB,MTP,NEG,PGN,PGT,PLE,RTA,SER,STI,TJL,TKI,TRJ,ULI',
  'KALSELTENG|PALANGKARAYA': 'AMP,BNT,HNU,KKN,KKP,KKY,KMI,KPB,KRI,KSO,LMD,MTW,PBU,PEA,PLK,PPS,PRC,PYM,SAD,SAI,SUA,TML',
  'KALTIMTARA|SAMARINDA': 'AGN,BLN,BOT,KBG,KOB,LKT,LMP,LOB,MBD,MLA,PAA,PLL,SAN,SBR,SEM,SEP,SGK,SMR,STT,TGG,TMD,TSN',
  'KALTIMTARA|TARAKAN': 'JWT,LNN,MLN,NNK,SNY,TAJ,TBY,TLA,TPE,TRD,TRK,TSL',
  'LAMPUNG BENGKULU|BENGKULU': 'AGR,BNC,BTH,CRP,IPU,KPH,KTH,MKO,MNA,MUA,PDW,TIS',
  'LAMPUNG BENGKULU|LAMPUNG': 'BDA,BDU,BKM,GDT,KBI,KDT,KLA,KLR,KOT,KRU,LAM,LIW,LKP,MET,MGA,NTR,PJN,PRW,SKD,SPS,SRW,TGP,TJK,TKB,UNT,WJA',
  'NUSA TENGGARA|KUPANG': 'ATB,BAA,BEN,BJW,END,KEF,KLH,KPN,LBO,LRT,LWB,MMR,NKN,OSP,REO,RTE,SEB,SOE,TNA,WGP,WKB,WWR',
  'NUSA TENGGARA|MATARAM': 'ALA,BIM,DMP,DPU,EMP,GER,KMP,MBG,MLK,MTR,PRY,PYA,SAP,SBW,SEL,SGG,SIL,SWE,TET,TLW',
  'PAPUA BARAT|SORONG': 'BIA,BTI,FFA,KIN,MWR,NAB,NUM,RJA,RSK,SON,SRU,TMB,WMR,WPN',
  'PAPUA|JAYAPURA': 'ABE,AGT,BAD,JAP,JPB,KUK,MRK,SNI,SRM,TBG,TIM,TMR,WAE,WAM,WMN',
  'PRIANGAN BARAT|BOGOR': 'BJD,BOO,CAU,CBI,CGD,CJU,CLS,CNE,CPS,CRI,CSE,CSL,CSN,CSR,CTR,CWI,CYI,DEP,DMG,GPI,JGL,JSA,KHL,LBI,LWL,PAG,PAR,PCM,PMU,SKJ,SPL,STL,TJH',
  'PRIANGAN BARAT|SUKABUMI': 'BGL,CBD,CBE,CCR,CJG,CJR,CKB,CKK,CMO,JPK,KLU,NLD,PLR,SDL,SGA,SGN,SKB,SKM,TGE',
  'PRIANGAN TIMUR|CIREBON': 'AWN,BON,CBN,CKC,CKI,CKY,CLI,HAR,IMY,JBN,JTB,JTW,KAD,KNG,KRM,LOS,LSR,MJL,PAB,PRD,PTR,RGA,SDU',
  'PRIANGAN TIMUR|TASIKMALAYA': 'BJS,BNJ,CBL,CBT,CIW,CKJ,CMS,CSP,GRU,KAW,KDN,KNU,LAG,MLB,MNJ,PAX,PMP,RJP,SPA,TSM,WNR',
  'RIAU|BATAM': 'AVI,BDS,BLP,BTC,BUM,CDN,DBS,DGS,KAI,KIJ,KMS,LBJ,MOR,NGS,PNI,PYT,RAI,SGT,SKN,SLU,SYA,TBK,TER,TIN,TJT,TJU,TPI,TUB,TUS',
  'RIAU|PEKANBARU': 'AMK,ARK,BAG,BAS,BGU,BKN,BKR,DRI,DUM,KLE,MIS,PBB,PBC,PKR,PMB,PNP,PPN,PWG,RBI,RGT,SAK,SEA,SGP,SLJ,SOK,SYO,TAK,TBH,TPA,UBT',
  'SEMARANG JATENG UTARA|KUDUS': 'BAN,BLO,CEP,DMA,GBU,GDO,JPR,JWN,KEL,KMJ,KUD,LSE,NGA,PAT,PEC,PWB,RBN,RDB,TAY,TRO,WRO',
  'SEMARANG JATENG UTARA|PEKALONGAN': 'ADW,BDY,BKA,BLU,BMU,BRB,BTG,CMA,KDW,KJE,KTM,MGN,PKL,PML,RDD,SBA,SLW,TEG,TTL',
  'SEMARANG JATENG UTARA|SEMARANG': 'ABR,BDN,BMK,BOJ,BWE,GNK,JHR,KDL,MJE,MJP,MKG,SKR,SMC,SMT,SSL,SUH,UNR,WLR,WNJ',
  'SOLO JATENG TIMUR|SOLO': 'BKG,BRN,BYL,DLG,GLD,JSO,KAR,KLX,KRT,KTO,MSO,PEN,SKH,SLI,SLO,SOP,SRG,TWM,WNG',
  'SULBAGSEL|KENDARI': 'KDR,KKA,KPT,LSS,MDG,PMA,RAH,TKT,UNH,WNC',
  'SULBAGSEL|MAKASSAR': 'ANT,BAL,BLK,BTN,JNP,KIM,MAL,MAR,MAT,PKN,PNK,SIN,SLY,SUD,SUG,TKA,TMA,WTP',
  'SULBAGSEL|PALU': 'BBU',
  'SULBAGSEL|PARE-PARE': 'AJN,BAR,CGI,ENR,MAJ,MAK,MAM,MAS,MLL,MMS,PIN,PKA,PLP,PLW,PRE,RPN,RTP,SID,SIW,SKG,SRK,TTE,WON,WTG',
  'SULBAGTENG|GORONTALO': 'GTL,ISM,KWD,LBT,MRS,TLG',
  'SULBAGTENG|PALU': 'APN,BGI,BKU,BUO,BUT,DGL,KOL,KOR,LWU,MOT,PGI,PGM,PLA,PLB,PLC,PSO,TEN,TLY,TNB,TOL,TWL',
  'SUMALUT|AMBON': 'ABO,BUL,DOB,LRA,MSH,NIR,NML,PAO,PIR,SML,SPR,TUA,WHA',
  'SUMALUT|MANADO': 'AMD,AMR,BAH,BEO,BIT,BOR,GLL,HLS,JLL,KAU,KTG,LAN,LBH,LOL,MDO,MGL,MOL,MTA,PIK,SFI,SNN,SSI,TAG,TDN,THN,TMH,TNT,TOB,TUT',
  'SUMBAGSEL|PALEMBANG': 'BET,BKS,BLT,BTA,IDL,KAG,KTU,LHT,LLG,MEM,MPA,MUB,MUD,MUR,OKI,PBI,PBM,PDP,PDT,PGA,PGC,PLJ,SBU,SGB,SKY,SPP,SRO,SSG,TAB,TAM,TLK,TMO,TRA,TSS',
  'SUMBAGSEL|PANGKAL PINANG': 'BYU,JBS,KBO,MGR,MTK,PGP,SLT,TBI,TJN,TPL',
  'SUMBAR JAMBI|JAMBI': 'BKO,JMB,JMI,KOA,MAB,MBN,MND,MRO,PAP,PKB,RBB,SPN,SRJ,TTJ',
  'SUMBAR JAMBI|PADANG': 'ABG,ALH,BDT,BGS,BKP,BKT,BLS,BSK,BSO,GMN,HRU,KGG,KJI,KMN,KNL,KOU,KYT,LBA,LBB,LBS,LBY,LIM,LIN,LUG,MIN,MLH,MSB,NRS,PAM,PDC,PDJ,PDS,PNA,PNB,PNN,PPJ,PRS,PSB,PTI,PUK,PYK,SCC,SGD,SIE,SIG,SIR,SIU,SJJ,SKK,SLA,SLK,SLM,SLN,SMU,SOB,SPE,SRT,SUM,SUN,SUP,SUR,SWL,TAP,TKU,TLB,TLN,TPJ,TPN,TRS,TWI,UGD,ULK',
  'SUMBAR JAMBI|PALEMBANG': 'KTL',
  'SUMUT|MEDAN': 'BJI,BLW,CTD,DLT,GLG,KIB,KUL,LBP,MCA,MCB,MCC,MCD,MCE,MCF,MCG,MDC,PBD,PDB,PER,PGL,PRT,PTC,PUB,SKI,SPM,STB,TJM,TJP,TJR,TMU,TTG',
  'SUMUT|PEMATANG SIANTAR': 'ABA,AJM,ANP,ANR,BDB,BGA,BGO,BHJ,BLG,BST,BUS,DLM,DLS,GNT,GST,IDA,KBJ,KIS,KON,KPI,KTJ,LBK,LGB,NGB,PDN,PMS,PMY,PND,PPT,PRA,PRR,PSA,PSP,PYB,RAP,RBM,SBG,SBL,SBN,SBO,SDK,SET,SIB,SIH,SIP,SRA,TBR,TBT,TGD,TIB,TJB,TLD,TRT,TUK',
  'SURAMADU|MADURA': 'ABT,AJA,ARB,BAB,BEA,BKL,KML,KPP,MSL,OMB,PME,PRG,SMP,SPD,SPG,SPK,TBU,WRP',
  'SURAMADU|SURABAYA SELATAN': 'DMO,GBG,IJK,JGR,MYR,RKT,TPO,WRU',
  'SURAMADU|SURABAYA UTARA': 'BBA,BBE,BDG,BPG,BWN,CRM,DDS,GSK,KBL,KDE,KJR,KLN,KNN,KPS,KRP,LKI,LMG,MGO,POG,PRK,SDD,SDY,TNS',
  'YOGYA JATENG SELATAN|DI YOGYAKARTA': 'BBS,BTL,GOD,KBU,KEN,KGD,KLS,PGR,PKM,SMN,WNS,WTS',
  'YOGYA JATENG SELATAN|MAGELANG': 'GOM,KAK,KBM,KTA,KTW,MGE,MTY,MUN,PRN,PWJ,SWT,TEM,WOS',
  'YOGYA JATENG SELATAN|PURWOKERTO': 'AJB,BBT,BJR,BRD,BYM,CLC,CLO,GML,KLP,KRY,MAN,MAO,PBG,PWT,SDJ,SUK'
};

const BRANCH_WITEL_MAP = {
  'AMBON': ['SUMALUT', 'AMBON'],
  'BALIKPAPAN': ['BALIKPAPAN', 'BALIKPAPAN'],
  'BANDA ACEH': ['ACEH', 'ACEH'],
  'BANDUNG': ['BANDUNG', 'BANDUNG BARAT'],
  'BANJARMASIN': ['KALSELTENG', 'BANJARMASIN'],
  'BATAM': ['RIAU', 'BATAM'],
  'BEKASI': ['BEKASI KARAWANG', 'BEKASI'],
  'BENGKULU': ['LAMPUNG BENGKULU', 'BENGKULU'],
  'BINJAI': ['ACEH', 'ACEH'],
  'BOGOR': ['PRIANGAN BARAT', 'BOGOR'],
  'BONE': ['SULBAGSEL', 'MAKASSAR'],
  'BUKIT TINGGI': ['SUMBAR JAMBI', 'PADANG'],
  'BUKITTINGGI': ['SUMBAR JAMBI', 'PADANG'],
  'CIREBON': ['PRIANGAN TIMUR', 'CIREBON'],
  'DENPASAR': ['BALI', 'SINGARAJA'],
  'DUMAI': ['RIAU', 'PEKANBARU'],
  'FLORES': ['NUSA TENGGARA', 'KUPANG'],
  'JAMBI': ['SUMBAR JAMBI', 'JAMBI'],
  'JAYAPURA': ['PAPUA', 'JAYAPURA'],
  'JEMBER': ['JATIM TIMUR', 'JEMBER'],
  'KARAWANG': ['BEKASI KARAWANG', 'BEKASI'],
  'KENDARI': ['SULBAGSEL', 'KENDARI'],
  'KUPANG': ['NUSA TENGGARA', 'KUPANG'],
  'LAMONGAN': ['SURAMADU', 'SURABAYA UTARA'],
  'LAMPUNG': ['LAMPUNG BENGKULU', 'LAMPUNG'],
  'MADIUN': ['JATIM BARAT', 'MADIUN'],
  'MAGELANG': ['YOGYA JATENG SELATAN', 'MAGELANG'],
  'MAKASSAR': ['SULBAGSEL', 'MAKASSAR'],
  'MALANG': ['JATIM BARAT', 'MALANG'],
  'MANADO': ['SUMALUT', 'MANADO'],
  'MATARAM': ['NUSA TENGGARA', 'MATARAM'],
  'MEDAN': ['SUMUT', 'MEDAN'],
  'NORTHERN JAKARTA': ['JAKARTA INNER', 'JAKARTA BARAT'],
  'PADANG': ['SUMBAR JAMBI', 'PADANG'],
  'PADANG SIDEMPUAN': ['SUMUT', 'PEMATANG SIANTAR'],
  'PALANGKARAYA': ['KALSELTENG', 'PALANGKARAYA'],
  'PALEMBANG': ['SUMBAGSEL', 'PALEMBANG'],
  'PALU': ['SULBAGTENG', 'PALU'],
  'PANGKAL PINANG': ['SUMBAGSEL', 'PANGKAL PINANG'],
  'PANGKALAN BUN': ['KALSELTENG', 'PALANGKARAYA'],
  'PARE-PARE': ['SULBAGSEL', 'PARE-PARE'],
  'PEKALONGAN': ['SEMARANG JATENG UTARA', 'PEKALONGAN'],
  'PEKANBARU': ['RIAU', 'PEKANBARU'],
  'PEMATANG SIANTAR': ['SUMUT', 'PEMATANG SIANTAR'],
  'PONTIANAK': ['KALBAR', 'PONTIANAK'],
  'PURWOKERTO': ['YOGYA JATENG SELATAN', 'PURWOKERTO'],
  'RANTAU PRAPAT': ['SUMUT', 'PEMATANG SIANTAR'],
  'SAMARINDA': ['KALTIMTARA', 'SAMARINDA'],
  'SEMARANG': ['SEMARANG JATENG UTARA', 'SEMARANG'],
  'SERANG': ['BANTEN', 'SERANG'],
  'SIDOARJO': ['JATIM TIMUR', 'SIDOARJO'],
  'SOREANG': ['BANDUNG', 'BANDUNG BARAT'],
  'SORONG': ['PAPUA BARAT', 'SORONG'],
  'SOUTHERN JAKARTA': ['JAKARTA OUTER', 'JAKARTA TIMUR'],
  'SURABAYA': ['SURAMADU', 'MADURA'],
  'SURAKARTA': ['SOLO JATENG TIMUR', 'SOLO'],
  'TANGERANG': ['BANTEN', 'TANGERANG'],
  'TARAKAN': ['KALTIMTARA', 'TARAKAN'],
  'TASIKMALAYA': ['PRIANGAN TIMUR', 'TASIKMALAYA'],
  'TERNATE': ['SUMALUT', 'MANADO'],
  'TIMIKA': ['PAPUA', 'JAYAPURA'],
  'YOGYAKARTA': ['YOGYA JATENG SELATAN', 'DI YOGYAKARTA']
};

function taNorm_(v) {
  return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function taTitleCase_(v) {
  return String(v || '').trim().toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
}

function buildStoLookup_() {
  const map = {};
  Object.keys(STO_WITEL_GROUPS).forEach(key => {
    const parts = key.split('|');
    STO_WITEL_GROUPS[key].split(',').forEach(sto => {
      if (sto) map[sto] = parts;
    });
  });
  return map;
}

function taColumns_(sheet) {
  const cols = {};
  sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].forEach((h, i) => {
    cols[taNorm_(h)] = i + 1;
  });
  return cols;
}

function taParseDate_(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return new Date(val.getFullYear(), val.getMonth(), val.getDate());
  }
  const s = String(val || '').trim();
  if (!s) return '';
  let m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) {
    const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return new Date(y, mo - 1, d);
  }
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return new Date(y, mo - 1, d);
  }
  return '';
}

function taParseNumber_(val) {
  if (typeof val === 'number' && !isNaN(val)) return val;
  const raw = String(val || '').trim();
  if (!raw || !/^-?[\d.,]+$/.test(raw)) return '';
  const cleaned = raw.replace(/,/g, '');
  const n = Number(cleaned);
  return isNaN(n) ? '' : n;
}

function taNormalizeSp_(spTif) {
  const s = String(spTif || '').trim();
  if (!s) return '';
  const spMatch = s.match(/^(SP#\d+)\b/i);
  if (spMatch) return 'TIF - ' + spMatch[1].toUpperCase();
  const dotIdx = s.indexOf('·');
  return dotIdx >= 0 ? s.slice(dotIdx + 1).trim() : s;
}

function taNormalizeBatch_(batch) {
  const s = String(batch || '').trim();
  if (!s) return '';
  return s.replace(/\bBATCH\b/gi, 'Batch');
}

function taNormalizeSubkon_(mitra, skema) {
  const m = String(mitra || '').trim();
  if (!m) {
    return /SWAKELOLA/i.test(String(skema || '')) ? 'PT. TELKOM AKSES (SWAKELOLA)' : '';
  }
  if (/^PT\.?\s+TELKOM AKSES$/i.test(m)) return 'PT. TELKOM AKSES (SWAKELOLA)';
  return m.replace(/^(PT|CV)\s+/i, (_, p) => p.toUpperCase() + '. ');
}

function taNormalizeTematik_(tematik, isOlo) {
  const t = String(tematik || '').trim();
  if (isOlo) return 'OLO';
  if (!t) return '';
  if (/^New Infra (CP|WO)$/i.test(t)) return 'New Infra';
  if (/^FibSus$/i.test(t)) return 'Fiberisasi Khusus';
  if (/^Rescoping FH$/i.test(t)) return 'Fronthaul';
  if (/^Rescoping/i.test(t)) return 'Rescoping';
  return t;
}

function taCleanAlasanDrop_(val) {
  const s = String(val || '').trim();
  return s ? s.replace(/^\d+\.\s*/, '') : '';
}

function taMapStatus_(statusKonstruksi, groupingLayer, settlement, smile) {
  const sk = String(statusKonstruksi || '').trim();
  const gl = String(groupingLayer || '').trim();
  const st = String(settlement || '').trim();
  const sm = String(smile || '').trim();
  const skUpper = sk.toUpperCase();
  const glUpper = gl.toUpperCase();
  const bothUpper = (st + ' | ' + sm).toUpperCase();

  if (skUpper.indexOf('DROP DBP') >= 0) return '00. DROP';
  if (skUpper.indexOf('PROPOSE DROP') >= 0) return '00. PLAN DROP';
  if (skUpper.indexOf('OGP INSTALASI') >= 0) return '08. L0 - Progress Instalasi';

  if (skUpper.indexOf('PERSIAPAN') >= 0) {
    if (/(HOLD|SITE NOT READY|SITE ISSUE|CUSTOMER ISSUE)/i.test(glUpper)) return '00. HOLD';
    if (/(PENUNJUKAN MITRA|PENJADWALAN SURVEY)/i.test(glUpper)) return '03. L0 - Inhand NY Survey';
    if (/(OGP SURVEY|SURVEY REDESIGN)/i.test(glUpper)) return '03. L0 - Survey';
    if (/(BOQ|REVIEW DESIGN|REVIEW & REDESIGN)/i.test(glUpper)) return '04. L0 - DRM - NY Approve';
    if (/IZIN/i.test(glUpper)) return '05. L0 - Perizinan';
    return '03. L0 - Survey';
  }

  if (skUpper.indexOf('MATDEL') >= 0) {
    if (/(REQUEST MATERIAL|PO MATERIAL|ANTAR GUDANG)/i.test(glUpper)) return '06. L0 - Material Preparation';
    return '07. L0 - Material Delivery';
  }

  if (skUpper.indexOf('FINISH INSTALASI') >= 0) {
    if (/(TERKENDALA|ISSUE)/i.test(glUpper)) return '09. L0 - Ready Terkendala';
    return '10. L0 - Ready';
  }

  if (skUpper.indexOf('GO LIVE') >= 0) {
    if (/PLAN DROP/i.test(sm)) return '00. PLAN DROP';
    if (/(BAST|BAUT)/i.test(bothUpper)) return '14. Done BAST';
    if (/(ACTUAL UAT|PEMBERKASAN)/i.test(bothUpper)) return '10. L0 - Ready BAST';
    if (/(TIM UT|TEAM UT|UT LAPANGAN)/i.test(bothUpper)) return '10. L0 - Ready UT';
    if (/(CT|90%)/i.test(bothUpper)) return '10. L0 - Ready CT';
    return '10. L0 - Ready';
  }

  return '03. L0 - Survey';
}

/** Pure row transformer from Data_asli 2D array (row 0 = headers) to Data_diapakan matrix. */
function transformDataAsliRows_(sourceValues, now) {
  if (!sourceValues || sourceValues.length < 2) return [DATA_TA_HEADERS.slice()];
  const srcHeaders = sourceValues[0];
  const srcIdx = {};
  srcHeaders.forEach((h, i) => { srcIdx[taNorm_(h)] = i; });
  const get = (row, name) => {
    const i = srcIdx[taNorm_(name)];
    return i === undefined || i >= row.length ? '' : row[i];
  };
  const stoLookup = buildStoLookup_();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const out = [DATA_TA_HEADERS.slice()];
  let seq = 0;

  for (let r = 1; r < sourceValues.length; r++) {
    const row = sourceValues[r];
    const idLensa = String(get(row, 'ID LensaCFB') || '').trim();
    const ihld = String(get(row, 'iHLD LoP ID') || '').trim();
    const rawSiteId = String(get(row, 'Site ID') || '').trim();
    const siteId = rawSiteId || ihld;
    if (!siteId && !idLensa) continue;
    seq++;

    const program = String(get(row, 'Program') || '').trim().toUpperCase();
    const isOlo = program === 'OLO';
    const sp = taNormalizeSp_(get(row, 'SP TIF'));
    const nimOrder = String(get(row, 'PID Proactive') || '').trim();
    const unique = siteId ? (sp ? siteId + '/' + sp : siteId + (nimOrder || idLensa)) : idLensa;
    const siteName = String(get(row, 'Nama Site') || '').trim() || String(get(row, 'Nama Lokasi') || '').trim();

    const regTsel = String(get(row, 'Regional TSEL') || '').trim().toUpperCase();
    const branchTsel = String(get(row, 'Branch TSEL') || '').trim().toUpperCase();
    const sto = String(get(row, 'STO') || '').trim().toUpperCase();
    const locPair = stoLookup[sto] || BRANCH_WITEL_MAP[branchTsel] || ['', ''];
    const witel31Upper = locPair[0];
    const witel61 = locPair[1];
    const witel = witel31Upper ? taTitleCase_(witel31Upper) : taTitleCase_(branchTsel);
    const regionalTif = REGIONAL_TIF_MAP[regTsel] || regTsel;
    const gmTerritory = GM_TERRITORY_MAP[witel31Upper] || '';

    const dasarOrder = taNormalizeBatch_(get(row, 'Nama Batch'));
    const statusInfra = String(get(row, 'Status Infra Tsel') || '').trim();
    const tahunProject = taParseNumber_(get(row, 'Tahun Project')) || 2026;
    const projectOwner = String(get(row, 'Project Owner') || '').trim() ||
      (isOlo ? String(get(row, 'UT Onsite / Online') || '').trim() : '');
    const tematikRaw = String(get(row, 'Tematik') || '').trim();
    const tematik = taNormalizeTematik_(tematikRaw, isOlo);

    // OLO export shifts AU..BA left by 1 column (Nilai WO sits in RFS Percepatan Dropcore,
    // Settlement sits in Nilai Prelim, and Approval Smile sits in Status Proses Settlement).
    const rfsDropcoreVal = get(row, 'RFS Percepatan Dropcore');
    const nilaiWoRaw = isOlo && taParseNumber_(rfsDropcoreVal) !== '' ? rfsDropcoreVal : get(row, 'Nilai WO');
    const nilaiWo = taParseNumber_(nilaiWoRaw);
    const nilaiRekon = taParseNumber_(get(row, 'Nilai Rekon'));

    const statusKonstruksi = get(row, 'Status Konstruksi');
    const groupingLayer = get(row, 'Grouping / Layer');
    const settlement = isOlo
      ? (String(get(row, 'Nilai Prelim') || '').trim() || String(get(row, 'Status Proses Settlement') || '').trim())
      : get(row, 'Status Proses Settlement');
    const smile = isOlo
      ? (String(get(row, 'Status Proses Settlement') || '').trim() || String(get(row, 'Status Approval Smile') || '').trim())
      : get(row, 'Status Approval Smile');
    const statusCod = taMapStatus_(statusKonstruksi, groupingLayer, settlement, smile);

    const ketUpdate = String(get(row, 'Keterangan') || '').trim();
    const tglOnAir = String(get(row, 'Tgl On Air') || '').trim();
    const statusOa = tglOnAir ? 'On Air' : '';
    const alasanDrop = taCleanAlasanDrop_(get(row, 'Alasan Drop'));
    const subkon = taNormalizeSubkon_(get(row, 'Mitra'), get(row, 'Skema Pekerjaan'));

    const planRfs = taParseDate_(get(row, 'Plan FI (RFS)'));
    const tglInhand = taParseDate_(get(row, 'Tgl Order Diterima') || get(row, 'Tanggal Order (Batch)'));
    const tglSurvey = taParseDate_(get(row, 'Tgl Done Survey'));
    const tglDrm = taParseDate_(get(row, 'Tgl Done Approval Desain'));
    const tglPerizinan = taParseDate_(get(row, 'Tgl Done Perizinan'));
    const tglMos = taParseDate_(get(row, 'Tgl Done MOS'));
    const tglInstalasi = taParseDate_(get(row, 'TGL FI'));
    const tglBast = statusCod === '14. Done BAST' ? taParseDate_(get(row, 'Tgl BAUT')) : '';

    const holdNum = isOlo ? '' : taParseNumber_(get(row, 'Total Hari Kendala'));
    const durasiHold = typeof holdNum === 'number' && holdNum > 0 ? holdNum : '';
    const jarakWo = isOlo ? '' : taParseNumber_(get(row, 'Jarak FO Approved (m)') || get(row, 'Jarak FO WO (m)'));
    const catuanWo = isOlo
      ? (/^(OTB|ODP)-/i.test(tematikRaw) ? tematikRaw : '')
      : String(get(row, 'Catuan PO') || '').trim();

    out.push([
      seq,
      unique,
      siteId,
      siteName,
      sp,
      regionalTif,
      witel,
      'MBB',
      sto,
      dasarOrder,
      statusInfra,
      tahunProject,
      projectOwner,
      program,
      tematik,
      '', // PRIORITAS ORDER
      nilaiWo,
      nilaiRekon,
      '', // %Deviasi (diisi rumus)
      '', // APPROVAL COD & DID
      '', // Tgl APPROVAL GO
      statusCod,
      ketUpdate,
      statusOa,
      '', // Tgl Eval
      '', // Keterangan Eval
      '', // NILAI APPROVAL DESIGN
      '', // GROUPING KENDALA
      '', // GROUPING PERIZINAN
      alasanDrop,
      '', // NILAI PERIZINAN
      '', // TGL BA PERIZINAN
      '', // KETERANGAN BA PERIZINAN
      '', // STATUS BA PERIZINAN
      subkon,
      planRfs,
      tglInhand,
      tglSurvey,
      tglDrm,
      tglPerizinan,
      '', // Tanggal Finish Material Preparation
      tglMos,
      tglInstalasi,
      '', // Tanggal Finish CT
      '', // Tanggal Finish UT
      tglBast,
      '', // Tanggal DROP
      '', // Tanggal Plan DROP
      '', // Tanggal HOLD
      durasiHold,
      jarakWo,
      catuanWo,
      statusCod, // Progress Cut Off
      today, // Real Start Progress
      0, // Aging Progress
      '1-10', // Grouping Aging Progress
      nimOrder,
      gmTerritory,
      witel61
    ]);
  }
  return out;
}

/** Jalankan sekali atau lewat menu untuk membangun ulang Data_diapakan sesuai format data_HARIFF. */
function buildDataDiapakan() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  book.setSpreadsheetTimeZone('Asia/Jakarta');

  const src = book.getSheetByName(DATA_TA_SOURCE_SHEET);
  if (!src) throw new Error('Tab "' + DATA_TA_SOURCE_SHEET + '" tidak ditemukan.');

  const srcValues = src.getDataRange().getValues();
  const now = new Date();
  const matrix = transformDataAsliRows_(srcValues, now);
  const totalRows = matrix.length;
  const totalCols = DATA_TA_HEADERS.length;

  let dst = book.getSheetByName(DATA_TA_TARGET_SHEET);
  if (!dst) {
    dst = book.insertSheet(DATA_TA_TARGET_SHEET);
  } else {
    dst.clear();
  }

  if (dst.getMaxRows() < totalRows) {
    dst.insertRowsAfter(dst.getMaxRows(), totalRows - dst.getMaxRows());
  }
  if (dst.getMaxColumns() < totalCols) {
    dst.insertColumnsAfter(dst.getMaxColumns(), totalCols - dst.getMaxColumns());
  }

  dst.getRange(1, 1, totalRows, totalCols).setValues(matrix);
  dst.setFrozenRows(1);

  const headerRange = dst.getRange(1, 1, 1, totalCols);
  headerRange.setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setWrap(true)
    .setBackground('#1F4E78')
    .setFontColor('#FFFFFF');
  dst.setRowHeight(1, 34);

  const dataRows = totalRows - 1;
  if (dataRows > 0) {
    const cols = taColumns_(dst);

    // Rumus %Deviasi di kolom S (19): (NILAI REKON - NILAI DRM/WO) / NILAI DRM/WO
    const devFormulas = [];
    for (let row = 2; row <= totalRows; row++) {
      devFormulas.push(['=IF(OR(Q' + row + '="",Q' + row + '=0,R' + row + '=""),"",(R' + row + '-Q' + row + ')/Q' + row + ')']);
    }
    dst.getRange(2, cols.DEVIASI, dataRows, 1).setFormulas(devFormulas).setNumberFormat('0.00%');

    // Format angka & teks sesuai data_HARIFF
    dst.getRange(2, cols.NO, dataRows, 1).setNumberFormat('0');
    dst.getRange(2, cols.TAHUNPROJECT, dataRows, 1).setNumberFormat('0');
    dst.getRange(2, cols.NILAIDRMWO, dataRows, 1).setNumberFormat('#,##0');
    dst.getRange(2, cols.NILAIREKONREVIEW, dataRows, 1).setNumberFormat('#,##0');
    dst.getRange(2, cols.NILAIPERIZINAN, dataRows, 1).setNumberFormat('#,##0');
    dst.getRange(2, cols.DURASIHOLDDAYS, dataRows, 1).setNumberFormat('0');
    dst.getRange(2, cols.JARAKWO, dataRows, 1).setNumberFormat('#,##0');
    dst.getRange(2, cols.AGINGPROGRESS, dataRows, 1).setNumberFormat('0');
    dst.getRange(2, cols.GROUPINGAGINGPROGRESS, dataRows, 1).setNumberFormat('@');

    // Format tanggal dd/MM/yyyy pada seluruh kolom tanggal
    DATA_TA_HEADERS.filter(h => /^Tanggal |^TGL |^Tgl |^PLAN RFS$|^Real Start Progress$/.test(h)).forEach(h => {
      dst.getRange(2, cols[taNorm_(h)], dataRows, 1).setNumberFormat('dd/MM/yyyy');
    });

    // Dropdown 17 status pada STATUS VERIFIKASI COD + baseline notes [ImportMitra state]
    const validationRows = Math.max(dataRows, dst.getMaxRows() - 1);
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(DATA_TA_PROGRESS, true)
      .setAllowInvalid(false)
      .build();
    dst.getRange(2, cols.STATUSVERIFIKASICOD, validationRows, 1).setDataValidation(rule);

    const statusCol = cols.STATUSVERIFIKASICOD - 1;
    const notes = [];
    for (let i = 1; i < matrix.length; i++) {
      const st = String(matrix[i][statusCol] || '').trim();
      notes.push([st ? DATA_TA_NOTE + JSON.stringify({ progress: st }) : '']);
    }
    dst.getRange(2, cols.STATUSVERIFIKASICOD, dataRows, 1).setNotes(notes);

    // Sembunyikan GM TERRITORY (BF) dan WITEL LAMA (61) (BG) sama seperti data_HARIFF
    if (cols.GMTERRITORY) dst.hideColumns(cols.GMTERRITORY, 2);
  }

  SpreadsheetApp.flush();
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Data TA')
    .addItem('Generate Data_diapakan dari Data_asli', 'buildDataDiapakan')
    .addItem('Update Daily Aging', 'updateDailyAging')
    .addToUi();
}

function taReadState_(note) {
  const pos = note.lastIndexOf(DATA_TA_NOTE);
  if (pos < 0) return null;
  try { return JSON.parse(note.slice(pos + DATA_TA_NOTE.length)); } catch (_) { return null; }
}

function taWriteState_(cell, state) {
  const note = cell.getNote();
  const pos = note.lastIndexOf(DATA_TA_NOTE);
  cell.setNote((pos < 0 ? note : note.slice(0, pos)) + DATA_TA_NOTE + JSON.stringify(state));
}

function taDay_(value, timezone) {
  if (!(value instanceof Date) || isNaN(value.getTime())) return null;
  const p = Utilities.formatDate(value, timezone, 'yyyy-MM-dd').split('-').map(Number);
  return Date.UTC(p[0], p[1] - 1, p[2]) / 86400000;
}

function taTransition_(previous, current, state, holdDate, duration, now, timezone) {
  const next = Object.assign({}, state || {});
  const result = { state: next, stamps: [], holdDays: null, holdStarted: false, changed: false };
  if (!current || current === previous || DATA_TA_PROGRESS.indexOf(current) < 0) return result;
  result.changed = true;
  if (DATA_TA_FINISH[previous]) result.stamps.push(DATA_TA_FINISH[previous]);
  if (previous === '00. HOLD') {
    const start = next.holdStart ? new Date(next.holdStart) : holdDate;
    const startDay = taDay_(start, timezone), endDay = taDay_(now, timezone);
    if (startDay !== null) {
      result.holdDays = Math.max(0, Number(duration) || 0) + Math.max(0, endDay - startDay);
    }
    delete next.holdStart;
  }
  const enter = {
    '00. DROP': 'Tanggal DROP',
    '00. PLAN DROP': 'Tanggal Plan DROP',
    '03. L0 - Inhand NY Survey': 'Tanggal Inhand'
  };
  if (enter[current]) result.stamps.push(enter[current]);
  if (current === '00. HOLD') {
    next.holdStart = now.toISOString();
    result.holdStarted = true;
  }
  next.progress = current;
  return result;
}

/** Simple trigger pada tab Data_diapakan (identik dengan MitraProgress.gs). */
function onEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== DATA_TA_TARGET_SHEET || e.range.getLastRow() < 2) return;
  const cols = taColumns_(sheet);
  const siteCol = cols.SITEID, progressCol = cols.STATUSVERIFIKASICOD;
  if (!siteCol || !progressCol) return;
  const touches = c => e.range.getColumn() <= c && e.range.getLastColumn() >= c;
  if (!touches(siteCol) && !touches(progressCol)) return;

  const lock = LockService.getDocumentLock();
  lock.waitLock(10000);
  try {
    const now = new Date(), tz = e.source.getSpreadsheetTimeZone();
    for (let row = Math.max(2, e.range.getRow()); row <= e.range.getLastRow(); row++) {
      if (!String(sheet.getRange(row, siteCol).getValue()).trim()) continue;
      const target = name => {
        const col = cols[taNorm_(name)];
        if (!col) throw new Error('Kolom belum tersedia: ' + name + '. Jalankan buildDataDiapakan().');
        return sheet.getRange(row, col);
      };
      const stamp = name => {
        const cell = target(name);
        if (cell.isBlank() && !cell.getFormula()) cell.setValue(now).setNumberFormat('dd/MM/yyyy');
      };
      if (touches(siteCol)) stamp('Tanggal Inhand');
      if (!touches(progressCol)) continue;
      const cell = sheet.getRange(row, progressCol);
      const current = String(cell.getValue() || '').trim();
      const state = taReadState_(cell.getNote());
      if (state && state.progress === current) continue;
      const single = e.range.getNumRows() === 1 && e.range.getNumColumns() === 1;
      const previous = single && e.oldValue !== undefined ? String(e.oldValue).trim() : (state || {}).progress || '';
      const result = taTransition_(previous, current, state, target('Tanggal HOLD').getValue(),
        target('Durasi Hold (Days)').getValue(), now, tz);
      if (!result.changed) continue;
      result.stamps.forEach(stamp);
      if (result.holdStarted) target('Tanggal HOLD').setValue(now).setNumberFormat('dd/MM/yyyy');
      if (result.holdDays !== null) target('Durasi Hold (Days)').setValue(result.holdDays).setNumberFormat('0');
      target('Real Start Progress').setValue(now).setNumberFormat('dd/MM/yyyy');
      target('Progress Cut Off').setValue(current);
      target('Aging Progress').setValue(0);
      target('Grouping Aging Progress').setNumberFormat('@').setValue('1-10');
      taWriteState_(cell, result.state);
    }
  } finally {
    lock.releaseLock();
  }
}

function updateDailyAging() {
  const book = SpreadsheetApp.getActiveSpreadsheet(), tz = book.getSpreadsheetTimeZone();
  const sheet = book.getSheetByName(DATA_TA_TARGET_SHEET);
  if (!sheet) return;
  const cols = taColumns_(sheet), count = sheet.getLastRow() - 1;
  if (count < 1 || !cols.REALSTARTPROGRESS || !cols.AGINGPROGRESS || !cols.GROUPINGAGINGPROGRESS) return;
  const today = taDay_(new Date(), tz);
  const values = sheet.getRange(2, cols.REALSTARTPROGRESS, count, 1).getValues();
  const aging = [], groups = [];
  values.forEach(row => {
    let value = row[0];
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      value = new Date(value + 'T00:00:00+07:00');
    }
    const start = taDay_(value, tz);
    const days = start === null ? '' : Math.max(0, today - start);
    aging.push([days]);
    groups.push([days === '' ? '' : days <= 10 ? '1-10' : days <= 20 ? '11-20' : days <= 30 ? '21-30' : '>30']);
  });
  sheet.getRange(2, cols.AGINGPROGRESS, count, 1).setValues(aging);
  sheet.getRange(2, cols.GROUPINGAGINGPROGRESS, count, 1).setNumberFormat('@').setValues(groups);
}
