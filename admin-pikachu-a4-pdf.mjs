import { createPDFWriter, CUT_CONTOUR_SPOT } from './card-overlay-core.mjs?v=20261116-pikachu-a2';

const K = 72/25.4;
const fmt = (...points) => points.map(value=>value.toFixed(6)).join(' ');
const A4 = {w:210,h:297};

// Cut paths remain vector outlines independent of the artwork bitmap.
export function makeAdminA4PDF(jpeg,pixelWidth,pixelHeight,sheetW,sheetH,window,trim,artwork=null) {
 const {obj,stream,finish}=createPDFWriter('1.5');
 const x=(A4.w-sheetW)*K/2, y=(A4.h-sheetH)*K/2;
 const box=(rect,extra=0)=>{
  const {x:left,y:top,w,h}=rect;
  if(![left,top,w,h,extra].every(Number.isFinite)||w<=0||h<=0||extra<0||
    left<extra||top<extra||left+w+extra>sheetW||top+h+extra>sheetH)
      throw Error('PDF 칼선 위치가 출력 도안 범위를 벗어났어요.');
  const l=x+left*K,b=y+(sheetH-top-h)*K;
  return [l,b,w*K,h*K];
 };
 const windowPath=fmt(...box(window))+' re S';
 const [l,b,w,h]=box(trim,trim.markFar),r=l+w,t=b+h,d=trim.radius*K,c=d*(1-.5522847498);
 if(![trim.radius,trim.markNear].every(Number.isFinite)||d<0||d>Math.min(w,h)/2||
    trim.markNear<0||trim.markNear>trim.markFar)throw Error('PDF 바깥 재단선 설정을 확인해 주세요.');
 const trimPath=d?[
  `${fmt(l+d,b)} m ${fmt(r-d,b)} l`,
  `${fmt(r-c,b,r,b+c,r,b+d)} c ${fmt(r,t-d)} l`,
  `${fmt(r,t-c,r-c,t,r-d,t)} c ${fmt(l+d,t)} l`,
  `${fmt(l+c,t,l,t-c,l,t-d)} c ${fmt(l,b+d)} l`,
  `${fmt(l,b+c,l+c,b,l+d,b)} c h S`,
 ].join('\n'):fmt(l,b,w,h)+' re S';
 const marks=[];
 for(const [px,py,dx,dy] of [[l,t,-1,1],[r,t,1,1],[l,b,-1,-1],[r,b,1,-1]]) {
  marks.push(`${fmt(px+dx*trim.markNear*K,py)} m ${fmt(px+dx*trim.markFar*K,py)} l`);
  marks.push(`${fmt(px,py+dy*trim.markNear*K)} m ${fmt(px,py+dy*trim.markFar*K)} l`);
 }
 const layer=(name,path,extra='')=>`/OC /${name} BDC\nq /CutContour CS 1 SCN 0.25 w\n${path}\nQ\n${extra}EMC`;
 const guides=`q .333333 G ${fmt(.12*K)} w\n${marks.join('\n')}\nS Q\n`;
 obj(1,'<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [6 0 R 7 0 R] /D << /Name (Artwork) /Order [6 0 R 7 0 R] /BaseState /ON /ON [6 0 R 7 0 R] >> >> >>');
 obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.2756 841.8898] /Resources << /XObject << /Im0 4 0 R' + (artwork?' /CardArtwork 9 0 R':'') + ' >> /Properties << /WindowCut 6 0 R /OuterCut 7 0 R >> /ColorSpace << /CutContour 8 0 R >> >> /Contents 5 0 R >>');
 stream(4,`/Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,jpeg);
 const imageOps=[`q ${fmt(sheetW*K,0,0,sheetH*K,x,y)} cm /Im0 Do Q`];
 if(artwork){
  const [ax,ay,aw,ah]=box(artwork.rect);
  imageOps.push(`q ${fmt(aw,0,0,ah,ax,ay)} cm /CardArtwork Do Q`);
  stream(9,`/Type /XObject /Subtype /Image /Width ${artwork.pixelWidth} /Height ${artwork.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,artwork.jpeg);
 }
 stream(5,'',[...imageOps,layer('WindowCut',windowPath),layer('OuterCut',trimPath,guides),''].join('\n'));
 obj(6,'<< /Type /OCG /Name (Artwork Window Cut) >>');
 obj(7,'<< /Type /OCG /Name (Outer Trim Cut) >>');
 obj(8,CUT_CONTOUR_SPOT);
 return finish();
}
