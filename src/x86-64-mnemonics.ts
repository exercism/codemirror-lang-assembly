import {wordSet} from "./vocabulary.js"

const CONDITIONS = "o no b nb c nc ae nae z nz e ne be nbe a na s ns p np pe po l nl ge nge le nle g ng"

function conditional(prefix: string): string {
  return CONDITIONS.split(" ").map((cc) => prefix + cc).join(" ")
}

/**
 * The x86-64 instructions offered by completion. It covers the general
 * purpose instructions, x87, SSE to SSE4.2, the common AVX, AVX2 and AVX-512
 * instructions, BMI, AES and SHA. Instructions that are invalid in 64-bit mode,
 * such as `aaa` and `pusha`, are left out.
 */
export const MNEMONICS = wordSet(`
  mov movzx movsx movsxd lea xchg xadd cmpxchg cmpxchg8b cmpxchg16b bswap movbe
  push pop pushf pushfq popf popfq lahf sahf
  add adc sub sbb imul mul idiv div inc dec neg cmp
  and or xor not test
  shl shr sal sar rol ror rcl rcr shld shrd
  bt bts btr btc bsf bsr popcnt lzcnt tzcnt
  andn bextr blsi blsmsk blsr bzhi mulx pdep pext rorx sarx shlx shrx
  adcx adox crc32
  cbw cwde cdqe cwd cdq cqo
  jmp call ret leave enter loop loope loopne loopz loopnz jrcxz jecxz
  ${conditional("j")} ${conditional("set")} ${conditional("cmov")}
  movsb movsw movsd movsq cmpsb cmpsw cmpsd cmpsq scasb scasw scasd scasq
  lodsb lodsw lodsd lodsq stosb stosw stosd stosq
  rep repe repz repne repnz lock
  clc stc cmc cld std cli sti
  nop pause hlt int int3 syscall sysret cpuid rdtsc rdtscp rdrand rdseed
  lfence mfence sfence prefetcht0 prefetcht1 prefetcht2 prefetchnta prefetchw
  clflush clflushopt xlatb ud2 endbr64

  fld fst fstp fild fist fistp fisttp fxch fldz fld1 fldpi fldl2e fldln2
  fadd faddp fsub fsubp fsubr fsubrp fmul fmulp fdiv fdivp fdivr fdivrp
  fabs fchs fsqrt fsin fcos fsincos fptan fpatan fprem frndint fscale
  fcom fcomp fcompp fcomi fcomip fucomi fucomip ftst fxam
  finit fninit fldcw fstcw fnstcw fstsw fnstsw fwait

  emms movd movq
  movaps movups movapd movupd movss movsd movhlps movlhps movhps movlps
  movhpd movlpd movmskps movmskpd movdqa movdqu movntdq movnti movntps lddqu
  movddup movshdup movsldup movdq2q movq2dq
  addps addss addpd addsd subps subss subpd subsd mulps mulss mulpd mulsd
  divps divss divpd divsd sqrtps sqrtss sqrtpd sqrtsd rcpps rcpss rsqrtps rsqrtss
  maxps maxss maxpd maxsd minps minss minpd minsd
  addsubps addsubpd haddps haddpd hsubps hsubpd dpps dppd
  andps andpd andnps andnpd orps orpd xorps xorpd
  cmpps cmpss cmppd cmpsd cmpeqps cmpltps cmpleps cmpneqps cmpnltps cmpnleps
  cmpeqss cmpltss cmpless cmpneqss cmpeqpd cmpltpd cmplepd cmpeqsd cmpltsd cmplesd
  comiss comisd ucomiss ucomisd
  shufps shufpd unpcklps unpckhps unpcklpd unpckhpd
  blendps blendpd blendvps blendvpd insertps extractps
  roundps roundss roundpd roundsd
  cvtsi2ss cvtsi2sd cvtss2si cvtsd2si cvttss2si cvttsd2si cvtss2sd cvtsd2ss
  cvtps2pd cvtpd2ps cvtdq2ps cvtps2dq cvttps2dq cvtdq2pd cvtpd2dq cvttpd2dq
  ldmxcsr stmxcsr
  paddb paddw paddd paddq paddsb paddsw paddusb paddusw
  psubb psubw psubd psubq psubsb psubsw psubusb psubusw
  pmullw pmulld pmulhw pmulhuw pmuludq pmuldq pmaddwd pmaddubsw pmulhrsw
  pand pandn por pxor
  psllw pslld psllq psrlw psrld psrlq psraw psrad pslldq psrldq
  pcmpeqb pcmpeqw pcmpeqd pcmpeqq pcmpgtb pcmpgtw pcmpgtd pcmpgtq
  pmaxsb pmaxsw pmaxsd pmaxub pmaxuw pmaxud pminsb pminsw pminsd pminub pminuw pminud
  pabsb pabsw pabsd psignb psignw psignd pavgb pavgw psadbw
  packsswb packssdw packuswb packusdw
  punpcklbw punpcklwd punpckldq punpcklqdq punpckhbw punpckhwd punpckhdq punpckhqdq
  pshufb pshufd pshufhw pshuflw palignr pblendw pblendvb
  pextrb pextrw pextrd pextrq pinsrb pinsrw pinsrd pinsrq
  pmovmskb pmovsxbw pmovsxbd pmovsxbq pmovsxwd pmovsxwq pmovsxdq
  pmovzxbw pmovzxbd pmovzxbq pmovzxwd pmovzxwq pmovzxdq
  phaddw phaddd phaddsw phsubw phsubd phsubsw phminposuw
  ptest mpsadbw pcmpestri pcmpestrm pcmpistri pcmpistrm pclmulqdq
  aesenc aesenclast aesdec aesdeclast aesimc aeskeygenassist
  sha1rnds4 sha1nexte sha1msg1 sha1msg2 sha256rnds2 sha256msg1 sha256msg2

  vzeroupper vzeroall
  vmovaps vmovups vmovapd vmovupd vmovss vmovsd vmovd vmovq vmovdqa vmovdqu
  vmovdqa32 vmovdqa64 vmovdqu8 vmovdqu16 vmovdqu32 vmovdqu64 vmovmskps vmovmskpd
  vaddps vaddss vaddpd vaddsd vsubps vsubss vsubpd vsubsd
  vmulps vmulss vmulpd vmulsd vdivps vdivss vdivpd vdivsd
  vsqrtps vsqrtss vsqrtpd vsqrtsd vmaxps vmaxpd vminps vminpd
  vandps vandpd vorps vorpd vxorps vxorpd vandnps vandnpd
  vcmpps vcmppd vcmpss vcmpsd vcomiss vcomisd vucomiss vucomisd
  vshufps vshufpd vpermilps vpermilpd vperm2f128 vperm2i128 vpermd vpermq vpermps
  vbroadcastss vbroadcastsd vbroadcastf128 vpbroadcastb vpbroadcastw vpbroadcastd vpbroadcastq
  vextractf128 vextracti128 vinsertf128 vinserti128 vblendps vblendpd vblendvps vblendvpd
  vhaddps vhaddpd vroundps vroundpd vroundss vroundsd
  vcvtsi2ss vcvtsi2sd vcvtss2si vcvtsd2si vcvttss2si vcvttsd2si vcvtss2sd vcvtsd2ss
  vcvtdq2ps vcvtps2dq vcvttps2dq vcvtps2pd vcvtpd2ps vcvtph2ps vcvtps2ph
  vfmadd132ps vfmadd213ps vfmadd231ps vfmadd132pd vfmadd213pd vfmadd231pd
  vfmadd132ss vfmadd213ss vfmadd231ss vfmadd132sd vfmadd213sd vfmadd231sd
  vfmsub132ps vfmsub213ps vfmsub231ps vfmsub132sd vfmsub213sd vfmsub231sd
  vfnmadd132ps vfnmadd213ps vfnmadd231ps vfnmadd132sd vfnmadd213sd vfnmadd231sd
  vpaddb vpaddw vpaddd vpaddq vpsubb vpsubw vpsubd vpsubq
  vpmullw vpmulld vpmuludq vpand vpandn vpor vpxor vpandd vpandq vpord vporq vpxord vpxorq
  vpsllw vpslld vpsllq vpsrlw vpsrld vpsrlq vpsraw vpsrad vpsllvd vpsllvq vpsrlvd vpsrlvq
  vpcmpeqb vpcmpeqw vpcmpeqd vpcmpeqq vpcmpgtb vpcmpgtw vpcmpgtd vpcmpgtq
  vpcmpb vpcmpub vpcmpd vpcmpud vpcmpq vpcmpuq
  vpmaxsd vpmaxud vpminsd vpminud vpabsb vpabsw vpabsd
  vpshufb vpshufd vpalignr vpblendd vpblendvb vpmovmskb vptest
  vpunpcklbw vpunpckhbw vpunpckldq vpunpckhdq vpackuswb vpacksswb
  vpgatherdd vpgatherqq vgatherdps vgatherdpd vpcompressd vpexpandd
  vpternlogd vpternlogq vptestmb vptestmd vptestnmb vpconflictd vplzcntd vpopcntd vpopcntb
  kmovb kmovw kmovd kmovq kandw kandd kandq korw kord korq kxorw kxord kxorq
  knotw knotd knotq kortestw kortestd kortestq ktestw ktestd ktestq kshiftlw kshiftrw
`)
