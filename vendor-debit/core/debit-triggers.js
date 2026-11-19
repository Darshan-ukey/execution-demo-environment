"use strict";
/** Only deterministic, synthetic calculations. Money is integer minor units. */
const TYPES=Object.freeze(["SHORTAGE","PRICE_VARIANCE","RETURN","IMEI_DISPUTE"]);
function safeMinor(x,name){if(!Number.isSafeInteger(x)||x<0)throw Error("INVALID_"+name);}
function safeQty(x,name){if(!Number.isSafeInteger(x)||x<0||x>10000000)throw Error("INVALID_"+name);}
function multiply(a,b){const n=a*b;if(!Number.isSafeInteger(n))throw Error("AMOUNT_OVERFLOW");return n;}
function evaluateTrigger(c){
 if(!c||!TYPES.includes(c.type))throw Error("UNSUPPORTED_DEBIT_TYPE");
 safeQty(c.ordered,"ORDERED");safeQty(c.received,"RECEIVED");safeMinor(c.unitPriceMinor,"UNIT_PRICE");
 let amountMinor=0,reason=null,quantity=0,unitDeltaMinor=0;
 if(c.type==="SHORTAGE"||c.type==="IMEI_DISPUTE"){
  const invoiced=c.invoicedQuantity??c.ordered;safeQty(invoiced,"INVOICED_QUANTITY");
  quantity=Math.max(0,invoiced-c.received);
  if(c.type==="IMEI_DISPUTE"&&quantity===0&&c.returnQuantity!==undefined){safeQty(c.returnQuantity,"RETURN_QUANTITY");quantity=c.returnQuantity;}
  if(c.received>invoiced)return {status:"HOLD",reason:"RECEIPT_EXCEEDS_INVOICE",type:c.type,amountMinor:0};
  amountMinor=multiply(quantity,c.unitPriceMinor);reason=c.type==="SHORTAGE"?"INVOICED_NOT_RECEIVED":"DEVICE_OR_RETURN_EXCEPTION";
 }else if(c.type==="PRICE_VARIANCE"){
  const invoiced=c.invoicedQuantity??c.ordered;safeQty(invoiced,"INVOICED_QUANTITY");
  safeMinor(c.invoiceUnitPriceMinor,"INVOICE_UNIT_PRICE");
  const agreed=c.agreedUnitPriceMinor??c.unitPriceMinor;safeMinor(agreed,"AGREED_UNIT_PRICE");
  quantity=invoiced;unitDeltaMinor=Math.max(0,c.invoiceUnitPriceMinor-agreed);amountMinor=multiply(quantity,unitDeltaMinor);reason="INVOICE_PRICE_ABOVE_AGREEMENT";
 }else if(c.type==="RETURN"){
  safeQty(c.returnQuantity,"RETURN_QUANTITY");quantity=c.returnQuantity;
  if(quantity>c.ordered)return {status:"HOLD",reason:"RETURN_EXCEEDS_PURCHASE",type:c.type,amountMinor:0};
  amountMinor=multiply(quantity,c.unitPriceMinor);reason="SYNTHETIC_RETURN_CREDIT";
 }
 if(amountMinor<=0)return {status:"HOLD",reason:"NO_POSITIVE_DEBIT",type:c.type,amountMinor:0};
 return {status:"IDENTIFIED",type:c.type,reason,quantity,unitDeltaMinor,amountMinor,currency:c.currency||"USD",calculation:"DETERMINISTIC_SYNTHETIC",policyNotVerified:true};
}
module.exports={TYPES,evaluateTrigger};
