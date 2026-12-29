// Edite aqui os dados da festa. O nome e a doll principal ficam em host.json
// (abra http://localhost:4321/?eu para montar a sua).
export const PARTY = {
  title: nome => `Aniversário da ${nome}`,
  when: 'Sábado, 23/01, às 11h',
  what: 'Brunch no',
  where: 'Futuro Refeitório',
  address: 'R. Cônego Eugênio Leite, 808, Pinheiros',
  maps: 'https://www.google.com/maps/search/?api=1&query=Futuro+Refeit%C3%B3rio%2C+R.+C%C3%B4nego+Eug%C3%AAnio+Leite+808%2C+S%C3%A3o+Paulo',
};

// Endereço do App da Web da planilha (termina em /exec).
// Vazio: as respostas ficam só neste computador, em data/guests.json.
export const SHEET_URL = 'https://script.google.com/macros/s/AKfycbz6cMP9UHhQxTDxxIkzVXX126xunkM0yPPcRdJy32INwxgwfQ1uaJNB2JuMp5fDFlCo/exec';
