import {wordSet} from "./vocabulary.js"
import {CONDITIONS} from "./arm64-vocabulary.js"

function conditional(prefix: string): string {
  return [...CONDITIONS].map((cc) => prefix + cc).join(" ")
}

/**
 * The AArch64 instructions offered by completion. It covers the base
 * instructions, the aliases the GNU assembler accepts, the atomics, the
 * floating point instructions and the common Advanced SIMD (NEON)
 * instructions. `b.eq` and the other conditional branches are listed one by
 * one, so typing `b.` offers them all.
 */
export const MNEMONICS = wordSet(`
  mov movz movn movk mvn adr adrp
  add adds sub subs neg negs adc adcs sbc sbcs ngc ngcs cmp cmn
  mul madd msub mneg smull umull smaddl umaddl smsubl umsubl smnegl umnegl smulh umulh
  sdiv udiv
  and ands orr orn eor eon bic bics tst
  lsl lsr asr ror lslv lsrv asrv rorv
  sxtb sxth sxtw uxtb uxth
  sbfm ubfm bfm sbfx ubfx bfi bfxil sbfiz ubfiz bfc extr
  clz cls rbit rev rev16 rev32 rev64 cnt abs smax smin umax umin
  csel csinc csinv csneg cset csetm cinc cinv cneg ccmp ccmn
  b bl br blr ret cbz cbnz tbz tbnz
  ${conditional("b.")} ${conditional("bc.")}
  beq bne bcs bhs bcc blo bmi bpl bvs bvc bhi bls bge blt bgt ble bal
  ldr ldrb ldrh ldrsb ldrsh ldrsw str strb strh
  ldur ldurb ldurh ldursb ldursh ldursw stur sturb sturh
  ldp ldpsw stp ldnp stnp ldtr ldtrb ldtrh sttr sttrb sttrh
  ldxr ldxrb ldxrh ldxp stxr stxrb stxrh stxp
  ldaxr ldaxrb ldaxrh ldaxp stlxr stlxrb stlxrh stlxp
  ldar ldarb ldarh stlr stlrb stlrh ldapr ldaprb ldaprh
  cas casa casl casal casp swp swpa swpl swpal
  ldadd ldadda ldaddl ldaddal ldclr ldeor ldset ldsmax ldsmin ldumax ldumin
  stadd stclr steor stset
  prfm prfum
  svc hvc smc brk hlt nop yield wfe wfi sev sevl isb dsb dmb
  mrs msr sys sysl ic dc tlbi at hint clrex
  paciasp autiasp pacibsp autibsp bti
  fmov fadd fsub fmul fdiv fnmul fmadd fmsub fnmadd fnmsub fneg fabs fsqrt
  fmax fmin fmaxnm fminnm fcmp fcmpe fccmp fccmpe fcsel
  fcvt fcvtzs fcvtzu fcvtas fcvtau fcvtms fcvtmu fcvtns fcvtnu fcvtps fcvtpu
  scvtf ucvtf frinta frinti frintm frintn frintp frintx frintz
  ld1 ld2 ld3 ld4 ld1r st1 st2 st3 st4
  movi mvni dup ins umov smov ext zip1 zip2 uzp1 uzp2 trn1 trn2 tbl tbx
  addv addp uaddlv saddlv umaxv uminv smaxv sminv umaxp uminp smaxp sminp
  cmeq cmge cmgt cmhi cmhs cmle cmlt cmtst
  mla mls uaddl uaddw usubl usubw saddl saddw ssubl ssubw
  shl ushr sshr ushl sshl uqadd sqadd uqsub sqsub
  xtn uxtl sxtl not bsl bit bif
  faddp fmaxv fminv fmla fmls frecpe frsqrte
`)
