import {GAMES,MODES,GOAL} from './mq11_core_catalog';
import {review,sources,phaseNames,fmt,sec,percent,number} from './mq11_core_review';
function cell(value) {
  let s=value==null?'':String(value);
  if (typeof value==='string' && /^[\s]*[=+@-]/.test(s)) s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}
export function sessionCsv(s) {
  const a=review(s), source=sources(s), names=phaseNames(s.game);
  const header=['session_id','session_end_utc','game','mode','pose_source','emg_source','emg_verification','analysis_version','valid_reps','points','session_s','movement_s','missed_attempts','threshold_au','rep','joint','rom_deg','hip_rom_deg','rep_ms','observed_ms','coverage_fraction','accepted_samples','rejected_intervals','estimated_intervals'];
  names.forEach(k=>header.push(k+'_observed_ms',k+'_mean_emg_au',k+'_analysis_active_ms'));
  const date=new Date(s.date);
  const meta=[s.id,Number.isFinite(date.getTime())?date.toISOString():null,s.game,s.mode,source.pose,source.emg,source.verification,number(s.analysisVersion),s.reps,s.reps*100,s.seconds,number(s.movementSeconds),number(s.invalidAttempts),number(s.threshold,1)];
  const lines=[header];
  for(const r of a.reps.length?a.reps:[null]) {
    const row=[...meta,r?.id,GAMES[s.game].joint,r?.rom,r?.hip,r?.ms,r?.observed,r?.coverage,r?.accepted,r?.excluded,r?.estimated];
    names.forEach(k=>{const p=r?.phases[k];row.push(p?.ms,p?.emg,p?.active);});
    lines.push(row);
  }
  return '\uFEFF'+lines.map(line=>line.map(cell).join(',')).join('\r\n')+'\r\n';
}
// Short English report; printable ASCII makes PDF byte offsets deterministic on Hermes and web.
function documentPdf(streams) {
  const objects=['<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count '+streams.length+' /Kids ['+streams.map((_,i)=>(5+i*2)+' 0 R').join(' ')+'] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
  streams.forEach((body,i)=>objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(6+i*2)+' 0 R >>',
    '<< /Length '+body.length+' >>\nstream\n'+body+'endstream'));
  let pdf='%PDF-1.4\n';const offsets=[0];
  objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';});
  const xref=pdf.length;
  pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('');
  return pdf+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
}
export function sessionPdf(s) {
  const a=review(s), source=sources(s),g=GAMES[s.game];
  const pages=[];let ops=[];
  const line=(x,y,value,size=11,bold=false,color='0.13 0.22 0.18')=>{
    const safe=String(value).replace(/[^ -~]/g,'?').replace(/[()\\]/g,v=>'\\'+v);
    ops.push('BT /F'+(bold?2:1)+' '+size+' Tf '+color+' rg '+x+' '+y+' Td ('+safe+') Tj ET');
  };
  const page=(title,subtitle)=>{
    ops=['0.97 0.96 0.92 rg 0 0 595 842 re f','0.13 0.22 0.18 rg 0 742 595 100 re f'];
    line(36,808,'MYOQUEST v1    /    '+g.place.toUpperCase(),10,true,'0.8 0.88 0.67');
    line(36,769,title,25,true,'1 0.98 0.93');line(36,720,subtitle,11);
    line(36,24,'Move. Measure. Improve.                                      MyoQuest   /   '+(pages.length+1),10);
  };
  const end=()=>pages.push(ops.join('\n')+'\n');
  const table=(y,columns,values,bold=false)=>values.forEach((v,i)=>line(columns[i],y,v,10,bold));
  page(g.name+' | Session review',MODES[s.mode].name+'    /    Session end (UTC)  '+new Date(s.date).toISOString());
  line(36,684,'Pose: '+source.pose+'    /    EMG: '+source.emg,13,true);
  line(36,663,source.verification+'   |   '+g.muscle+' region, relative envelope (a.u.)');
  line(36,622,s.reps+' / '+GOAL+' valid reps     '+s.reps*100+' game points     '+s.seconds+' s session',17,true);
  line(36,599,'Movement '+fmt(number(s.movementSeconds),0)+' s    /    Missed attempts '+fmt(number(s.invalidAttempts),0)+'    /    Threshold '+fmt(number(s.threshold),3)+' a.u.');
  line(36,555,'Repetition record',16,true);
  const cols=[36,90,171,247,322,420];
  table(529,cols,['Rep',g.joint+' (deg)','Hip (deg)','Time (s)','Observed (s)','Coverage'],true);
  a.reps.forEach((r,i)=>table(506-i*23,cols,[r.id,fmt(r.rom),fmt(r.hip),sec(r.ms),sec(r.observed),percent(r.coverage)]));
  if(!a.reps.length)line(36,505,'No scored repetitions.');
  line(36,347,'Session observations',16,true);
  line(36,322,'Mean '+g.joint.toLowerCase()+' ROM '+fmt(a.rom.mean)+' deg ('+a.rom.n+' reps). Between-rep range '+fmt(a.rom.spread)+' deg.');
  line(36,301,'Mean repetition '+sec(a.time.mean)+' s. Time range '+sec(a.time.spread)+' s. Observed '+percent(a.coverage)+'.');
  line(36,265,'Interpretation',14,true);
  ['ROM is the observed 2D angle range inside each scored repetition.',
   'Coverage is the sum of observed intervals divided by the available repetition time.',
   'Phase and activation time are estimates. Signal amplitude does not measure strength.',
   'Host timing uses acquisition / receipt times. Network and missing intervals can affect overlap.',
   'N/A means unavailable. No raw video or per-frame signal is included.'].forEach((t,i)=>line(36,240-i*20,t,10));
  end();
  const blocks=[{title:'All scored repetitions',rows:a.phases},...a.reps.map(r=>({title:'Repetition '+r.id,rows:Object.entries(r.phases).map(([name,p])=>({name,...p}))}))];
  for(let start=0;start<blocks.length;start+=4){
    page('Phase detail','Mean EMG is weighted by observed duration. Active time uses the analysis intervals.');
    blocks.slice(start,start+4).forEach(({title,rows},i)=>{
      const y=674-i*158;line(36,y,title,16,true);
      const x=[36,170,292,430];
      table(y-24,x,['Estimated phase','Observed (s)','Mean EMG (a.u.)','Active (s)'],true);
      rows.forEach((p,j)=>table(y-44-j*18,x,[p.name,sec(p.ms),fmt(p.emg,3),sec(p.active)]));
    });end();
  }
  return documentPdf(pages);
}
