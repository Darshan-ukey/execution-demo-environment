"use strict";
const ExcelJS=require("exceljs");
module.exports=async function(req,res){
 if(req.method!=="GET")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
 const book=new ExcelJS.Workbook(),a=book.addWorksheet("Case"),b=book.addWorksheet("Documents");
 const values=[["caseId","DEMO-EXCEL-01"],["country","SG"],["vendor","Vendor Alpha"],["claimType","SHORTAGE"],["agreement","A-1"],["date","2026-11-20"],["currency","USD"],["baselineMinutes",40]];
 values.forEach(x=>a.addRow(x));a.getColumn(1).width=23;a.getColumn(2).width=30;
 b.addRow(["type","ref","quantity","unitPriceMinor","deviceIMEI","vendorIMEI","returnIMEI"]);
 b.addRow(["PO","DEMO-EXCEL-01/PO",100,12000]);
 b.addRow(["INVOICE","DEMO-EXCEL-01/INVOICE",100,12000]);
 b.addRow(["RECEIPT","DEMO-EXCEL-01/RECEIPT",95]);
 b.columns.forEach(col=>col.width=24);
 for(const sheet of [a,b])sheet.getRow(1).font={bold:true};
 const buf=await book.xlsx.writeBuffer();
 res.setHeader("Content-Type","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
 res.setHeader("Content-Disposition",'attachment; filename="vendor-debit-intake-template.xlsx"');
 res.setHeader("Cache-Control","no-store");res.status(200).end(Buffer.from(buf));
};
