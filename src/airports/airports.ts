// The airports the claim form knows, and the search its MCP tool runs. A demo's list: larger European airports and a
// few others, with the local spellings a traveller's message may use.

export interface Airport {
  code: string;
  name: string;
  city: string;
  country: string;
}

type Row = [code: string, name: string, city: string, country: string, alsoCalled?: string];

const ROWS: Row[] = [
  ['AMS', 'Schiphol', 'Amsterdam', 'Netherlands'],
  ['ARN', 'Arlanda', 'Stockholm', 'Sweden'],
  ['ATH', 'Eleftherios Venizelos', 'Athens', 'Greece', 'Athen Atina Athina'],
  ['BCN', 'El Prat', 'Barcelona', 'Spain'],
  ['BEG', 'Nikola Tesla', 'Belgrade', 'Serbia', 'Beograd Belgrad'],
  ['BER', 'Brandenburg', 'Berlin', 'Germany'],
  ['BGO', 'Flesland', 'Bergen', 'Norway'],
  ['BGY', 'Orio al Serio', 'Bergamo', 'Italy', 'Milan Milano'],
  ['BLL', 'Billund', 'Billund', 'Denmark'],
  ['BNX', 'Banja Luka International', 'Banja Luka', 'Bosnia and Herzegovina'],
  ['BRU', 'Zaventem', 'Brussels', 'Belgium', 'Brussel Bruxelles'],
  ['BUD', 'Ferenc Liszt', 'Budapest', 'Hungary', 'Budimpešta'],
  ['CDG', 'Charles de Gaulle', 'Paris', 'France', 'Roissy'],
  ['CGN', 'Cologne Bonn', 'Cologne', 'Germany', 'Köln'],
  ['CPH', 'Kastrup', 'Copenhagen', 'Denmark', 'København Kopenhagen Copenhague'],
  ['CTA', 'Fontanarossa', 'Catania', 'Italy'],
  ['DBV', 'Ruđer Bošković', 'Dubrovnik', 'Croatia'],
  ['DOH', 'Hamad International', 'Doha', 'Qatar'],
  ['DUB', 'Dublin', 'Dublin', 'Ireland'],
  ['DUS', 'Düsseldorf', 'Düsseldorf', 'Germany', 'Duesseldorf'],
  ['DXB', 'Dubai International', 'Dubai', 'United Arab Emirates'],
  ['EDI', 'Edinburgh', 'Edinburgh', 'United Kingdom'],
  ['FCO', 'Fiumicino', 'Rome', 'Italy', 'Roma Rim'],
  ['FRA', 'Frankfurt', 'Frankfurt', 'Germany'],
  ['GOT', 'Landvetter', 'Gothenburg', 'Sweden', 'Göteborg'],
  ['GVA', 'Geneva', 'Geneva', 'Switzerland', 'Genève Genf Ženeva'],
  ['HAM', 'Hamburg', 'Hamburg', 'Germany'],
  ['HEL', 'Vantaa', 'Helsinki', 'Finland'],
  ['IST', 'Istanbul', 'Istanbul', 'Türkiye', 'Istanbul Turkey'],
  ['JFK', 'John F. Kennedy', 'New York', 'United States'],
  ['KRK', 'John Paul II', 'Kraków', 'Poland', 'Cracow Krakau'],
  ['LGW', 'Gatwick', 'London', 'United Kingdom'],
  ['LHR', 'Heathrow', 'London', 'United Kingdom'],
  ['LIS', 'Humberto Delgado', 'Lisbon', 'Portugal', 'Lisboa Lisabon'],
  ['LJU', 'Jože Pučnik', 'Ljubljana', 'Slovenia'],
  ['LUX', 'Findel', 'Luxembourg', 'Luxembourg'],
  ['MAD', 'Barajas', 'Madrid', 'Spain'],
  ['MAN', 'Manchester', 'Manchester', 'United Kingdom'],
  ['MUC', 'Franz Josef Strauss', 'Munich', 'Germany', 'München Minhen'],
  ['MXP', 'Malpensa', 'Milan', 'Italy', 'Milano'],
  ['NCE', "Côte d'Azur", 'Nice', 'France'],
  ['OMO', 'Mostar International', 'Mostar', 'Bosnia and Herzegovina'],
  ['OPO', 'Francisco Sá Carneiro', 'Porto', 'Portugal'],
  ['ORY', 'Orly', 'Paris', 'France'],
  ['OSL', 'Gardermoen', 'Oslo', 'Norway'],
  ['OTP', 'Henri Coandă', 'Bucharest', 'Romania', 'București Bukurešt'],
  ['PMI', 'Son Sant Joan', 'Palma', 'Spain', 'Mallorca'],
  ['PRG', 'Václav Havel', 'Prague', 'Czechia', 'Praha Prag'],
  ['RIX', 'Riga', 'Riga', 'Latvia'],
  ['SAW', 'Sabiha Gökçen', 'Istanbul', 'Türkiye', 'Istanbul Turkey'],
  ['SJJ', 'Sarajevo International', 'Sarajevo', 'Bosnia and Herzegovina'],
  ['SKP', 'Skopje', 'Skopje', 'North Macedonia'],
  ['SOF', 'Vasil Levski', 'Sofia', 'Bulgaria', 'Sofija'],
  ['SPU', 'Saint Jerome', 'Split', 'Croatia'],
  ['STN', 'Stansted', 'London', 'United Kingdom'],
  ['TGD', 'Podgorica', 'Podgorica', 'Montenegro'],
  ['TLL', 'Lennart Meri', 'Tallinn', 'Estonia'],
  ['TZL', 'Tuzla International', 'Tuzla', 'Bosnia and Herzegovina'],
  ['VIE', 'Schwechat', 'Vienna', 'Austria', 'Wien Beč'],
  ['VNO', 'Vilnius', 'Vilnius', 'Lithuania'],
  ['WAW', 'Chopin', 'Warsaw', 'Poland', 'Warszawa Varšava'],
  ['ZAG', 'Franjo Tuđman', 'Zagreb', 'Croatia'],
  ['ZRH', 'Kloten', 'Zurich', 'Switzerland', 'Zürich Cirih'],
];

export const AIRPORTS: Airport[] = ROWS.map(([code, name, city, country]) => ({ code, name, city, country }));

const fold = (text: string): string => (
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[øØ]/g, 'o').replace(/đ/gi, 'd').toLowerCase().trim()
);

const SEARCHED = ROWS.map((row) => fold([row[0], row[1], row[2], row[4] ?? ''].join(' ')));

const MOST_RESULTS = 5;

export function findAirports(query: string): Airport[] {
  const words = fold(query).split(/[^\p{L}\p{N}]+/u).filter((word) => word && word !== 'airport');
  if (words.length === 0) {
    return [];
  }
  const exact = AIRPORTS.filter((airport) => words.length === 1 && fold(airport.code) === words[0]);
  if (exact.length > 0) {
    return exact;
  }
  return AIRPORTS.filter((_airport, index) => words.every((word) => SEARCHED[index].includes(word)))
    .slice(0, MOST_RESULTS);
}
