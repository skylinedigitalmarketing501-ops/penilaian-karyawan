export const classify=(n)=>n>=90?["A","Istimewa"]:n>=80?["B","Sangat baik"]:n>=60?["C","Baik"]:n>=40?["D","Perlu perbaikan"]:["E","Sangat kurang"];
export function calculate(scores,aspects,indicators){
  let weighted=0,weight=0;const breakdown=[];
  for(const a of aspects){const items=indicators.filter(i=>i.aspectCode===a.code);const available=items.map(i=>scores[i.code]).filter(v=>v!==null&&v!==undefined&&v!=="NA");const valid=available.length&&available.every(v=>Number.isInteger(v)&&v>=1&&v<=5);const avg=valid?available.reduce((x,y)=>x+y,0)/available.length:null;const percent=avg===null?null:avg/5*100;if(percent!==null){weighted+=a.weight*percent;weight+=a.weight}breakdown.push({...a,average:avg,percent,answered:available.length,total:items.length});}
  return {total:weight?weighted/weight:null,breakdown,complete:indicators.every(i=>{const value=scores[i.code];return(value===null||value==="NA")?true:Number.isInteger(value)&&value>=1&&value<=5})&&indicators.every(i=>scores[i.code]!==undefined)&&weight>0};
}
