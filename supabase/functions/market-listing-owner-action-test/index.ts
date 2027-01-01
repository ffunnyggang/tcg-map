import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors={
  "Access-Control-Allow-Origin":"*",
  "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods":"POST,OPTIONS",
  "Content-Type":"application/json; charset=utf-8",
  "Cache-Control":"no-store"
};
const URL=Deno.env.get("SUPABASE_URL")!;
const SERVICE=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON=Deno.env.get("SUPABASE_ANON_KEY")!;
const admin=createClient(URL,SERVICE,{auth:{persistSession:false,autoRefreshToken:false}});
const clean=(v:unknown)=>String(v??"").trim();

async function userFrom(req:Request){
  const auth=req.headers.get("authorization")||"";
  const token=auth.replace(/^Bearer\s+/i,"");
  if(!token)throw new Error("로그인이 필요합니다.");
  const {data,error}=await admin.auth.getUser(token);
  if(error||!data.user)throw new Error("로그인 정보를 확인할 수 없습니다.");
  return {user:data.user,auth};
}
async function preview(auth:string,url:string){
  const res=await fetch(URL+"/functions/v1/market-listing-preview-test",{method:"POST",headers:{
    "Content-Type":"application/json","Authorization":auth,"apikey":ANON
  },body:JSON.stringify({url})});
  const data=await res.json().catch(()=>({}));
  if(!res.ok||!data?.ok)throw new Error(data?.error||"원본 매물 정보를 확인하지 못했습니다.");
  return data;
}
function numberOrNull(v:unknown){
  const s=clean(v).replace(/,/g,"");
  if(!s)return null;
  const n=Number(s);return Number.isFinite(n)?Math.round(n):null;
}
async function log(listingId:string,userId:string,eventType:string,eventData:Record<string,unknown>={}){
  await admin.from("market_listing_audit_logs").insert({listing_id:listingId,actor_user_id:userId,event_type:eventType,event_data:eventData});
}
function validatePreview(listing:any,p:any){
  if(clean(p.provider)!==listing.provider)throw new Error("원본 플랫폼 정보가 일치하지 않습니다.");
  if(clean(p.external_listing_id)!==clean(listing.external_listing_id))throw new Error("원본 매물 ID가 일치하지 않습니다.");
}
function previewPatch(listing:any,p:any,now:string){
  const imgs=[...(Array.isArray(p.images)?p.images:[]),p.image].filter(Boolean).filter((x:string,i:number,a:string[])=>a.indexOf(x)===i);
  const sourceStatus=clean(p.source_status)||"unknown";
  const patch:any={
    title:clean(p.title)||listing.title,
    description:clean(p.description)||null,
    price:numberOrNull(p.price_raw),
    currency:clean(p.currency)||listing.currency||"KRW",
    thumbnail_url:imgs[0]||null,
    image_urls:imgs,
    external_status:clean(p.availability)||null,
    source_status:sourceStatus,
    source_last_checked_at:clean(p.fetched_at)||now,
    source_refresh_count:Number(listing.source_refresh_count||0)+1,
    updated_at:now
  };
  if(typeof p.direct_buy_available==="boolean")patch.direct_buy_available=p.direct_buy_available;
  return {patch,sourceStatus,breakNotInstant:listing.provider==="break"&&clean(p.break_transaction_mode)!=="instant"};
}

Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return new Response(JSON.stringify({ok:false,error:"POST만 지원합니다."}),{status:405,headers:cors});
  try{
    const {user,auth}=await userFrom(req);
    const body=await req.json().catch(()=>({}));
    const action=clean(body?.action);
    const listingId=clean(body?.listing_id);
    if(!listingId)throw new Error("매물 정보가 없습니다.");

    const {data:listing,error}=await admin.from("market_listings").select("*").eq("id",listingId).eq("seller_user_id",user.id).single();
    if(error||!listing)throw new Error("본인 매물을 찾을 수 없습니다.");

    if(action==="edit"){
      // Seller-supplied metadata only. Keep source fields, verification, status,
      // publication dates and the id used by booth links under server control.
      const now=new Date().toISOString();
      const stale="매물 정보가 변경됐어요. 상세 화면을 새로고침한 뒤 다시 시도해 주세요.";
      if(listing.listing_side!=="sell"||!["active","reserved"].includes(listing.listing_status)||
         listing.hidden_at||!(Date.parse(listing.expires_at)>Date.now())||
         ["sold","deleted","unavailable"].includes(listing.source_status)){
        throw new Error("현재 판매 중이거나 예약 중인 매물만 수정할 수 있어요.");
      }
      if(!listing.updated_at||body.expected_updated_at!==listing.updated_at)throw new Error(stale);
      const changes=body.changes;
      if(!changes||typeof changes!=="object"||Array.isArray(changes)||
         Object.keys(changes).some(key=>!["tcg_category","item_type","place_name","pin"].includes(key))){
        throw new Error("수정할 항목을 확인해 주세요.");
      }
      const patch:Record<string,string|number|null>={};
      if("tcg_category" in changes){
        if(!["pokemon","onepiece","dragonball","other"].includes(changes.tcg_category))throw new Error("카테고리를 확인해 주세요.");
        patch.tcg_category=changes.tcg_category;
      }
      if("item_type" in changes){
        if(!["single","vintage","graded","box","other"].includes(changes.item_type))throw new Error("상품 구분을 확인해 주세요.");
        patch.item_type=changes.item_type;
      }
      if("place_name" in changes){
        const place=changes.place_name;
        if(typeof place!=="string"||Array.from(place).length>30||/[\u0000-\u001f\u007f]/.test(place))throw new Error("장소명은 30자 이내로 입력해 주세요.");
        patch.place_name=place.trim()||null;
      }
      if("pin" in changes){
        const pin=changes.pin;
        if(!pin||!Number.isFinite(pin.lat)||!Number.isFinite(pin.lng)||
           pin.lat<33||pin.lat>39.5||pin.lng<124||pin.lng>132.5)throw new Error("국내 거래 위치를 확인해 주세요.");
        const label=typeof pin.label==="string"?pin.label.trim():"";
        if(!label||label.length>160||/[<>\u0000-\u001f\u007f]/.test(label)||typeof pin.road!=="boolean")throw new Error("선택한 위치의 주소를 확인해 주세요.");
        patch.latitude=+pin.lat.toFixed(6);
        patch.longitude=+pin.lng.toFixed(6);
        patch.location_name=label;
        patch.road_address=pin.road?label:null;
      }
      if(!Object.keys(patch).length)throw new Error("변경할 내용이 없습니다.");
      const {data,error:writeError}=await admin.from("market_listings")
        .update({...patch,updated_at:now})
        .eq("id",listing.id).eq("seller_user_id",user.id).eq("updated_at",listing.updated_at)
        .eq("listing_side","sell").eq("source_status",listing.source_status).in("listing_status",["active","reserved"])
        .is("hidden_at",null).gt("expires_at",now)
        .select("id,tcg_category,item_type,place_name,latitude,longitude,location_name,road_address,updated_at").maybeSingle();
      if(writeError)throw new Error("수정 내용을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
      if(!data)throw new Error(stale);
      await log(listing.id,user.id,"seller_edited",{fields:Object.keys(changes)}).catch(()=>{});
      return new Response(JSON.stringify({ok:true,listing:data}),{headers:cors});
    }

    if(action==="hide"){
      const now=new Date().toISOString();
      const {data,error:updateError}=await admin.from("market_listings").update({
        listing_status:"hidden",hidden_reason:"seller_hidden",hidden_at:now,updated_at:now
      }).eq("id",listing.id).select("*").single();
      if(updateError)throw updateError;
      await log(listing.id,user.id,"seller_hidden",{reason:clean(body?.reason)||"seller_request"});
      return new Response(JSON.stringify({ok:true,listing:data}),{headers:cors});
    }

    if(action==="complete"){
      const now=new Date().toISOString();
      const {data,error:updateError}=await admin.from("market_listings").update({
        listing_status:"sold",hidden_reason:"seller_completed",hidden_at:now,updated_at:now
      }).eq("id",listing.id).select("*").single();
      if(updateError)throw updateError;
      await log(listing.id,user.id,"seller_completed",{});
      return new Response(JSON.stringify({ok:true,listing:data}),{headers:cors});
    }

    if(action==="restore"||action==="reopen"){
      if(listing.listing_status==="deleted")throw new Error("삭제한 매물은 다시 판매중으로 변경할 수 없습니다.");
      const p=await preview(auth,listing.external_url);
      validatePreview(listing,p);
      const now=new Date().toISOString();
      const {patch,sourceStatus,breakNotInstant}=previewPatch(listing,p,now);
      if(sourceStatus==="sold")throw new Error("원본 플랫폼에서 이미 판매완료된 매물입니다.");
      if(sourceStatus==="deleted"||sourceStatus==="unavailable")throw new Error("원본 플랫폼에서 확인할 수 없는 매물입니다.");
      if(breakNotInstant)throw new Error("BREAK 바로구매가 가능한 매물만 다시 노출할 수 있습니다.");
      if(sourceStatus!=="active")throw new Error("원본 매물이 판매중 상태인지 확인해주세요.");
      const expiresAt=new Date(Date.now()+14*24*60*60*1000).toISOString();
      Object.assign(patch,{
        listing_status:"active",
        hidden_reason:null,
        hidden_at:null,
        expires_at:expiresAt,
        published_at:now
      });
      const {data,error:updateError}=await admin.from("market_listings").update(patch).eq("id",listing.id).select("*").single();
      if(updateError)throw updateError;
      await log(listing.id,user.id,action==="reopen"?"seller_reopened":"seller_restored",{source_status:sourceStatus,expires_at:expiresAt});
      return new Response(JSON.stringify({ok:true,listing:data}),{headers:cors});
    }

    if(action==="delete"){
      const now=new Date().toISOString();
      const {data,error:updateError}=await admin.from("market_listings").update({
        listing_status:"deleted",
        hidden_reason:"seller_deleted",
        hidden_at:now,
        updated_at:now
      }).eq("id",listing.id).eq("seller_user_id",user.id).select("*").single();
      if(updateError)throw updateError;
      await log(listing.id,user.id,"seller_deleted",{});
      return new Response(JSON.stringify({ok:true,listing:data}),{headers:cors});
    }

    if(action==="refresh"){
      const p=await preview(auth,listing.external_url);
      validatePreview(listing,p);

      const now=new Date().toISOString();
      const {patch,sourceStatus,breakNotInstant}=previewPatch(listing,p,now);
      let listingStatus=listing.listing_status;
      let hiddenReason=listing.hidden_reason;
      let hiddenAt=listing.hidden_at;
      const expired=!!listing.expires_at&&Date.parse(listing.expires_at)<=Date.now();

      if(expired){
        listingStatus="expired";hiddenReason="listing_expired";hiddenAt=hiddenAt||now;
      }else if(sourceStatus==="sold"){
        listingStatus="sold";hiddenReason="source_sold";hiddenAt=now;
      }else if(sourceStatus==="deleted"||sourceStatus==="unavailable"){
        listingStatus="hidden";hiddenReason="source_unavailable";hiddenAt=now;
      }else if(breakNotInstant){
        listingStatus="hidden";hiddenReason="break_not_instant";hiddenAt=now;
      }else if(
        sourceStatus==="active"
        && listing.listing_status!=="deleted"
        && !["seller_hidden","seller_deleted","seller_completed","listing_expired"].includes(clean(listing.hidden_reason))
      ){
        listingStatus="active";hiddenReason=null;hiddenAt=null;
      }

      Object.assign(patch,{listing_status:listingStatus,hidden_reason:hiddenReason,hidden_at:hiddenAt});
      const {data,error:updateError}=await admin.from("market_listings").update(patch).eq("id",listing.id).select("*").single();
      if(updateError)throw updateError;
      await log(listing.id,user.id,"source_refreshed",{provider:listing.provider,external_listing_id:listing.external_listing_id,source_status:sourceStatus});
      return new Response(JSON.stringify({ok:true,listing:data}),{headers:cors});
    }

    throw new Error("지원하지 않는 작업입니다.");
  }catch(e){
    return new Response(JSON.stringify({ok:false,error:e instanceof Error?e.message:String(e)}),{status:400,headers:cors});
  }
});
