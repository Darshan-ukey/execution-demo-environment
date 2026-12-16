"use strict";
// A local calendar date is distinct from a UTC date or elapsed TAT duration.
function localDate(instant,zone){
 if(typeof instant!=="string"||!Number.isFinite(Date.parse(instant))||typeof zone!=="string"||!zone)throw Error("FO_PROCESSING_CLOCK_INVALID");
 try{
  const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(instant)).map(x=>[x.type,x.value]));
  return p.year+"-"+p.month+"-"+p.day;
 }catch{throw Error("FO_PROCESSING_TIMEZONE_INVALID");}
}
module.exports={localDate};
