// 2027 4대보험 계산 (브라우저와 node 공용). 근로자·사업주 부담을 나눠 계산.
// 출처(확인일 2026-12-06): 국민연금 10%(노사 각 5%, 2025 연금개혁), 기준소득월액 41만~659만(2026.7~2027.6),
// 건강보험 7.19%(2027 동결, 2026.9.8 건정심), 장기요양 소득 대비 0.9994%(2026.10.30 장기요양위원회),
// 고용보험 보험료징수법 시행령 12조(실업급여 1천분의 18, 고용안정·직업능력개발 1만분의 25/45/65/85),
// 산재보험 2026년도 사업종류별 요율 + 출퇴근재해 0.06%(고용노동부 고시). 2027 산재 요율은 연말 고시 예정.
var INS = {
  pension: 0.05, pMin: 410000, pMax: 6590000, health: 0.03595, ltcOfHealth: 0.9994 / 7.19,
  employ: 0.009, employ2027plan: 0.010,          // 인상안(입법예고 2026-09-22, 미확정)
  stability: [['150명 미만', 0.0025], ['150명 이상 우선지원대상기업', 0.0045], ['150명 이상 1천명 미만', 0.0065], ['1천명 이상·국가·지자체', 0.0085]],
  commute: 0.0006,
  // 2026년도 사업종류별 산재보험료율(%) — 공공데이터포털 15068737
  sanjae: [['도소매·음식·숙박업', 0.8], ['기타의 각종사업', 0.8], ['시설관리 및 사업지원 서비스업', 0.8], ['전문·보건·교육·여가관련 서비스업', 0.6],
    ['금융 및 보험업', 0.5], ['부동산 및 임대업', 0.7], ['전기기계기구·정밀기구·전자제품 제조업', 0.6], ['기계기구·금속·비금속·광물제품 제조업', 1.3],
    ['화학 및 고무제품 제조업', 1.3], ['식료품 제조업', 1.6], ['섬유 및 섬유제품 제조업', 1.1], ['출판·인쇄·제본업', 0.9], ['수제품 및 기타제품 제조업', 1.2],
    ['건설업', 3.5], ['육상 및 수상운수업', 1.8], ['철도·항공·창고·운수관련서비스업', 0.8], ['통신업', 0.9], ['전기·가스·증기·수도사업', 0.7],
    ['농업', 2.0], ['어업', 2.7], ['임업', 5.8], ['국가 및 지방자치단체의 사업', 0.9]]
};
var floor10 = function (n) { return Math.floor(n / 10 + 1e-9) * 10; }; // 부동소수 오차 보정

// pay: 월 보수(비과세 제외), stab: 고용안정 요율, sanjaePct: 업종 산재요율(%), plan2027: 고용보험 인상안 적용
function insurance(pay, stab, sanjaePct, plan2027) {
  var pBase = Math.floor(Math.min(Math.max(pay, INS.pMin), INS.pMax) / 1000) * 1000;
  var pension = floor10(pBase * INS.pension);
  var health = floor10(pay * INS.health);
  var ltc = floor10(health * INS.ltcOfHealth);
  var er = plan2027 ? INS.employ2027plan : INS.employ;
  var employW = floor10(pay * er), employE = floor10(pay * (er + stab));
  var sanjae = floor10(pay * (sanjaePct / 100 + INS.commute));
  var worker = pension + health + ltc + employW, employer = pension + health + ltc + employE + sanjae;
  return { pBase: pBase, pension: pension, health: health, ltc: ltc, employW: employW, employE: employE, sanjae: sanjae,
           worker: worker, employer: employer, total: worker + employer, net: pay - worker, cost: pay + employer };
}

if (typeof module !== 'undefined') {
  module.exports = { insurance: insurance, INS: INS };
  if (require.main === module) {
    var a = require('assert');
    var r = insurance(3000000, 0.0025, 0.8, false);           // 월 300만, 150인 미만, 도소매
    a.strictEqual(r.pension, 150000);
    a.strictEqual(r.health, 107850);
    a.strictEqual(r.ltc, 14990);                               // 107,850 × 0.9994/7.19 = 14,991
    a.strictEqual(r.employW, 27000);
    a.strictEqual(r.employE, 34500);                           // 0.9% + 0.25%
    a.strictEqual(r.sanjae, 25800);                            // 0.8% + 0.06%
    a.strictEqual(r.worker, 299840);
    a.strictEqual(r.employer, 333140);
    a.strictEqual(insurance(3000000, 0.0025, 0.8, true).employW, 30000); // 인상안 1.0%
    a.strictEqual(insurance(12000000, 0.0025, 0.8, false).pension, 329500); // 상한 659만 × 5%
    a.strictEqual(insurance(300000, 0.0025, 0.8, false).pension, 20500);    // 하한 41만 × 5%
    a.strictEqual(insurance(2156880, 0.0085, 3.5, false).employE, 37740);   // 1천인 이상 0.85%+0.9%
    // 연봉 계산기(salary.js)의 근로자 부담과 일치해야 한다
    var S = require('../salary-site/salary.js'), s = S.netPay(38400000, 200000, 1, 0);
    a.strictEqual(s.pension + s.health + s.ltc + s.employ, r.worker);
    a.strictEqual(INS.sanjae.length, 22);
    console.log('ins.js 자체 검증 통과');
  }
}
