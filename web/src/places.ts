// Where a country is, and which one a time zone belongs to. From the IANA time zone database, which is in the public domain.
// Only good enough to turn a globe the right way: the middle of a big country, or the main city of a small one.
const TABLE = `
AD 42 2 Europe/Andorra
AE 25 55 Asia/Dubai
AF 35 69 Asia/Kabul
AG 17 -62 America/Antigua
AI 18 -63 America/Anguilla
AL 41 20 Europe/Tirane
AM 40 44 Asia/Yerevan
AO -9 13 Africa/Luanda
AR -34 -64 America/Argentina/Buenos_Aires America/Argentina/Cordoba America/Argentina/Salta America/Argentina/Jujuy America/Argentina/Tucuman America/Argentina/Catamarca America/Argentina/La_Rioja America/Argentina/San_Juan America/Argentina/Mendoza America/Argentina/San_Luis America/Argentina/Rio_Gallegos America/Argentina/Ushuaia America/Buenos_Aires America/Catamarca America/Cordoba America/Jujuy America/Mendoza America/Argentina/ComodRivadavia America/Rosario
AS -14 -171 Pacific/Pago_Pago US/Samoa Pacific/Samoa
AT 48 16 Europe/Vienna
AU -25 134 Australia/Lord_Howe Antarctica/Macquarie Australia/Hobart Australia/Melbourne Australia/Sydney Australia/Broken_Hill Australia/Brisbane Australia/Lindeman Australia/Adelaide Australia/Darwin Australia/Perth Australia/Eucla Australia/ACT Australia/LHI Australia/NSW Australia/North Australia/Queensland Australia/South Australia/Tasmania Australia/Victoria Australia/West Australia/Yancowinna Australia/Canberra Australia/Currie
AW 12 -70 America/Aruba
AX 60 20 Europe/Mariehamn
AZ 40 50 Asia/Baku
BA 44 18 Europe/Sarajevo
BB 13 -60 America/Barbados
BD 24 90 Asia/Dhaka Asia/Dacca
BE 51 4 Europe/Brussels
BF 12 -2 Africa/Ouagadougou
BG 43 23 Europe/Sofia
BH 26 51 Asia/Bahrain
BI -3 29 Africa/Bujumbura
BJ 6 3 Africa/Porto-Novo
BL 18 -63 America/St_Barthelemy
BM 32 -65 Atlantic/Bermuda
BN 5 115 Asia/Brunei
BO -16 -68 America/La_Paz
BQ 12 -68 America/Kralendijk
BR -10 -53 America/Noronha America/Belem America/Fortaleza America/Recife America/Araguaina America/Maceio America/Bahia America/Sao_Paulo America/Campo_Grande America/Cuiaba America/Santarem America/Porto_Velho America/Boa_Vista America/Manaus America/Eirunepe America/Rio_Branco Brazil/Acre Brazil/DeNoronha Brazil/East Brazil/West America/Porto_Acre
BS 25 -77 America/Nassau
BT 27 90 Asia/Thimphu Asia/Thimbu
BW -25 26 Africa/Gaborone
BY 54 28 Europe/Minsk
BZ 18 -88 America/Belize
CA 56 -106 America/St_Johns America/Halifax America/Glace_Bay America/Moncton America/Goose_Bay America/Blanc-Sablon America/Toronto America/Iqaluit America/Atikokan America/Winnipeg America/Resolute America/Rankin_Inlet America/Regina America/Swift_Current America/Edmonton America/Cambridge_Bay America/Inuvik America/Vancouver America/Creston America/Dawson_Creek America/Fort_Nelson America/Whitehorse America/Dawson Canada/Atlantic Canada/Central Canada/Eastern Canada/Mountain Canada/Newfoundland Canada/Pacific Canada/Saskatchewan Canada/Yukon America/Montreal America/Nipigon America/Pangnirtung America/Rainy_River America/Thunder_Bay America/Yellowknife America/Coral_Harbour
CC -12 97 Indian/Cocos
CD -3 23 Africa/Kinshasa Africa/Lubumbashi
CF 4 19 Africa/Bangui
CG -4 15 Africa/Brazzaville
CH 47 9 Europe/Zurich
CI 5 -4 Africa/Abidjan
CK -21 -160 Pacific/Rarotonga
CL -33 -71 America/Santiago America/Coyhaique America/Punta_Arenas Pacific/Easter Chile/Continental Chile/EasterIsland
CM 4 10 Africa/Douala
CN 35 103 Asia/Shanghai Asia/Urumqi Asia/Chongqing Asia/Harbin Asia/Kashgar Asia/Chungking
CO 5 -74 America/Bogota
CR 10 -84 America/Costa_Rica
CU 23 -82 America/Havana
CV 15 -24 Atlantic/Cape_Verde
CW 12 -69 America/Curacao
CX -10 106 Indian/Christmas
CY 35 33 Asia/Nicosia Asia/Famagusta Europe/Nicosia
CZ 50 14 Europe/Prague
DE 51 10 Europe/Berlin Europe/Busingen
DJ 12 43 Africa/Djibouti
DK 56 13 Europe/Copenhagen
DM 15 -61 America/Dominica
DO 18 -70 America/Santo_Domingo
DZ 28 2 Africa/Algiers
EC -1 -78 America/Guayaquil Pacific/Galapagos
EE 59 25 Europe/Tallinn
EG 30 31 Africa/Cairo
EH 27 -13 Africa/El_Aaiun
ER 15 39 Africa/Asmara Africa/Asmera
ES 40 -4 Europe/Madrid Africa/Ceuta Atlantic/Canary
ET 9 39 Africa/Addis_Ababa
FI 64 26 Europe/Helsinki
FJ -18 178 Pacific/Fiji
FK -52 -58 Atlantic/Stanley
FM 7 152 Pacific/Chuuk Pacific/Pohnpei Pacific/Kosrae Pacific/Truk Pacific/Yap Pacific/Ponape
FO 62 -7 Atlantic/Faroe Atlantic/Faeroe
FR 47 2 Europe/Paris
GA 0 9 Africa/Libreville
GB 54 -2 Europe/London Europe/Belfast
GD 12 -62 America/Grenada
GE 42 45 Asia/Tbilisi
GF 5 -52 America/Cayenne
GG 49 -3 Europe/Guernsey
GH 6 0 Africa/Accra
GI 36 -5 Europe/Gibraltar
GL 70 -42 America/Nuuk America/Danmarkshavn America/Scoresbysund America/Thule America/Godthab
GM 13 -17 Africa/Banjul
GN 10 -14 Africa/Conakry
GP 16 -62 America/Guadeloupe
GQ 4 9 Africa/Malabo
GR 38 24 Europe/Athens
GS -54 -37 Atlantic/South_Georgia
GT 15 -91 America/Guatemala
GU 13 145 Pacific/Guam
GW 12 -16 Africa/Bissau
GY 7 -58 America/Guyana
HK 22 114 Asia/Hong_Kong
HN 14 -87 America/Tegucigalpa
HR 46 16 Europe/Zagreb
HT 19 -72 America/Port-au-Prince
HU 48 19 Europe/Budapest
ID -2 114 Asia/Jakarta Asia/Pontianak Asia/Makassar Asia/Jayapura Asia/Ujung_Pandang
IE 53 -6 Europe/Dublin
IL 32 35 Asia/Jerusalem Asia/Tel_Aviv
IM 54 -4 Europe/Isle_of_Man
IN 22 79 Asia/Kolkata Asia/Calcutta
IO -7 72 Indian/Chagos
IQ 33 44 Asia/Baghdad
IR 32 54 Asia/Tehran
IS 64 -22 Atlantic/Reykjavik
IT 42 12 Europe/Rome
JE 49 -2 Europe/Jersey
JM 18 -77 America/Jamaica
JO 32 36 Asia/Amman
JP 36 138 Asia/Tokyo
KE -1 37 Africa/Nairobi
KG 43 75 Asia/Bishkek
KH 12 105 Asia/Phnom_Penh
KI 1 173 Pacific/Tarawa Pacific/Kanton Pacific/Kiritimati Pacific/Enderbury
KM -12 43 Indian/Comoro
KN 17 -63 America/St_Kitts
KP 39 126 Asia/Pyongyang
KR 38 127 Asia/Seoul
KW 29 48 Asia/Kuwait
KY 19 -81 America/Cayman
KZ 48 67 Asia/Almaty Asia/Qyzylorda Asia/Qostanay Asia/Aqtobe Asia/Aqtau Asia/Atyrau Asia/Oral
LA 18 103 Asia/Vientiane
LB 34 36 Asia/Beirut
LC 14 -61 America/St_Lucia
LI 47 10 Europe/Vaduz
LK 7 80 Asia/Colombo
LR 6 -11 Africa/Monrovia
LS -29 28 Africa/Maseru
LT 55 25 Europe/Vilnius
LU 50 6 Europe/Luxembourg
LV 57 24 Europe/Riga
LY 27 17 Africa/Tripoli
MA 34 -8 Africa/Casablanca
MC 44 7 Europe/Monaco
MD 47 29 Europe/Chisinau Europe/Tiraspol
ME 42 19 Europe/Podgorica
MF 18 -63 America/Marigot
MG -19 48 Indian/Antananarivo
MH 7 171 Pacific/Majuro Pacific/Kwajalein
MK 42 21 Europe/Skopje
ML 13 -8 Africa/Bamako Africa/Timbuktu
MM 17 96 Asia/Yangon Asia/Rangoon
MN 46 103 Asia/Ulaanbaatar Asia/Hovd Asia/Choibalsan Asia/Ulan_Bator
MO 22 114 Asia/Macau Asia/Macao
MP 15 146 Pacific/Saipan
MQ 15 -61 America/Martinique
MR 18 -16 Africa/Nouakchott
MS 17 -62 America/Montserrat
MT 36 15 Europe/Malta
MU -20 58 Indian/Mauritius
MV 4 74 Indian/Maldives
MW -16 35 Africa/Blantyre
MX 23 -102 America/Mexico_City America/Cancun America/Merida America/Monterrey America/Matamoros America/Chihuahua America/Ciudad_Juarez America/Ojinaga America/Mazatlan America/Bahia_Banderas America/Hermosillo America/Tijuana Mexico/BajaNorte Mexico/BajaSur Mexico/General America/Ensenada America/Santa_Isabel
MY 4 109 Asia/Kuala_Lumpur Asia/Kuching
MZ -26 33 Africa/Maputo
NA -23 17 Africa/Windhoek
NC -22 166 Pacific/Noumea
NE 14 2 Africa/Niamey
NF -29 168 Pacific/Norfolk
NG 6 3 Africa/Lagos
NI 12 -86 America/Managua
NL 52 5 Europe/Amsterdam
NO 62 10 Europe/Oslo Atlantic/Jan_Mayen
NP 28 85 Asia/Kathmandu Asia/Katmandu
NR -1 167 Pacific/Nauru
NU -19 -170 Pacific/Niue
NZ -41 174 Pacific/Auckland Pacific/Chatham
OM 24 59 Asia/Muscat
PA 9 -80 America/Panama
PE -10 -75 America/Lima
PF -18 -150 Pacific/Tahiti Pacific/Marquesas Pacific/Gambier
PG -6 145 Pacific/Port_Moresby Pacific/Bougainville
PH 15 121 Asia/Manila
PK 30 69 Asia/Karachi
PL 52 21 Europe/Warsaw
PM 47 -56 America/Miquelon
PN -25 -130 Pacific/Pitcairn
PR 18 -66 America/Puerto_Rico
PS 32 35 Asia/Gaza Asia/Hebron
PT 39 -8 Europe/Lisbon Atlantic/Madeira Atlantic/Azores
PW 7 134 Pacific/Palau
PY -25 -58 America/Asuncion
QA 25 52 Asia/Qatar
RE -21 55 Indian/Reunion
RO 44 26 Europe/Bucharest
RS 45 20 Europe/Belgrade
RU 60 90 Europe/Kaliningrad Europe/Moscow Europe/Kirov Europe/Volgograd Europe/Astrakhan Europe/Saratov Europe/Ulyanovsk Europe/Samara Asia/Yekaterinburg Asia/Omsk Asia/Novosibirsk Asia/Barnaul Asia/Tomsk Asia/Novokuznetsk Asia/Krasnoyarsk Asia/Irkutsk Asia/Chita Asia/Yakutsk Asia/Khandyga Asia/Vladivostok Asia/Ust-Nera Asia/Magadan Asia/Sakhalin Asia/Srednekolymsk Asia/Kamchatka Asia/Anadyr
UA 49 31 Europe/Simferopol Europe/Kyiv Europe/Uzhgorod Europe/Zaporozhye Europe/Kiev
RW -2 30 Africa/Kigali
SA 24 45 Asia/Riyadh
SB -10 160 Pacific/Guadalcanal
SC -5 55 Indian/Mahe
SD 16 33 Africa/Khartoum
SE 62 15 Europe/Stockholm
SG 1 104 Asia/Singapore
SH -16 -6 Atlantic/St_Helena
SI 46 15 Europe/Ljubljana
SJ 78 16 Arctic/Longyearbyen
SK 48 17 Europe/Bratislava
SL 8 -13 Africa/Freetown
SM 44 12 Europe/San_Marino
SN 15 -17 Africa/Dakar
SO 2 45 Africa/Mogadishu
SR 6 -55 America/Paramaribo
SS 5 32 Africa/Juba
ST 0 7 Africa/Sao_Tome
SV 14 -89 America/El_Salvador
SX 18 -63 America/Lower_Princes
SY 34 36 Asia/Damascus
SZ -26 31 Africa/Mbabane
TC 21 -71 America/Grand_Turk
TD 12 15 Africa/Ndjamena
TF -49 70 Indian/Kerguelen
TG 6 1 Africa/Lome
TH 15 101 Asia/Bangkok
TJ 39 69 Asia/Dushanbe
TK -9 -171 Pacific/Fakaofo
TL -9 126 Asia/Dili
TM 38 58 Asia/Ashgabat Asia/Ashkhabad
TN 37 10 Africa/Tunis
TO -21 -175 Pacific/Tongatapu
TR 39 35 Europe/Istanbul Asia/Istanbul
TT 11 -62 America/Port_of_Spain
TV -9 179 Pacific/Funafuti
TW 25 122 Asia/Taipei
TZ -7 39 Africa/Dar_es_Salaam
UG 0 32 Africa/Kampala
UM 28 -177 Pacific/Midway Pacific/Wake
US 39 -98 America/New_York America/Detroit America/Kentucky/Louisville America/Kentucky/Monticello America/Indiana/Indianapolis America/Indiana/Vincennes America/Indiana/Winamac America/Indiana/Marengo America/Indiana/Petersburg America/Indiana/Vevay America/Chicago America/Indiana/Tell_City America/Indiana/Knox America/Menominee America/North_Dakota/Center America/North_Dakota/New_Salem America/North_Dakota/Beulah America/Denver America/Boise America/Phoenix America/Los_Angeles America/Anchorage America/Juneau America/Sitka America/Metlakatla America/Yakutat America/Nome America/Adak Pacific/Honolulu US/Alaska US/Aleutian US/Arizona US/Central US/East-Indiana US/Eastern US/Hawaii US/Indiana-Starke US/Michigan US/Mountain US/Pacific America/Indianapolis America/Knox_IN America/Louisville America/Atka America/Fort_Wayne America/Shiprock Pacific/Johnston
UY -35 -56 America/Montevideo
UZ 41 64 Asia/Samarkand Asia/Tashkent
VA 42 12 Europe/Vatican
VC 13 -61 America/St_Vincent
VE 10 -67 America/Caracas
VG 18 -65 America/Tortola
VI 18 -65 America/St_Thomas America/Virgin
VN 16 107 Asia/Ho_Chi_Minh Asia/Saigon
VU -18 168 Pacific/Efate
WF -13 -176 Pacific/Wallis
WS -14 -172 Pacific/Apia
YE 13 45 Asia/Aden
YT -13 45 Indian/Mayotte
ZA -29 25 Africa/Johannesburg
ZM -15 28 Africa/Lusaka
ZW -18 31 Africa/Harare`;

export type Place = { code: string; name: string; lat: number; lon: number };

const names = (() => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    return null;
  }
})();

function read(line: string | undefined): Place | null {
  if (!line) return null;
  const [code, lat, lon] = line.split(" "), name = names?.of(code);
  return name && name !== code ? { code, name, lat: +lat, lon: +lon } : null;
}
const lines = TABLE.trim().split("\n");

/** By its two letters, such as IN. Null for anything unknown. */
export const placeOf = (code: string | null) => (code ? read(lines.find((l) => l.startsWith(`${code} `))) : null);

/** The country this browser's clock is set to. It never leaves the browser. Null if it can't tell. */
export function home() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone ? read(lines.find((l) => l.split(" ").indexOf(zone, 3) > 0)) : null;
}

const THE = /^(United|Netherlands|Philippines|Bahamas|Maldives|Gambia|Czech Republic|Dominican Republic|Central African|Isle|Cayman|Cook|Faroe|Falkland|Marshall|Solomon|Turks|British|U\.S\.|Northern Mariana|Åland|Seychelles|Comoros)/;
/** For the middle of a sentence: "the Netherlands", but "India". */
export const called = (p: Place) => (THE.test(p.name) ? `the ${p.name}` : p.name);
