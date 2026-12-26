// Calendar values stay date-only. Never apply the editor's UTC offset.
const months='January February March April May June July August September October November December'.split(' ');
export function dateLabel(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return '';
  const date=new Date(value+'T00:00:00Z');
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)return '';
  return months[date.getUTCMonth()]+' '+date.getUTCDate()+', '+value.slice(0,4);
}
export function dateInput(label){
  const match=/^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(label);
  if(!match)return '';
  const [,month,day,year]=match;
  const value=[year,String(months.indexOf(month)+1).padStart(2,'0'),day.padStart(2,'0')].join('-');
  return dateLabel(value)===label?value:'';
}
