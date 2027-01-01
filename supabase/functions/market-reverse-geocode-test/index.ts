import {tradeArea} from "../../../assets/market-area/20261001/lookup.js";
const headers={
 "Access-Control-Allow-Origin":"*",
 "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type",
 "Access-Control-Allow-Methods":"POST,OPTIONS",
 "Content-Type":"application/json; charset=utf-8",
 "Cache-Control":"no-store",
};
const reply=(payload:unknown,status=200)=>new Response(JSON.stringify(payload),{status,headers});
// Legacy clients call this endpoint. No exact locations are logged or sent to a third-party geocoder.
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply({ok:false,error:"POST만 지원합니다."},405);
 const body=await req.json().catch(()=>null);
 const lat=Number(body?.lat),lng=Number(body?.lng);
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat<33||lat>39.5||lng<124||lng>132.5)
   return reply({ok:false,error:"대한민국 내 유효한 좌표가 아닙니다."},400);
 try{
   const name=await tradeArea(lat,lng);
   if(!name)return reply({ok:false,error:"선택한 위치의 행정동을 확인하지 못했습니다."},422);
   return reply({ok:true,display_address:name,road_address:null,source:"sgis-admdongkor-20261001",attribution:"통계청 SGIS · vuski/admdongkor (CC BY 4.0)",source_url:"https://funypin.kr/assets/market-area/20261001/source.txt"});
 }catch{
   return reply({ok:false,error:"거래 지역 데이터를 불러오지 못했습니다."},503);
 }
});
