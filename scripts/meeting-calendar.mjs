// Datas publicadas no JW.org, consultadas em 29/12/2026.
// https://www.jw.org/pt/testemunhas-de-jeova/celebracao/
// Regra: Instruções para a reunião Vida e Ministério, par. 23 (dia útil).
// A Sentinela de janeiro de 2024, pp. 20-25 (Celebração no domingo).
export const MEMORIAL_DATES=Object.freeze(['2027-03-22','2028-04-09','2029-03-29']);
export const MEMORIAL_SOURCE='https://www.jw.org/pt/testemunhas-de-jeova/celebracao/';
const image='https://cms-imgp.jw-cdn.org/img/p/500900026/univ/art/500900026_univ_cnt_1_xl.jpg';
export function meetingExceptions() {
  return MEMORIAL_DATES.flatMap(eventDate=>{
    const date=new Date(eventDate+'T00:00:00Z');
    const day=date.getUTCDay();
    // Não inferir suspensão quando não há orientação confirmada para o caso.
    if(day===6)return [];
    const kind=day===0?'watchtower':'midweek';
    date.setUTCDate(date.getUTCDate()-(day+6)%7);
    return [{status:'special-event',eventType:'memorial',kind,
      weekOf:date.toISOString().slice(0,10),eventDate,
      title:'Celebração da morte de Jesus',url:MEMORIAL_SOURCE,heroImageUrl:image,
      message:kind==='midweek'
        ?'Nesta semana, a Celebração substitui a reunião Vida e Ministério.'
        :'Nesta semana, a Celebração substitui a reunião de fim de semana, incluindo o estudo de A Sentinela.',
      readingUrl:eventDate==='2027-03-22'
        ?'https://www.jw.org/pt/biblioteca/jw-apostila-do-mes/marco-abril-2027-mwb/Programa%C3%A7%C3%A3o-de-leitura-da-B%C3%ADblia-para-a-Celebra%C3%A7%C3%A3o-de-2027/'
        :null}];
  });
}
export function specialMeetingFor(weekOf,kind) {
  return meetingExceptions().find(item=>item.weekOf===weekOf&&item.kind===kind)||null;
}
export function matchesSpecialMeeting(item,expected) {
  return Boolean(expected&&item?.status==='special-event'&&item.eventType===expected.eventType&&
    item.kind===expected.kind&&item.weekOf===expected.weekOf&&item.eventDate===expected.eventDate&&
    item.title===expected.title&&item.url===expected.url);
}
